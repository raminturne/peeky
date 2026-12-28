// Power timer (scheduled shutdown / sleep / restart) and instant system power actions (lock, sleep, empty bin).
// The countdown runs here on the Rust side so it never drifts or pauses while the WebView is idle, and cancels
// cleanly if the user cancels or quits the app.
#[cfg(windows)]
use std::os::windows::process::CommandExt;
use std::sync::Mutex;
use std::time::Duration;

use serde_json::{json, Value};
#[cfg(windows)]
use windows::core::PCWSTR;
#[cfg(windows)]
use windows::Win32::System::Power::SetSuspendState;
#[cfg(windows)]
use windows::Win32::System::Shutdown::LockWorkStation;
#[cfg(windows)]
use windows::Win32::UI::Shell::{SHEmptyRecycleBinW, SHERB_NOCONFIRMATION, SHERB_NOPROGRESSUI, SHERB_NOSOUND};

use crate::sys;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Clone)]
struct Plan {
    action: String, // "shutdown" | "sleep" | "restart"
    end_ms: u64,
    total_ms: u64,
    warned: bool,
}

static PLAN: Mutex<Option<Plan>> = Mutex::new(None);

fn payload(p: Option<&Plan>) -> Value {
    match p {
        Some(pl) => {
            let left = pl.end_ms.saturating_sub(sys::now_ms());
            json!({
                "active": true,
                "action": pl.action,
                "leftMs": left,
                "endMs": pl.end_ms,
                "totalMs": pl.total_ms,
                "warned": pl.warned,
            })
        }
        None => json!({ "active": false }),
    }
}

pub fn status() -> Value {
    payload(PLAN.lock().unwrap().as_ref())
}

pub fn schedule(action: &str, seconds: u64) -> Value {
    let act = match action {
        "shutdown" | "sleep" | "restart" => action.to_string(),
        _ => "shutdown".to_string(),
    };
    let secs = seconds.clamp(10, 86_400 * 7);
    let total_ms = secs * 1000;
    let plan = Plan { action: act, end_ms: sys::now_ms() + total_ms, total_ms, warned: secs <= 60 };
    let v = payload(Some(&plan));
    *PLAN.lock().unwrap() = Some(plan);
    sys::emit("power", v.clone());
    v
}

pub fn cancel() -> Value {
    *PLAN.lock().unwrap() = None;
    let v = json!({ "active": false });
    sys::emit("power", v.clone());
    v
}

#[cfg(windows)]
fn execute_power(action: &str) -> bool {
    if action == "shutdown" || action == "restart" {
        crate::rec::finish(); // a running recording is saved first
    }
    match action {
        "shutdown" => std::process::Command::new("shutdown")
            .args(["/s", "/t", "0"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .is_ok(),
        "restart" => std::process::Command::new("shutdown")
            .args(["/r", "/t", "0"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .is_ok(),
        "sleep" => unsafe { SetSuspendState(false, false, false) },
        "lock" => unsafe { LockWorkStation().is_ok() },
        "empty_bin" => unsafe {
            SHEmptyRecycleBinW(None, PCWSTR::null(), SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI | SHERB_NOSOUND).is_ok()
        },
        _ => false,
    }
}

#[cfg(target_os = "macos")]
fn execute_power(action: &str) -> bool {
    let run = |prog: &str, args: &[&str]| std::process::Command::new(prog).args(args).spawn().is_ok();
    match action {
        "shutdown" => run("osascript", &["-e", "tell application \"System Events\" to shut down"]),
        "restart" => run("osascript", &["-e", "tell application \"System Events\" to restart"]),
        "sleep" => run("pmset", &["sleepnow"]),
        "lock" => run("pmset", &["displaysleepnow"]),
        "empty_bin" => run("osascript", &["-e", "tell application \"Finder\" to empty the trash"]),
        _ => false,
    }
}

#[cfg(all(not(windows), not(target_os = "macos")))]
fn execute_power(action: &str) -> bool {
    let run = |prog: &str, args: &[&str]| std::process::Command::new(prog).args(args).spawn().is_ok();
    match action {
        "shutdown" => run("systemctl", &["poweroff"]),
        "restart" => run("systemctl", &["reboot"]),
        "sleep" => run("systemctl", &["suspend"]),
        "lock" => run("loginctl", &["lock-session"]),
        "empty_bin" => {
            if run("gio", &["trash", "--empty"]) {
                return true;
            }
            if let Some(home) = std::env::var_os("HOME") {
                let trash = std::path::PathBuf::from(home).join(".local/share/Trash");
                let _ = std::fs::remove_dir_all(trash.join("files"));
                let _ = std::fs::remove_dir_all(trash.join("info"));
                let _ = std::fs::create_dir_all(trash.join("files"));
                let _ = std::fs::create_dir_all(trash.join("info"));
                return true;
            }
            false
        }
        _ => false,
    }
}

pub fn now(action: &str) -> bool {
    match action {
        "lock" | "sleep" | "empty_bin" => execute_power(action),
        _ => false,
    }
}

pub fn start() {
    std::thread::spawn(|| {
        let mut last_sec: u64 = u64::MAX;
        loop {
            let active = PLAN.lock().unwrap().is_some();
            std::thread::sleep(Duration::from_millis(if active { 250 } else { 600 }));
            let mut fire: Option<String> = None;
            let mut warn: Option<(String, u64)> = None;
            let mut emit_v: Option<Value> = None;
            {
                let mut g = PLAN.lock().unwrap();
                if let Some(pl) = g.as_mut() {
                    let now = sys::now_ms();
                    if now >= pl.end_ms {
                        fire = Some(pl.action.clone());
                        *g = None;
                        last_sec = u64::MAX;
                        emit_v = Some(json!({ "active": false }));
                    } else {
                        let left = pl.end_ms - now;
                        if left <= 60_000 && !pl.warned {
                            pl.warned = true;
                            warn = Some((pl.action.clone(), left));
                        }
                        let sec = left.div_ceil(1000);
                        if sec != last_sec {
                            last_sec = sec;
                            emit_v = Some(payload(Some(pl)));
                        }
                    }
                } else {
                    last_sec = u64::MAX;
                }
            }
            if let Some(v) = emit_v {
                sys::emit("power", v);
            }
            if let Some((action, left)) = warn {
                sys::emit("power-warn", json!({ "action": action, "leftMs": left }));
            }
            if let Some(action) = fire {
                sys::log(&format!("power timer executing: {action}"));
                execute_power(&action);
            }
        }
    });
}
