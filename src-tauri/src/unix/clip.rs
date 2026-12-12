// Clipboard history, pinning, and secret auto-clear on macOS (pbcopy/pbpaste) and Linux (wl-copy/xclip).
use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU32, Ordering::SeqCst};
use std::sync::Mutex;

use image::GenericImageView;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::{settings, sys};

const MAX_CLIPS: usize = 60;

#[derive(Clone)]
enum Body {
    Text(String),
    Image { png: Vec<u8>, w: i32, h: i32, thumb: String },
}

#[derive(Clone)]
struct Item {
    id: u64,
    body: Body,
    pinned: bool,
}

struct State {
    items: Vec<Item>,
    next_id: u64,
    last_text: String,
    skip_text: Option<String>,
}

static STATE: Mutex<State> = Mutex::new(State {
    items: Vec::new(),
    next_id: 1,
    last_text: String::new(),
    skip_text: None,
});
static SEQ: AtomicU32 = AtomicU32::new(1);

#[derive(Serialize, Deserialize)]
struct SavedPin {
    #[serde(default)]
    text: Option<String>,
    #[serde(default)]
    image: Option<String>,
}

fn pins_file() -> PathBuf {
    sys::data_dir().join("clips.json")
}
fn pins_dir() -> PathBuf {
    sys::data_dir().join("clip-pins")
}

fn read_os_text() -> Option<String> {
    #[cfg(target_os = "macos")]
    {
        sys::cmd_out("pbpaste", &[])
    }
    #[cfg(not(target_os = "macos"))]
    {
        if std::env::var_os("WAYLAND_DISPLAY").is_some() {
            if let Some(t) = sys::cmd_out("wl-paste", &["--no-newline"]) {
                return Some(t);
            }
        }
        sys::cmd_out("xclip", &["-o", "-selection", "clipboard"])
            .or_else(|| sys::cmd_out("xsel", &["--clipboard", "--output"]))
    }
}

fn write_os_text(text: &str) -> bool {
    let pipe = |prog: &str, args: &[&str]| -> bool {
        let Ok(mut child) = Command::new(prog).args(args).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).spawn() else {
            return false;
        };
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(text.as_bytes());
        }
        child.wait().map(|s| s.success()).unwrap_or(false)
    };
    #[cfg(target_os = "macos")]
    {
        pipe("pbcopy", &[])
    }
    #[cfg(not(target_os = "macos"))]
    {
        if std::env::var_os("WAYLAND_DISPLAY").is_some() && pipe("wl-copy", &[]) {
            return true;
        }
        pipe("xclip", &["-selection", "clipboard"]) || pipe("xsel", &["--clipboard", "--input"])
    }
}

pub fn write_image_png(png: &[u8]) -> bool {
    #[cfg(target_os = "macos")]
    {
        let p = std::env::temp_dir().join(format!("peeky-clip-{}.png", sys::now_ms()));
        if std::fs::write(&p, png).is_err() {
            return false;
        }
        let script = format!("set the clipboard to (read (POSIX file \"{}\") as «class PNGf»)", p.to_string_lossy());
        let ok = Command::new("osascript").args(["-e", &script]).status().map(|s| s.success()).unwrap_or(false);
        let _ = std::fs::remove_file(&p);
        ok
    }
    #[cfg(not(target_os = "macos"))]
    {
        let pipe = |prog: &str, args: &[&str]| -> bool {
            let Ok(mut child) = Command::new(prog).args(args).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).spawn() else {
                return false;
            };
            if let Some(mut stdin) = child.stdin.take() {
                let _ = stdin.write_all(png);
            }
            child.wait().map(|s| s.success()).unwrap_or(false)
        };
        if std::env::var_os("WAYLAND_DISPLAY").is_some() && pipe("wl-copy", &["--type", "image/png"]) {
            return true;
        }
        pipe("xclip", &["-selection", "clipboard", "-t", "image/png"])
    }
}

