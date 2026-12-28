// Settings (one small JSON file) and the autostart ("Start with OS") entry.
#[cfg(windows)]
use std::ffi::c_void;
use std::sync::Mutex;

use serde_json::{json, Map, Value};
#[cfg(windows)]
use windows::core::HSTRING;
#[cfg(windows)]
use windows::Win32::Foundation::ERROR_SUCCESS;
#[cfg(windows)]
use windows::Win32::System::Registry::*;

use crate::sys;

static SETTINGS: Mutex<Option<Map<String, Value>>> = Mutex::new(None);
const THEMES: [&str; 19] = ["black", "graphite", "paper", "sand", "smoke", "hairline", "midnight", "nebula", "crystal", "ember", "reactor", "venom", "aurora", "neon", "snow", "cloud", "water", "lava", "ice"];
const EYES: [&str; 8] = ["classic", "dots", "lines", "robot", "pixel", "googly", "cat", "visor"];
const BOOLS: [&str; 21] = ["recSound", "recMic", "recKeep", "recHide", "smallPlayer", "autoUpdate", "musicReact", "netAlerts", "sensorDot", "smartCopy", "otpDetect", "autoHide", "hideVideo", "copyPreview", "clipHistory", "deviceAlerts", "downloadAlerts", "shelf", "visuals", "noteHotkey", "vaultSymbols"];
const CALENDARS: [&str; 5] = ["gregorian", "shamsi", "shamsi-fa", "qamari", "both"];

fn defaults() -> Map<String, Value> {
    json!({
        "autoHide": true, "dndHint": false, "toured": false, "calendar": "gregorian", "hideVideo": true, "smallPlayer": false,
        "copyPreview": true, "clipHistory": true, "deviceAlerts": true, "downloadAlerts": true, "shelf": true, "visuals": true,
        "notifSeconds": 4,          // how long a notification stays on the pill
        "quietUntil": 0,            // alerts are muted until this moment (ms since 1970); 0 = not muted
        "face": "eyes",             // what the resting pill shows: "eyes" or "clock"
        "eyes": "classic",          // the shape of the eyes, see EYES
        "noteHotkey": true,         // Ctrl+Alt+N/T/Space/P/Q global shortcuts
        "notifStyle": "line",       // how a notification looks: one line, a drop that turns into a card, or a glance
        "notifSound": "off",        // off until the person picks one
        "soundLevel": "mid",
        "recSound": true, "recMic": false, // the screen recorder's two switches, as they were last time
        "recSoundDev": Value::Null, "recMicDev": Value::Null, // which device each one records ({ id, name }); null = the one Windows uses
        "recDir": "",               // where the videos go; empty = Videos\Peeky
        "recKeep": true,            // a finished video also waits on the pill, to be dragged out
        "recHide": false,           // the pill is out of sight while the screen is recorded
        "recHint": false,           // it was said once that finished videos need not wait on the pill
        "appRules": {},             // per app: silent, off, its own sound, or muted until a moment
        "newsSeen": "",             // the last "what is new" page that was closed
        "vaultLength": 18, "vaultSymbols": true, "lastUser": "", "beamDir": "",
        "skin": "black",            // the resting pill: plain black or one of the animated skins
        "musicTheme": "sky",        // what plays behind the track: "sky" (colours of the cover) or a skin
        "netAlerts": true, "sensorDot": true, "smartCopy": true, "otpDetect": true, "musicReact": true, "autoUpdate": true,
        "iconSize": "large",        // "normal" | "large"
        "toolbar": Value::Null,     // custom toolbar order, branches (groups) and hidden icons
    })
    .as_object()
    .cloned()
    .unwrap_or_default()
}
fn file() -> std::path::PathBuf {
    sys::data_dir().join("settings.json")
}
fn with<T>(f: impl FnOnce(&mut Map<String, Value>) -> T) -> T {
    let mut g = SETTINGS.lock().unwrap();
    f(g.get_or_insert_with(defaults))
}

