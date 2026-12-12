// Cross-platform Unix (macOS & Linux) helpers mirroring Windows sys.rs.
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine;
use serde_json::Value;
use tauri::{AppHandle, Emitter};

pub const APP_NAME: &str = "Peeky";
#[allow(dead_code)]
pub const OLD_NAME: &str = "Qazi Island";

pub static APP: OnceLock<AppHandle> = OnceLock::new();
pub static DEBUG_DIR: OnceLock<Option<PathBuf>> = OnceLock::new();

pub fn debug_dir() -> Option<&'static PathBuf> {
    DEBUG_DIR.get().and_then(|d| d.as_ref())
}

pub fn emit<S: serde::Serialize + Clone>(event: &str, payload: S) {
    if let Some(a) = APP.get() {
        let _ = a.emit(event, payload);
    }
}

pub fn helper(v: Value) {
    emit("helper", v)
}

pub fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

pub fn b64(bytes: &[u8]) -> String {
    base64::engine::general_purpose::STANDARD.encode(bytes)
}

#[allow(dead_code)]
pub fn unb64(text: &str) -> Option<Vec<u8>> {
    base64::engine::general_purpose::STANDARD.decode(text.trim()).ok()
}

pub fn cmd_out(prog: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(prog).args(args).output().ok()?;
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).to_string())
}

pub fn home_dir() -> PathBuf {
    PathBuf::from(std::env::var_os("HOME").unwrap_or_default())
}

pub fn data_dir() -> PathBuf {
    let dir = match debug_dir() {
        Some(d) => d.join("userdata"),
        None => {
            #[cfg(target_os = "macos")]
            {
                home_dir().join("Library/Application Support").join(APP_NAME)
            }
            #[cfg(not(target_os = "macos"))]
            {
                let base = std::env::var_os("XDG_CONFIG_HOME")
                    .map(PathBuf::from)
                    .unwrap_or_else(|| home_dir().join(".config"));
                base.join(APP_NAME)
            }
        }
    };
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn temp_dir() -> PathBuf {
    std::env::temp_dir().join("PeekyShelf")
}

pub fn log(msg: &str) {
    let dir = data_dir();
    let p = dir.join("island.log");
    if std::fs::metadata(&p).map(|m| m.len() > 256 * 1024).unwrap_or(false) {
        let _ = std::fs::rename(&p, dir.join("island.old.log"));
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&p) {
        let _ = writeln!(f, "[{}] {msg}", now_ms());
    }
}

pub fn pick_folder(title: &str) -> Option<String> {
    #[cfg(target_os = "macos")]
    {
        let safe = title.replace('"', "'");
        let script = format!("POSIX path of (choose folder with prompt \"{safe}\")");
        let out = cmd_out("osascript", &["-e", &script])?;
        let s = out.trim().trim_end_matches('/').to_string();
        if s.is_empty() { None } else { Some(s) }
    }
    #[cfg(not(target_os = "macos"))]
    {
        if let Some(out) = cmd_out("zenity", &["--file-selection", "--directory", "--title", title]) {
            let s = out.trim().to_string();
            if !s.is_empty() {
                return Some(s);
            }
        }
        if let Some(out) = cmd_out("kdialog", &["--getexistingdirectory", &home_dir().to_string_lossy(), "--title", title]) {
            let s = out.trim().to_string();
            if !s.is_empty() {
                return Some(s);
            }
        }
        None
    }
}

pub fn shell_open(target: &str, _args: Option<&str>) {
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(target).spawn();
    #[cfg(not(target_os = "macos"))]
    let _ = Command::new("xdg-open").arg(target).spawn();
}

pub fn reveal_in_folder(path: &str) {
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").args(["-R", path]).spawn();
    #[cfg(not(target_os = "macos"))]
    {
        let p = Path::new(path);
        let dir = p.parent().unwrap_or(p);
        let _ = Command::new("xdg-open").arg(dir).spawn();
    }
}

pub fn encode_png(rgba: &[u8], w: u32, h: u32) -> Option<Vec<u8>> {
    let mut out = Vec::new();
    let img = image::RgbaImage::from_raw(w, h, rgba.to_vec())?;
    img.write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Png).ok()?;
    Some(out)
}

pub fn file_icon_b64(_path: &str) -> Option<String> {
    None
}
