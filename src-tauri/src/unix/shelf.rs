// File shelf and Downloads watcher on macOS and Linux.
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

use serde_json::{json, Value};

use crate::{settings, sys};

#[derive(Clone)]
struct FileItem {
    path: String,
    name: String,
    icon: Option<String>,
}

static SHELF: Mutex<Vec<FileItem>> = Mutex::new(Vec::new());

fn payload(list: &[FileItem]) -> Value {
    Value::Array(list.iter().map(|f| json!({ "path": f.path, "name": f.name, "icon": f.icon })).collect())
}

pub fn list() -> Value {
    payload(&SHELF.lock().unwrap())
}

pub fn prune() {
    let mut s = SHELF.lock().unwrap();
    let was = s.len();
    s.retain(|f| Path::new(&f.path).exists());
    if s.len() != was {
        sys::emit("shelf", payload(&s));
    }
}

pub fn take(path: &str) {
    let mut s = SHELF.lock().unwrap();
    let was = s.len();
    s.retain(|f| f.path != path);
    if s.len() != was {
        sys::emit("shelf", payload(&s));
    }
}

pub fn files() -> Vec<(String, String)> {
    SHELF.lock().unwrap().iter().map(|f| (f.path.clone(), f.name.clone())).collect()
}

pub fn add(paths: Vec<String>) -> Value {
    let mut s = SHELF.lock().unwrap();
    for raw in paths {
        let p = Path::new(&raw);
        if !p.exists() || s.iter().any(|f| f.path == raw) {
            continue;
        }
        let name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| raw.clone());
        let icon = sys::file_icon_b64(&raw);
        s.push(FileItem { path: raw, name, icon });
    }
    let v = payload(&s);
    sys::emit("shelf", v.clone());
    v
}

pub fn add_data(name: &str, mime: &str, data: &[u8]) -> Value {
    let dir = sys::temp_dir();
    let _ = std::fs::create_dir_all(&dir);
    let mut clean: String = name.chars().filter(|c| !matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|')).take(100).collect();
    if clean.is_empty() {
        let ext = mime.split('/').nth(1).unwrap_or("bin").split(';').next().unwrap_or("bin");
        clean = format!("file-{}.{ext}", sys::now_ms());
    }
    let out = dir.join(&clean);
    if std::fs::write(&out, data).is_ok() {
        return add(vec![out.to_string_lossy().to_string()]);
    }
    list()
}

pub fn add_url(url: &str) -> Value {
    let u = url.trim();
    if !(u.starts_with("http://") || u.starts_with("https://")) {
        return list();
    }
    let dir = sys::temp_dir();
    let _ = std::fs::create_dir_all(&dir);
    let name = format!("link-{}.url", sys::now_ms());
    let p = dir.join(name);
    let _ = std::fs::write(&p, format!("[InternetShortcut]\nURL={u}\n"));
    add(vec![p.to_string_lossy().to_string()])
}

pub fn remove(path: &str) {
    take(path);
}

pub fn clear() {
    let mut s = SHELF.lock().unwrap();
    s.clear();
    sys::emit("shelf", payload(&s));
}

pub fn reveal(path: &str) {
    if Path::new(path).exists() {
        sys::reveal_in_folder(path);
    }
}

pub fn drag(paths: Vec<String>) {
    // On macOS/Linux without native OLE DoDragDrop, reveal the file in Finder/File Manager so the user can move it immediately.
    if let Some(first) = paths.first() {
        reveal(first);
    }
}

pub fn hook_webview(_win: &tauri::WebviewWindow) {}

fn fmt_size(b: u64) -> String {
    if b < 1024 {
        format!("{b} B")
    } else if b < 1024 * 1024 {
        format!("{:.1} KB", b as f64 / 1024.0)
    } else if b < 1024 * 1024 * 1024 {
        format!("{:.1} MB", b as f64 / (1024.0 * 1024.0))
    } else {
        format!("{:.2} GB", b as f64 / (1024.0 * 1024.0 * 1024.0))
    }
}

const TEMP_EXT: [&str; 4] = ["crdownload", "part", "tmp", "download"];
const RISKY_EXT: [&str; 6] = ["sh", "command", "pkg", "dmg", "appimage", "run"];

fn ext_in(name: &str, list: &[&str]) -> bool {
    Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| list.iter().any(|x| x.eq_ignore_ascii_case(e)))
        .unwrap_or(false)
}

pub fn start_downloads() {
    std::thread::spawn(|| {
        let dir: PathBuf = sys::home_dir().join("Downloads");
        let mut seen: HashSet<String> = HashSet::new();
        if let Ok(rd) = std::fs::read_dir(&dir) {
            for e in rd.flatten() {
                seen.insert(e.file_name().to_string_lossy().to_string());
            }
        }
        loop {
            std::thread::sleep(Duration::from_secs(2));
            if !settings::flag("downloadAlerts") {
                continue;
            }
            let Ok(rd) = std::fs::read_dir(&dir) else { continue };
            let mut cur = HashSet::new();
            for e in rd.flatten() {
                let name = e.file_name().to_string_lossy().to_string();
                cur.insert(name.clone());
                if seen.contains(&name) || name.starts_with('.') || ext_in(&name, &TEMP_EXT) {
                    continue;
                }
                let Ok(meta) = e.metadata() else { continue };
                if !meta.is_file() || meta.len() == 0 {
                    continue;
                }
                let fresh = meta
                    .modified()
                    .ok()
                    .and_then(|m| SystemTime::now().duration_since(m).ok())
                    .map(|d| d.as_secs() < 15)
                    .unwrap_or(false);
                if fresh {
                    let path = e.path().to_string_lossy().to_string();
                    sys::emit(
                        "download",
                        json!({
                            "path": path,
                            "name": name,
                            "size": fmt_size(meta.len()),
                            "icon": Value::Null,
                            "risky": ext_in(&name, &RISKY_EXT),
                        }),
                    );
                }
            }
            seen = cur;
        }
    });
}

pub fn open_download(path: &str) {
    if Path::new(path).exists() {
        sys::shell_open(path, None);
    }
}