pub fn load() {
    let mut map = defaults();
    if let Ok(Value::Object(saved)) = std::fs::read_to_string(file()).map_err(|_| ()).and_then(|t| serde_json::from_str::<Value>(&t).map_err(|_| ())) {
        for (k, v) in saved {
            map.insert(k, v);
        }
    }
    *SETTINGS.lock().unwrap() = Some(map);
}
fn save() {
    let text = with(|m| serde_json::to_string(m).unwrap_or_default());
    let _ = std::fs::write(file(), text);
}
pub fn get(key: &str) -> Value {
    with(|m| m.get(key).cloned().unwrap_or(Value::Null))
}
pub fn flag(key: &str) -> bool {
    get(key).as_bool().unwrap_or(false)
}
pub fn put(key: &str, value: Value) {
    with(|m| m.insert(key.to_string(), value));
    save();
}
pub fn payload() -> Value {
    let mut map = with(|m| m.clone());
    map.insert("autoStartOn".into(), autostart_on().into());
    map.insert("version".into(), env!("CARGO_PKG_VERSION").into());
    map.insert("appName".into(), sys::APP_NAME.into());
    map.insert("canRecord".into(), cfg!(windows).into());
    #[cfg(windows)]
    map.insert("recFolder".into(), crate::rec::folder().to_string_lossy().into());
    #[cfg(windows)]
    map.insert("store".into(), crate::pkg::on().into()); // the Microsoft Store edition
    Value::Object(map)
}
pub fn broadcast() {
    sys::emit("settings", payload());
}

fn valid_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 24 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
fn sanitize_toolbar(v: &Value) -> Option<Value> {
    if v.is_null() {
        return Some(Value::Null);
    }
    let obj = v.as_object()?;
    let bar_in = obj.get("bar")?.as_array()?;
    let hidden_in = obj.get("hidden").and_then(|x| x.as_array());
    if bar_in.len() > 30 {
        return None;
    }
    let mut bar = Vec::new();
    for entry in bar_in {
        if let Some(id) = entry.as_str() {
            if valid_id(id) {
                bar.push(Value::String(id.to_string()));
            }
        } else if let Some(g) = entry.as_object() {
            let gid = g.get("id").and_then(|x| x.as_str()).filter(|s| valid_id(s))?;
            let name = g.get("name").and_then(|x| x.as_str()).unwrap_or("Group").trim().chars().take(24).collect::<String>();
            let items: Vec<Value> = g
                .get("items")
                .and_then(|x| x.as_array())
                .map(|arr| arr.iter().filter_map(|x| x.as_str()).filter(|s| valid_id(s)).take(20).map(|s| Value::String(s.to_string())).collect())
                .unwrap_or_default();
            bar.push(json!({ "id": gid, "name": if name.is_empty() { "Group".to_string() } else { name }, "items": items }));
        }
    }
    let hidden: Vec<Value> = hidden_in
        .map(|arr| arr.iter().filter_map(|x| x.as_str()).filter(|s| valid_id(s)).take(30).map(|s| Value::String(s.to_string())).collect())
        .unwrap_or_default();
    Some(json!({ "bar": bar, "hidden": hidden }))
}

const STYLES: [&str; 3] = ["line", "drip", "peek"];
const SOUNDS: [&str; 7] = ["off", "drop", "santur", "wood", "glass", "knock", "hush"];
fn sanitize_rules(v: &Value) -> Option<Value> {
    let mut out = Map::new();
    for (key, r) in v.as_object()?.iter().take(120) {
        let name: String = r.get("name").and_then(|x| x.as_str()).unwrap_or("").chars().take(60).collect();
        if key.is_empty() || key.len() > 300 || name.is_empty() {
            continue;
        }
        let mode = r.get("mode").and_then(|x| x.as_str()).filter(|m| *m == "silent" || *m == "off" || SOUNDS.contains(m)).unwrap_or("");
        let num = |k: &str| r.get(k).and_then(|x| x.as_f64()).map(|n| n.clamp(0.0, 4e12) as i64).unwrap_or(0);
        out.insert(key.clone(), json!({ "name": name, "mode": mode, "until": num("until"), "seen": num("seen") }));
    }
    Some(Value::Object(out))
}