pub fn read_image_bgra() -> Option<(Vec<u8>, i32, i32)> {
    let png = {
        #[cfg(target_os = "macos")]
        {
            let p = std::env::temp_dir().join(format!("peeky-clip-in-{}.png", sys::now_ms()));
            let script = format!(
                "try\nset d to the clipboard as «class PNGf»\nset f to open for access (POSIX file \"{}\") with write permission\nwrite d to f\nclose access f\nend try",
                p.to_string_lossy()
            );
            let _ = Command::new("osascript").args(["-e", &script]).output();
            let data = std::fs::read(&p).ok();
            let _ = std::fs::remove_file(&p);
            data?
        }
        #[cfg(not(target_os = "macos"))]
        {
            let try_cmd = |prog: &str, args: &[&str]| -> Option<Vec<u8>> {
                let out = Command::new(prog).args(args).output().ok()?;
                if out.status.success() && !out.stdout.is_empty() { Some(out.stdout) } else { None }
            };
            if std::env::var_os("WAYLAND_DISPLAY").is_some() {
                try_cmd("wl-paste", &["--type", "image/png"])
            } else {
                None
            }
            .or_else(|| try_cmd("xclip", &["-selection", "clipboard", "-t", "image/png", "-o"]))?
        }
    };
    png_to_bgra(&png)
}

pub fn png_to_bgra(png: &[u8]) -> Option<(Vec<u8>, i32, i32)> {
    let img = image::load_from_memory(png).ok()?;
    let (w, h) = img.dimensions();
    let rgba = img.to_rgba8();
    let mut bgra = Vec::with_capacity((w * h * 4) as usize);
    for px in rgba.pixels() {
        bgra.extend_from_slice(&[px[2], px[1], px[0], px[3]]);
    }
    Some((bgra, w as i32, h as i32))
}

fn make_thumb(png: &[u8]) -> Option<(i32, i32, String)> {
    let img = image::load_from_memory(png).ok()?;
    let (w, h) = img.dimensions();
    let thumb = img.thumbnail(88, 56);
    let mut out = Vec::new();
    thumb.write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Png).ok()?;
    Some((w as i32, h as i32, sys::b64(&out)))
}

fn payload(st: &State) -> Value {
    Value::Array(
        st.items
            .iter()
            .map(|c| match &c.body {
                Body::Text(t) => {
                    let flat: String = t.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(120).collect();
                    json!({ "id": c.id, "kind": "text", "preview": flat, "len": t.chars().count(), "pinned": c.pinned })
                }
                Body::Image { w, h, thumb, .. } => {
                    json!({ "id": c.id, "kind": "image", "preview": format!("{w} × {h}"), "len": 0, "pinned": c.pinned, "thumb": thumb })
                }
            })
            .collect(),
    )
}

fn save_pins(st: &State) {
    let dir = pins_dir();
    let _ = std::fs::create_dir_all(&dir);
    let mut list = Vec::new();
    let mut keep = Vec::new();
    for c in st.items.iter().filter(|c| c.pinned) {
        match &c.body {
            Body::Text(t) => list.push(SavedPin { text: Some(t.clone()), image: None }),
            Body::Image { png, .. } => {
                let name = format!("pin-{}.png", c.id);
                let _ = std::fs::write(dir.join(&name), png);
                keep.push(name.clone());
                list.push(SavedPin { text: None, image: Some(name) });
            }
        }
    }
    if let Ok(rd) = std::fs::read_dir(&dir) {
        for e in rd.flatten() {
            let nm = e.file_name().to_string_lossy().to_string();
            if !keep.contains(&nm) {
                let _ = std::fs::remove_file(e.path());
            }
        }
    }
    let _ = std::fs::write(pins_file(), serde_json::to_string(&list).unwrap_or_default());
}

fn emit(st: &State) {
    sys::emit("clips", payload(st));
}

pub fn load() {
    let mut st = STATE.lock().unwrap();
    if let Ok(txt) = std::fs::read_to_string(pins_file()) {
        if let Ok(pins) = serde_json::from_str::<Vec<SavedPin>>(&txt) {
            for p in pins {
                let id = st.next_id;
                st.next_id += 1;
                if let Some(t) = p.text {
                    st.items.push(Item { id, body: Body::Text(t), pinned: true });
                } else if let Some(name) = p.image {
                    if let Ok(png) = std::fs::read(pins_dir().join(name)) {
                        if let Some((w, h, thumb)) = make_thumb(&png) {
                            st.items.push(Item { id, body: Body::Image { png, w, h, thumb }, pinned: true });
                        }
                    }
                }
            }
        }
    }
    if let Some(cur) = read_os_text() {
        st.last_text = cur;
    }
}

