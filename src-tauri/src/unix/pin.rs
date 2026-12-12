// Snipaste-style floating pinned screenshots on macOS and Linux using always-on-top Tauri windows.
use std::sync::atomic::{AtomicU64, Ordering::SeqCst};
use std::sync::Mutex;

use serde_json::json;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

use crate::{clip, ocr, sys};

static NEXT_ID: AtomicU64 = AtomicU64::new(1);
static PINS: Mutex<Vec<String>> = Mutex::new(Vec::new());

fn prune_and_emit() -> usize {
    let mut g = PINS.lock().unwrap();
    if let Some(app) = sys::APP.get() {
        g.retain(|lbl| app.get_webview_window(lbl).is_some());
    }
    let n = g.len();
    drop(g);
    sys::emit("pins", json!({ "count": n }));
    n
}

pub fn count() -> usize {
    prune_and_emit()
}

pub fn close_all() -> usize {
    let labels: Vec<String> = {
        let mut g = PINS.lock().unwrap();
        std::mem::take(&mut *g)
    };
    let mut closed = 0;
    if let Some(app) = sys::APP.get() {
        for lbl in labels {
            if let Some(w) = app.get_webview_window(&lbl) {
                let _ = w.close();
                closed += 1;
            }
        }
    }
    sys::emit("pins", json!({ "count": 0 }));
    closed
}

pub fn spawn_pin(bgra: Vec<u8>, w: i32, hgt: i32, _origin: Option<(i32, i32)>) {
    if w <= 2 || hgt <= 2 || bgra.len() < (w * hgt * 4) as usize {
        return;
    }
    let Some(app) = sys::APP.get() else { return };
    let mut rgba = bgra;
    for ch in rgba.chunks_exact_mut(4) {
        ch.swap(0, 2);
    }
    let Some(png) = sys::encode_png(&rgba, w as u32, hgt as u32) else { return };
    let b64 = sys::b64(&png);

    let id = NEXT_ID.fetch_add(1, SeqCst);
    let label = format!("peeky-pin-{id}");
    let init_w = (w as f64).clamp(120.0, 960.0);
    let init_h = (hgt as f64 * (init_w / w as f64)).clamp(80.0, 720.0);

    let wb = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("pin.html".into()))
        .title("Peeky Pin")
        .inner_size(init_w, init_h)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .resizable(true)
        .skip_taskbar(true);

    if let Ok(win) = wb.build() {
        {
            let mut g = PINS.lock().unwrap();
            g.push(label.clone());
        }
        let lbl_for_close = label.clone();
        win.on_window_event(move |ev| {
            if matches!(ev, tauri::WindowEvent::Destroyed) {
                let mut g = PINS.lock().unwrap();
                g.retain(|x| x != &lbl_for_close);
                let n = g.len();
                drop(g);
                sys::emit("pins", json!({ "count": n }));
            }
        });
        let win_clone = win.clone();
        std::thread::spawn(move || {
            for delay in [120u64, 350, 700] {
                std::thread::sleep(std::time::Duration::from_millis(delay));
                let js = format!("if(window.__setPin) window.__setPin({:?}, {}, {});", b64, w, hgt);
                let _ = win_clone.eval(&js);
            }
        });
        prune_and_emit();
    }
}

pub fn start() {
    std::thread::spawn(|| {
        let Some((px, w, h)) = ocr::capture_region() else { return };
        spawn_pin(px, w, h, None);
        sys::emit("pin-msg", json!({ "title": "Pinned", "text": "drag to move · double-click to close" }));
    });
}

pub fn pin_clipboard() -> bool {
    let Some((px, w, h)) = clip::read_image_bgra() else { return false };
    spawn_pin(px, w, h, None);
    sys::emit("pin-msg", json!({ "title": "Pinned", "text": "from clipboard · double-click to close" }));
    true
}
