// Native screen region capture and offline OCR on macOS and Linux.
use std::process::Command;
use std::sync::{Condvar, Mutex};
use std::time::Duration;

use serde_json::json;

use crate::{clip, sys};

static PAGE_RES: Mutex<Option<(String, i32)>> = Mutex::new(None);
static PAGE_CV: Condvar = Condvar::new();

/// Captures a user-selected screen region into top-down BGRA pixels using the OS's native snip tool.
pub fn capture_region() -> Option<(Vec<u8>, i32, i32)> {
    let tmp = std::env::temp_dir().join(format!("peeky-snip-{}.png", sys::now_ms()));
    let path = tmp.to_string_lossy().to_string();

    #[cfg(target_os = "macos")]
    let ok = Command::new("screencapture")
        .args(["-i", "-x", &path])
        .status()
        .map(|s| s.success())
        .unwrap_or(false);

    #[cfg(not(target_os = "macos"))]
    let ok = {
        let mut done = false;
        // Wayland: grim + slurp
        if !done && std::env::var_os("WAYLAND_DISPLAY").is_some() {
            if let Some(geom) = sys::cmd_out("slurp", &[]) {
                let g = geom.trim();
                if !g.is_empty() {
                    done = Command::new("grim").args(["-g", g, &path]).status().map(|s| s.success()).unwrap_or(false);
                }
            }
        }
        // GNOME / KDE / XFCE / X11 fallbacks
        if !done {
            done = Command::new("gnome-screenshot").args(["-a", "-f", &path]).status().map(|s| s.success()).unwrap_or(false);
        }
        if !done {
            done = Command::new("spectacle").args(["-rbn", "-o", &path]).status().map(|s| s.success()).unwrap_or(false);
        }
        if !done {
            done = Command::new("xfce4-screenshooter").args(["-r", "-s", &path]).status().map(|s| s.success()).unwrap_or(false);
        }
        if !done {
            done = Command::new("scrot").args(["-s", &path]).status().map(|s| s.success()).unwrap_or(false);
        }
        done
    };

    if !ok || !tmp.exists() {
        let _ = std::fs::remove_file(&tmp);
        return None;
    }
    let data = std::fs::read(&tmp).ok();
    let _ = std::fs::remove_file(&tmp);
    let png = data?;
    clip::png_to_bgra(&png)
}

#[cfg(not(target_os = "macos"))]
pub fn take_screenshot_to_clipboard() {
    std::thread::spawn(|| {
        if let Some((bgra, w, h)) = capture_region() {
            let mut rgba = bgra;
            for ch in rgba.chunks_exact_mut(4) {
                ch.swap(0, 2);
            }
            if let Some(png) = sys::encode_png(&rgba, w as u32, h as u32) {
                let _ = clip::write_image_png(&png);
            }
        }
    });
}

pub fn page_answer(text: String, conf: i32) {
    *PAGE_RES.lock().unwrap() = Some((text, conf));
    PAGE_CV.notify_all();
}

fn read_page(bgra: &[u8], w: i32, h: i32) -> Option<String> {
    let mut rgba = bgra.to_vec();
    for ch in rgba.chunks_exact_mut(4) {
        ch.swap(0, 2);
    }
    let png = sys::encode_png(&rgba, w as u32, h as u32)?;
    *PAGE_RES.lock().unwrap() = None;
    sys::emit("ocr-read", json!({ "png": sys::b64(&png) }));
    let guard = PAGE_RES.lock().unwrap();
    let (mut g, _) = PAGE_CV.wait_timeout_while(guard, Duration::from_secs(20), |v| v.is_none()).ok()?;
    g.take().map(|(t, _)| t)
}

pub fn run_on_bgra(px: Vec<u8>, w: i32, h: i32) {
    std::thread::spawn(move || {
        match read_page(&px, w, h) {
            Some(t) if !t.trim().is_empty() => {
                let t = t.trim().to_string();
                clip::write_text(&t);
                sys::emit("ocr", json!({ "ok": true, "text": t.chars().take(160).collect::<String>() }));
            }
            Some(_) => sys::emit("ocr", json!({ "ok": false, "why": "No text found there" })),
            None => sys::emit("ocr", json!({ "ok": false, "why": "Text reader timed out" })),
        }
    });
}

pub fn start() {
    std::thread::spawn(|| {
        let Some((px, w, h)) = capture_region() else { return };
        run_on_bgra(px, w, h);
    });
}
