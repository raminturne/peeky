// System volume control & gentle visualizer fallback on macOS and Linux.
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::time::Duration;

use crate::sys;

pub static VIZ: AtomicBool = AtomicBool::new(false);

#[cfg(target_os = "macos")]
pub fn volume() -> Option<(f32, bool)> {
    let out = sys::cmd_out("osascript", &["-e", "get volume settings"])?;
    let mut vol: Option<f32> = None;
    let mut muted = false;
    for part in out.split(',') {
        let part = part.trim();
        if let Some(v) = part.strip_prefix("output volume:") {
            if let Ok(n) = v.trim().parse::<f32>() {
                vol = Some((n / 100.0).clamp(0.0, 1.0));
            }
        } else if let Some(m) = part.strip_prefix("output muted:") {
            muted = m.trim().eq_ignore_ascii_case("true");
        }
    }
    vol.map(|v| (v, muted))
}

#[cfg(target_os = "macos")]
pub fn set_volume(level: f32) {
    let pct = (level.clamp(0.0, 1.0) * 100.0).round() as i32;
    let _ = Command::new("osascript")
        .args(["-e", &format!("set volume output volume {pct} without output muted")])
        .spawn();
}

#[cfg(target_os = "macos")]
pub fn toggle_mute() {
    let muted = volume().map(|(_, m)| m).unwrap_or(false);
    let script = if muted {
        "set volume without output muted"
    } else {
        "set volume with output muted"
    };
    let _ = Command::new("osascript").args(["-e", script]).spawn();
}

#[cfg(not(target_os = "macos"))]
pub fn volume() -> Option<(f32, bool)> {
    // Try PipeWire wpctl first (default on Ubuntu 22.04+, Fedora, Arch)
    if let Some(out) = sys::cmd_out("wpctl", &["get-volume", "@DEFAULT_AUDIO_SINK@"]) {
        // Format: "Volume: 0.55" or "Volume: 0.55 [MUTED]"
        let muted = out.contains("MUTED");
        for tok in out.split_whitespace() {
            if let Ok(v) = tok.parse::<f32>() {
                return Some((v.clamp(0.0, 1.0), muted));
            }
        }
    }
    // Fallback: PulseAudio pactl
    if let Some(out) = sys::cmd_out("pactl", &["get-sink-volume", "@DEFAULT_SINK@"]) {
        if let Some(pct_pos) = out.find('%') {
            let head = &out[..pct_pos];
            let num: String = head.chars().rev().take_while(|c| c.is_ascii_digit()).collect::<String>().chars().rev().collect();
            if let Ok(n) = num.parse::<f32>() {
                let muted = sys::cmd_out("pactl", &["get-sink-mute", "@DEFAULT_SINK@"])
                    .map(|s| s.to_ascii_lowercase().contains("yes"))
                    .unwrap_or(false);
                return Some(((n / 100.0).clamp(0.0, 1.0), muted));
            }
        }
    }
    None
}

#[cfg(not(target_os = "macos"))]
pub fn set_volume(level: f32) {
    let v = level.clamp(0.0, 1.0);
    if Command::new("wpctl")
        .args(["set-volume", "@DEFAULT_AUDIO_SINK@", &format!("{v:.2}")])
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
    {
        let _ = Command::new("wpctl").args(["set-mute", "@DEFAULT_AUDIO_SINK@", "0"]).spawn();
        return;
    }
    let pct = format!("{}%", (v * 100.0).round() as i32);
    let _ = Command::new("pactl").args(["set-sink-mute", "@DEFAULT_SINK@", "0"]).spawn();
    let _ = Command::new("pactl").args(["set-sink-volume", "@DEFAULT_SINK@", &pct]).spawn();
}

#[cfg(not(target_os = "macos"))]
pub fn toggle_mute() {
    if Command::new("wpctl")
        .args(["set-mute", "@DEFAULT_AUDIO_SINK@", "toggle"])
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
    {
        return;
    }
    let _ = Command::new("pactl").args(["set-sink-mute", "@DEFAULT_SINK@", "toggle"]).spawn();
}

// ---- the microphone
#[cfg(target_os = "macos")]
static MIC_WAS: std::sync::atomic::AtomicI32 = std::sync::atomic::AtomicI32::new(75);
#[cfg(target_os = "macos")]
pub fn mic_muted() -> Option<bool> {
    let out = sys::cmd_out("osascript", &["-e", "input volume of (get volume settings)"])?;
    out.trim().parse::<i32>().ok().map(|v| {
        if v > 0 {
            MIC_WAS.store(v, SeqCst);
        }
        v == 0
    })
}
#[cfg(target_os = "macos")]
pub fn set_mic(mute: bool) -> Option<bool> {
    let _ = mic_muted(); // remembers the level to come back to
    let v = if mute { 0 } else { MIC_WAS.load(SeqCst) };
    let _ = Command::new("osascript").args(["-e", &format!("set volume input volume {v}")]).status();
    mic_muted()
}
#[cfg(not(target_os = "macos"))]
pub fn mic_muted() -> Option<bool> {
    if let Some(out) = sys::cmd_out("wpctl", &["get-volume", "@DEFAULT_AUDIO_SOURCE@"]) {
        if out.contains("Volume") {
            return Some(out.contains("MUTED"));
        }
    }
    sys::cmd_out("pactl", &["get-source-mute", "@DEFAULT_SOURCE@"]).map(|s| s.to_ascii_lowercase().contains("yes"))
}
#[cfg(not(target_os = "macos"))]
pub fn set_mic(mute: bool) -> Option<bool> {
    let v = if mute { "1" } else { "0" };
    let ok = Command::new("wpctl").args(["set-mute", "@DEFAULT_AUDIO_SOURCE@", v]).status().map(|s| s.success()).unwrap_or(false);
    if !ok {
        let _ = Command::new("pactl").args(["set-source-mute", "@DEFAULT_SOURCE@", v]).status();
    }
    mic_muted()
}
static MIC_OURS: AtomicBool = AtomicBool::new(false);
pub fn mic_by_us(mute: bool) {
    MIC_OURS.store(mute, SeqCst);
}
pub fn release_mic() {
    if MIC_OURS.load(SeqCst) {
        set_mic(false);
    }
}

pub fn start_viz() {
    std::thread::spawn(|| {
        let mut t = 0.0f32;
        loop {
            if !VIZ.load(SeqCst) {
                std::thread::sleep(Duration::from_millis(250));
                continue;
            }
            t += 0.12;
            let bands: Vec<f32> = (0..24)
                .map(|i| {
                    let x = i as f32 * 0.45;
                    (0.22 + 0.18 * (t * 1.4 + x).sin() + 0.12 * (t * 2.7 - x * 0.7).cos()).clamp(0.05, 0.72)
                })
                .collect();
            sys::emit("levels", bands);
            std::thread::sleep(Duration::from_millis(45));
        }
    });
}