/// A sound device: its id, and its name so that it can be named while it is unplugged. Null = the one Windows uses.
fn sanitize_device(v: &Value) -> Option<Value> {
    if v.is_null() {
        return Some(Value::Null);
    }
    let id = v["id"].as_str().filter(|s| !s.is_empty() && s.len() <= 200 && s.chars().all(|c| c.is_ascii_alphanumeric() || "{}.-_".contains(c)))?;
    let name: String = v["name"].as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(100).collect();
    Some(json!({ "id": id, "name": name }))
}

/// A change asked for by the page: only known keys with sane values are accepted.
pub fn apply(key: &str, value: &Value) {
    match key {
        "autoStart" => {
            let on = value.as_bool().unwrap_or(false);
            put("autoStart", on.into());
            set_autostart(on);
        }
        "calendar" => {
            if let Some(v) = value.as_str().filter(|v| CALENDARS.contains(v)) {
                put(key, v.into());
            }
        }
        "face" => {
            if let Some(v) = value.as_str().filter(|v| ["eyes", "clock"].contains(v)) {
                put(key, v.into());
            }
        }
        "eyes" => {
            if let Some(v) = value.as_str().filter(|v| EYES.contains(v)) {
                put(key, v.into());
            }
        }
        "notifStyle" => {
            if let Some(v) = value.as_str().filter(|v| STYLES.contains(v)) {
                put(key, v.into());
            }
        }
        "notifSound" => {
            if let Some(v) = value.as_str().filter(|v| SOUNDS.contains(v)) {
                put(key, v.into());
            }
        }
        "soundLevel" => {
            if let Some(v) = value.as_str().filter(|v| ["low", "mid", "high"].contains(v)) {
                put(key, v.into());
            }
        }
        "appRules" => {
            if let Some(clean) = sanitize_rules(value) {
                put(key, clean);
            }
        }
        "recSoundDev" | "recMicDev" => {
            if let Some(clean) = sanitize_device(value) {
                put(key, clean);
                #[cfg(windows)]
                crate::rec::device_chosen();
            }
        }
        "newsSeen" => {
            if let Some(v) = value.as_str().filter(|v| v.len() <= 20) {
                put(key, v.into());
            }
        }
        "iconSize" => {
            if let Some(v) = value.as_str().filter(|v| ["normal", "large"].contains(v)) {
                put(key, v.into());
            }
        }
        "toolbar" => {
            if let Some(clean) = sanitize_toolbar(value) {
                put(key, clean);
            }
        }
        "beamDir" | "recDir" => {
            if let Some(v) = value.as_str().filter(|v| std::path::Path::new(v).is_dir()) {
                put(key, v.into());
            }
        }
        "skin" => {
            if let Some(v) = value.as_str().filter(|v| THEMES.contains(v)) {
                put(key, v.into());
            }
        }
        "musicTheme" => {
            if let Some(v) = value.as_str().filter(|v| *v == "sky" || (THEMES.contains(v) && *v != "black")) {
                put(key, v.into());
            }
        }
        "notifSeconds" => {
            if let Some(n) = value.as_f64().map(|n| n.round() as i64).filter(|n| (2..=15).contains(n)) {
                put(key, n.into());
            }
        }
        "quietUntil" => {
            if let Some(n) = value.as_f64().map(|n| n.round() as i64).filter(|n| (0..=4_000_000_000_000).contains(n)) {
                put(key, n.into());
            }
        }
        "vaultLength" => {
            if let Some(n) = value.as_f64().map(|n| n.round() as i64).filter(|n| (8..=40).contains(n)) {
                put(key, n.into());
            }
        }
        "dndHint" | "toured" | "recHint" => put(key, true.into()),
        _ if BOOLS.contains(&key) => put(key, value.as_bool().unwrap_or(false).into()),
        _ => return,
    }
    crate::hit::HOTKEY_WANTED.store(flag("noteHotkey") && sys::debug_dir().is_none(), std::sync::atomic::Ordering::SeqCst);
    broadcast();
}

