// QR scanner: drags a box on the screen (using ocr's overlay) and decodes any QR code inside it.
// Uses pure-Rust rqrr offline; nothing leaves the machine.
use serde_json::json;

use crate::{clip, ocr, sys};

/// Decodes a QR code from top-down BGRA pixels. Adds a quiet zone around the crop (users often crop tightly
/// around a QR code) and tries both normal and inverted luminance (for dark-mode white-on-black codes).
pub fn decode_bgra(bgra: &[u8], w: i32, h: i32) -> Option<String> {
    if w <= 0 || h <= 0 {
        return None;
    }
    let (w, h) = (w as usize, h as usize);
    if bgra.len() < w * h * 4 {
        return None;
    }
    let pad = 24usize;
    let (pw, ph) = (w + pad * 2, h + pad * 2);
    let try_one = |invert: bool| -> Option<String> {
        let mut img = rqrr::PreparedImage::prepare_from_greyscale(pw, ph, |x, y| {
            if x < pad || y < pad || x >= pad + w || y >= pad + h {
                return 255u8;
            }
            let i = ((y - pad) * w + (x - pad)) * 4;
            let luma = ((bgra[i + 2] as u32 * 77 + bgra[i + 1] as u32 * 150 + bgra[i] as u32 * 29) >> 8) as u8;
            if invert { 255 - luma } else { luma }
        });
        for grid in img.detect_grids() {
            if let Ok((_meta, content)) = grid.decode() {
                let s = content.trim();
                if !s.is_empty() {
                    return Some(s.to_string());
                }
            }
        }
        None
    };
    try_one(false).or_else(|| try_one(true))
}

fn unescape_wifi(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut chars = s.chars();
    while let Some(c) = chars.next() {
        if c == '\\' {
            if let Some(n) = chars.next() {
                out.push(n);
                continue;
            }
        }
        out.push(c);
    }
    out
}

/// Parses WIFI:T:WPA;S:NetworkName;P:SecretPass;; payloads.
fn parse_wifi(text: &str) -> Option<(String, String)> {
    let rest = text.strip_prefix("WIFI:").or_else(|| text.strip_prefix("wifi:"))?;
    let (mut ssid, mut pass) = (String::new(), String::new());
    let mut cur = String::new();
    let mut esc = false;
    let mut parts = Vec::new();
    for ch in rest.chars() {
        if esc {
            cur.push('\\');
            cur.push(ch);
            esc = false;
        } else if ch == '\\' {
            esc = true;
        } else if ch == ';' {
            parts.push(std::mem::take(&mut cur));
        } else {
            cur.push(ch);
        }
    }
    if !cur.is_empty() {
        parts.push(cur);
    }
    for p in parts {
        if let Some(v) = p.strip_prefix("S:") {
            ssid = unescape_wifi(v);
        } else if let Some(v) = p.strip_prefix("P:") {
            pass = unescape_wifi(v);
        }
    }
    if ssid.is_empty() && pass.is_empty() { None } else { Some((ssid, pass)) }
}

/// Scans an already-captured BGRA bitmap (used by both screen QR grab and Pinned Screenshot right-click menu).
pub fn scan_bgra(bgra: &[u8], w: i32, h: i32) {
    let Some(text) = decode_bgra(bgra, w, h) else {
        sys::emit("qr", json!({ "ok": false, "why": "No QR code found there" }));
        return;
    };
    if let Some((ssid, pass)) = parse_wifi(&text) {
        let to_copy = if pass.is_empty() { text.clone() } else { pass.clone() };
        clip::write_text(&to_copy);
        sys::emit("qr", json!({ "ok": true, "kind": "wifi", "ssid": ssid, "pass": pass, "text": text }));
        return;
    }
    clip::write_text(&text);
    let lower = text.to_ascii_lowercase();
    let kind = if lower.starts_with("http://") || lower.starts_with("https://") { "url" } else { "text" };
    sys::emit("qr", json!({ "ok": true, "kind": kind, "text": text }));
}

pub fn start() {
    std::thread::spawn(|| {
        #[cfg(windows)]
        {
            let Some(r) = ocr::pick_rect() else { return };
            std::thread::sleep(std::time::Duration::from_millis(140)); // let the dim layer leave the screen
            if let Some((px, w, h)) = unsafe { ocr::capture_rect(r, true) } {
                scan_bgra(&px, w, h);
            } else {
                sys::emit("qr", json!({ "ok": false, "why": "Could not capture screen" }));
            }
        }
        #[cfg(not(windows))]
        {
            match ocr::capture_region() {
                Some((px, w, h)) => scan_bgra(&px, w, h),
                None => {}
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use qrcode::{Color, QrCode};

    fn render_qr_bgra(payload: &str, scale: usize, invert: bool) -> (Vec<u8>, i32, i32) {
        let code = QrCode::new(payload.as_bytes()).unwrap();
        let n = code.width();
        let w = n * scale;
        let mut bgra = vec![0u8; w * w * 4];
        for y in 0..w {
            for x in 0..w {
                let dark = code[(x / scale, y / scale)] == Color::Dark;
                let v = if dark ^ invert { 0u8 } else { 255u8 };
                let i = (y * w + x) * 4;
                bgra[i] = v;
                bgra[i + 1] = v;
                bgra[i + 2] = v;
                bgra[i + 3] = 255;
            }
        }
        (bgra, w as i32, w as i32)
    }

    #[test]
    fn decodes_normal_and_inverted_tight_crop() {
        let url = "https://github.com/raminturne/peeky";
        let (px, w, h) = render_qr_bgra(url, 6, false);
        assert_eq!(decode_bgra(&px, w, h).as_deref(), Some(url));

        let (inv, w2, h2) = render_qr_bgra(url, 6, true);
        assert_eq!(decode_bgra(&inv, w2, h2).as_deref(), Some(url));
    }

    #[test]
    fn parses_wifi_qr_payload() {
        assert_eq!(
            parse_wifi("WIFI:T:WPA;S:Home\\;Net;P:s\\:ecret\\\\1;;"),
            Some(("Home;Net".to_string(), "s:ecret\\1".to_string()))
        );
        assert_eq!(parse_wifi("https://example.com"), None);
    }
}

