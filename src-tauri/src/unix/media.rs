// Now Playing media polling and transport controls on macOS (AppleScript) and Linux (MPRIS via playerctl).
use std::process::Command;

use serde_json::json;

use crate::sys;

pub struct Media {
    last_key: String,
    none_sent: bool,
    #[cfg(target_os = "macos")]
    active_app: String,
}

impl Media {
    pub fn new() -> Self {
        Self {
            last_key: String::new(),
            none_sent: true,
            #[cfg(target_os = "macos")]
            active_app: String::new(),
        }
    }

    #[cfg(target_os = "macos")]
    fn query_macos(&mut self) -> Option<(String, String, String, bool, f64, f64)> {
        let script = r#"
set out to ""
if application "Spotify" is running then
    tell application "Spotify"
        set st to player state as string
        if st is "playing" or st is "paused" then
            set t to name of current track
            set a to artist of current track
            set p to (player position * 1000) as integer
            set d to (duration of current track) as integer
            return "Spotify|" & st & "|" & t & "|" & a & "|" & p & "|" & d
        end if
    end tell
end if
if application "Music" is running then
    tell application "Music"
        set st to player state as string
        if st is "playing" or st is "paused" then
            set t to name of current track
            set a to artist of current track
            set p to (player position * 1000) as integer
            set d to ((duration of current track) * 1000) as integer
            return "Music|" & st & "|" & t & "|" & a & "|" & p & "|" & d
        end if
    end tell
end if
return ""
"#;
        let out = sys::cmd_out("osascript", &["-e", script])?;
        let line = out.trim();
        if line.is_empty() {
            return None;
        }
        let parts: Vec<&str> = line.splitn(6, '|').collect();
        if parts.len() < 6 {
            return None;
        }
        let app = parts[0].to_string();
        self.active_app = app.clone();
        let playing = parts[1].eq_ignore_ascii_case("playing");
        let title = parts[2].to_string();
        let artist = parts[3].to_string();
        let pos = parts[4].parse::<f64>().unwrap_or(0.0);
        let dur = parts[5].parse::<f64>().unwrap_or(0.0);
        Some((app, title, artist, playing, pos, dur))
    }

    #[cfg(not(target_os = "macos"))]
    fn query_linux(&self) -> Option<(String, String, String, bool, f64, f64)> {
        let out = sys::cmd_out(
            "playerctl",
            &["metadata", "--format", "{{playerName}}\t{{status}}\t{{title}}\t{{artist}}\t{{position}}\t{{mpris:length}}"],
        )?;
        let line = out.lines().next()?.trim();
        if line.is_empty() {
            return None;
        }
        let parts: Vec<&str> = line.split('\t').collect();
        if parts.len() < 4 {
            return None;
        }
        let app = parts[0].to_string();
        let status = parts[1];
        if !status.eq_ignore_ascii_case("playing") && !status.eq_ignore_ascii_case("paused") {
            return None;
        }
        let playing = status.eq_ignore_ascii_case("playing");
        let title = parts[2].to_string();
        let artist = parts[3].to_string();
        let pos = parts.get(4).and_then(|s| s.parse::<f64>().ok()).unwrap_or(0.0) / 1000.0;
        let dur = parts.get(5).and_then(|s| s.parse::<f64>().ok()).unwrap_or(0.0) / 1000.0;
        Some((app, title, artist, playing, pos, dur))
    }

    pub fn poll(&mut self) {
        #[cfg(target_os = "macos")]
        let info = self.query_macos();
        #[cfg(not(target_os = "macos"))]
        let info = self.query_linux();

        let Some((app, title, artist, playing, pos, dur)) = info else {
            if !self.none_sent {
                sys::helper(json!({ "t": "media", "active": false }));
                self.none_sent = true;
                self.last_key.clear();
            }
            return;
        };
        let key = format!("{title}|{artist}|{app}");
        sys::helper(json!({
            "t": "media", "active": true, "title": title, "artist": artist, "playing": playing, "kind": "Music",
            "canSeek": dur > 0.0, "pos": pos.round(), "dur": dur.max(0.0).round(), "app": app, "key": key,
        }));
        self.none_sent = false;
        if key != self.last_key {
            self.last_key = key.clone();
            sys::helper(json!({ "t": "thumb", "key": key, "data": serde_json::Value::Null }));
        }
    }

    pub fn toggle(&mut self) {
        #[cfg(target_os = "macos")]
        {
            let app = if self.active_app.is_empty() { "Music" } else { &self.active_app };
            let _ = Command::new("osascript").args(["-e", &format!("tell application \"{app}\" to playpause")]).spawn();
        }
        #[cfg(not(target_os = "macos"))]
        let _ = Command::new("playerctl").arg("play-pause").spawn();
    }

    pub fn next(&mut self) {
        #[cfg(target_os = "macos")]
        {
            let app = if self.active_app.is_empty() { "Music" } else { &self.active_app };
            let _ = Command::new("osascript").args(["-e", &format!("tell application \"{app}\" to next track")]).spawn();
        }
        #[cfg(not(target_os = "macos"))]
        let _ = Command::new("playerctl").arg("next").spawn();
    }

    pub fn prev(&mut self) {
        #[cfg(target_os = "macos")]
        {
            let app = if self.active_app.is_empty() { "Music" } else { &self.active_app };
            let _ = Command::new("osascript").args(["-e", &format!("tell application \"{app}\" to previous track")]).spawn();
        }
        #[cfg(not(target_os = "macos"))]
        let _ = Command::new("playerctl").arg("previous").spawn();
    }

    pub fn seek(&mut self, ms: i64) {
        let secs = (ms.max(0) as f64) / 1000.0;
        #[cfg(target_os = "macos")]
        {
            let app = if self.active_app.is_empty() { "Music" } else { &self.active_app };
            let _ = Command::new("osascript")
                .args(["-e", &format!("tell application \"{app}\" to set player position to {secs:.1}")])
                .spawn();
        }
        #[cfg(not(target_os = "macos"))]
        let _ = Command::new("playerctl").args(["position", &format!("{secs:.1}")]).spawn();
    }
}