// ---------------------------------------------------------------- start with OS
fn exe() -> String {
    std::env::current_exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default()
}
pub fn packaged() -> bool {
    let e = exe().to_ascii_lowercase();
    sys::debug_dir().is_none() && !e.contains("\\target\\") && !e.contains("/target/")
}

#[cfg(windows)]
const RUN_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";

#[cfg(windows)]
pub fn autostart_on() -> bool {
    if crate::pkg::on() {
        return crate::pkg::autostart_on();
    }
    unsafe {
        let mut buf = [0u16; 600];
        let mut n = (buf.len() * 2) as u32;
        let r = RegGetValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::APP_NAME), RRF_RT_REG_SZ, None, Some(buf.as_mut_ptr() as *mut c_void), Some(&mut n));
        r == ERROR_SUCCESS && sys::from_wide(&buf).to_lowercase().contains(&exe().to_lowercase())
    }
}
#[cfg(windows)]
pub fn set_autostart(on: bool) {
    if crate::pkg::on() {
        return crate::pkg::set_autostart(on);
    }
    unsafe {
        if on {
            let cmd: Vec<u16> = format!("\"{}\"", exe()).encode_utf16().chain(std::iter::once(0)).collect();
            let _ = RegSetKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::APP_NAME), REG_SZ.0, Some(cmd.as_ptr() as *const c_void), (cmd.len() * 2) as u32);
        } else {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::APP_NAME));
        }
    }
}

#[cfg(target_os = "macos")]
fn autostart_path() -> std::path::PathBuf {
    let home = std::env::var_os("HOME").unwrap_or_default();
    std::path::PathBuf::from(home).join("Library/LaunchAgents/com.peeky.app.plist")
}
#[cfg(target_os = "macos")]
pub fn autostart_on() -> bool {
    autostart_path().exists()
}
#[cfg(target_os = "macos")]
pub fn set_autostart(on: bool) {
    let p = autostart_path();
    if on {
        if let Some(dir) = p.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let bin = exe().replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
        let plist = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\"><dict>\n<key>Label</key><string>com.peeky.app</string>\n<key>ProgramArguments</key><array><string>{bin}</string></array>\n<key>RunAtLoad</key><true/>\n</dict></plist>\n"
        );
        let _ = std::fs::write(p, plist);
    } else {
        let _ = std::fs::remove_file(p);
    }
}

#[cfg(all(not(windows), not(target_os = "macos")))]
fn autostart_path() -> std::path::PathBuf {
    let base = std::env::var_os("XDG_CONFIG_HOME")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| std::path::PathBuf::from(std::env::var_os("HOME").unwrap_or_default()).join(".config"));
    base.join("autostart/peeky.desktop")
}
#[cfg(all(not(windows), not(target_os = "macos")))]
pub fn autostart_on() -> bool {
    autostart_path().exists()
}
#[cfg(all(not(windows), not(target_os = "macos")))]
pub fn set_autostart(on: bool) {
    let p = autostart_path();
    if on {
        if let Some(dir) = p.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let bin = exe();
        let entry = format!(
            "[Desktop Entry]\nType=Application\nName=Peeky\nExec=\"{bin}\"\nX-GNOME-Autostart-enabled=true\n"
        );
        let _ = std::fs::write(p, entry);
    } else {
        let _ = std::fs::remove_file(p);
    }
}

/// The installed copy starts with the OS unless the user switched that off. Checked on every launch, so it
/// heals itself if an installer or a cleaner removed the entry (or the app moved to a new folder).
pub fn ensure_autostart() {
    #[cfg(windows)]
    if crate::pkg::on() {
        return; // Windows does it, and the person's choice there stands
    }
    #[cfg(windows)]
    if packaged() {
        unsafe {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::OLD_NAME));
        }
    }
    if packaged() && get("autoStart") != Value::Bool(false) && !autostart_on() {
        set_autostart(true);
        sys::log(&format!("autostart entry written -> {}", autostart_on()));
    }
}