pub fn poll_tick() {
    if !settings::flag("clipHistory") && !settings::flag("copyPreview") {
        return;
    }
    let Some(text) = read_os_text() else { return };
    if text.trim().is_empty() || text.len() > 200_000 {
        return;
    }
    let mut st = STATE.lock().unwrap();
    if text == st.last_text {
        return;
    }
    st.last_text = text.clone();
    SEQ.fetch_add(1, SeqCst);
    if st.skip_text.as_deref() == Some(text.as_str()) {
        st.skip_text = None;
        return;
    }
    if settings::flag("clipHistory") {
        st.items.retain(|i| !matches!(&i.body, Body::Text(t) if t == &text && !i.pinned));
        let id = st.next_id;
        st.next_id += 1;
        let pos = st.items.iter().position(|c| !c.pinned).unwrap_or(st.items.len());
        st.items.insert(pos, Item { id, body: Body::Text(text.clone()), pinned: false });
        while st.items.len() > MAX_CLIPS {
            if let Some(i) = st.items.iter().rposition(|c| !c.pinned) {
                st.items.remove(i);
            } else {
                break;
            }
        }
        emit(&st);
    }
    if settings::flag("copyPreview") {
        let flat: String = text.split_whitespace().collect::<Vec<_>>().join(" ");
        let chars = flat.chars().count();
        let short: String = flat.chars().take(60).collect();
        sys::emit("clip", json!({ "kind": "text", "preview": short, "chars": chars, "text": if chars <= 300 { flat } else { String::new() } }));
    }
}

pub fn latest_text() -> Option<String> {
    read_os_text().filter(|s| !s.is_empty()).or_else(|| {
        let st = STATE.lock().unwrap();
        if st.last_text.is_empty() { None } else { Some(st.last_text.clone()) }
    })
}

pub fn list() -> Value {
    payload(&STATE.lock().unwrap())
}

pub fn write_text(text: &str) -> bool {
    let ok = write_os_text(text);
    if ok {
        let mut st = STATE.lock().unwrap();
        st.last_text = text.to_string();
        SEQ.fetch_add(1, SeqCst);
    }
    ok
}

pub fn write_private(text: &str) -> bool {
    let mut st = STATE.lock().unwrap();
    st.skip_text = Some(text.to_string());
    st.last_text = text.to_string();
    drop(st);
    let ok = write_os_text(text);
    if ok {
        SEQ.fetch_add(1, SeqCst);
    }
    ok
}

pub fn sequence() -> u32 {
    SEQ.load(SeqCst)
}

pub fn clear_if_unchanged(seq: u32) {
    if SEQ.load(SeqCst) == seq {
        let _ = write_private("");
    }
}

pub fn copy(id: u64) -> bool {
    let body = STATE.lock().unwrap().items.iter().find(|c| c.id == id).map(|c| c.body.clone());
    match body {
        Some(Body::Text(t)) => write_text(&t),
        Some(Body::Image { png, .. }) => write_image_png(&png),
        None => false,
    }
}

pub fn image_bgra_by_id(id: u64) -> Option<(Vec<u8>, i32, i32)> {
    let png = STATE.lock().unwrap().items.iter().find_map(|c| {
        if c.id == id {
            if let Body::Image { png, .. } = &c.body {
                return Some(png.clone());
            }
        }
        None
    })?;
    png_to_bgra(&png)
}

pub fn pin(id: u64) {
    let mut st = STATE.lock().unwrap();
    if let Some(c) = st.items.iter_mut().find(|c| c.id == id) {
        c.pinned = !c.pinned;
    }
    st.items.sort_by(|a, b| b.pinned.cmp(&a.pinned));
    save_pins(&st);
    emit(&st);
}

pub fn remove(id: u64) {
    let mut st = STATE.lock().unwrap();
    st.items.retain(|c| c.id != id);
    save_pins(&st);
    emit(&st);
}

pub fn clear() {
    let mut st = STATE.lock().unwrap();
    st.items.retain(|c| c.pinned);
    emit(&st);
}
