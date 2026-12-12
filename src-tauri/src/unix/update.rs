// Update checker on macOS and Linux: checks GitHub Releases latest.json and opens the download page.
use std::sync::Mutex;
use std::time::Duration;

use serde_json::Value;

use crate::{settings, sys};

const LATEST_URL: &str = "https://github.com/raminturne/peeky/releases/latest/download/latest.json";
const RELEASES_URL: &str = "https://github.com/raminturne/peeky/releases/latest";

static READY: Mutex<Option<String>> = Mutex::new(None);

fn parse_ver(s: &str) -> (u32, u32, u32) {
    let s = s.trim().trim_start_matches('v');
    let mut it = s.split('.').map(|p| p.parse::<u32>().unwrap_or(0));
    (it.next().unwrap_or(0), it.next().unwrap_or(0), it.next().unwrap_or(0))
}

pub fn check() -> String {
    let Some(body) = sys::cmd_out("curl", &["-fsSL", "--max-time", "8", LATEST_URL]) else {
        return "failed: offline".to_string();
    };
    let Ok(v) = serde_json::from_str::<Value>(&body) else {
        return "failed: invalid json".to_string();
    };
    let Some(ver) = v.get("version").and_then(|x| x.as_str()) else {
        return "none".to_string();
    };
    if parse_ver(ver) > parse_ver(env!("CARGO_PKG_VERSION")) {
        *READY.lock().unwrap() = Some(ver.to_string());
        format!("ready {ver}")
    } else {
        "none".to_string()
    }
}

pub fn install() -> bool {
    let ver = READY.lock().unwrap().clone();
    let url = match ver {
        Some(v) => format!("https://github.com/raminturne/peeky/releases/tag/v{v}"),
        None => RELEASES_URL.to_string(),
    };
    sys::shell_open(&url, None);
    true
}

pub fn start() {
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(45));
        if !settings::flag("autoUpdate") {
            return;
        }
        let r = check();
        if let Some(ver) = r.strip_prefix("ready ") {
            sys::helper(serde_json::json!({ "t": "update", "version": ver }));
        }
    });
}
