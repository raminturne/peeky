// Background poller for media, volume, clipboard, and network on macOS and Linux.
use std::sync::mpsc::{self, Sender};
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use serde_json::json;

use crate::{audio, clip, media, net, shelf, sys};

#[allow(dead_code)]
pub enum Cmd {
    Toggle,
    Next,
    Prev,
    Seek(i64),
    Vol(f32),
    Mute,
    Act(String, String),
    Dismiss(u32),
    ClearAll,
}

static TX: OnceLock<Sender<Cmd>> = OnceLock::new();

pub fn send(c: Cmd) {
    if let Some(t) = TX.get() {
        let _ = t.send(c);
    }
}

pub fn start() {
    let (tx, rx) = mpsc::channel::<Cmd>();
    let _ = TX.set(tx);
    std::thread::spawn(move || {
        let mut media = media::Media::new();
        let mut netw = net::Watch::new();
        let mut last_vol = String::new();
        let mut t_media = Instant::now() - Duration::from_secs(5);
        let mut t_vol = Instant::now() - Duration::from_secs(5);
        let mut t_net = Instant::now() - Duration::from_secs(10);
        let mut t_clip = Instant::now();
        let mut t_mic = Instant::now() - Duration::from_secs(10);
        let mut last_mic = None;

        loop {
            while let Ok(c) = rx.try_recv() {
                match c {
                    Cmd::Toggle => {
                        media.toggle();
                        t_media = Instant::now() - Duration::from_secs(5);
                    }
                    Cmd::Next => {
                        media.next();
                        t_media = Instant::now() - Duration::from_secs(5);
                    }
                    Cmd::Prev => {
                        media.prev();
                        t_media = Instant::now() - Duration::from_secs(5);
                    }
                    Cmd::Seek(ms) => {
                        media.seek(ms);
                        t_media = Instant::now() - Duration::from_secs(5);
                    }
                    Cmd::Vol(v) => {
                        audio::set_volume(v);
                        t_vol = Instant::now() - Duration::from_secs(5);
                    }
                    Cmd::Mute => {
                        audio::toggle_mute();
                        t_vol = Instant::now() - Duration::from_secs(5);
                    }
                    Cmd::Act(_, _) | Cmd::Dismiss(_) | Cmd::ClearAll => {}
                }
            }
            let now = Instant::now();
            if now.duration_since(t_media) >= Duration::from_millis(1200) {
                t_media = now;
                media.poll();
            }
            if now.duration_since(t_vol) >= Duration::from_millis(900) {
                t_vol = now;
                if let Some((level, mute)) = audio::volume() {
                    let key = format!("{}:{mute}", (level * 100.0).round() as i32);
                    if key != last_vol {
                        last_vol = key;
                        sys::helper(json!({ "t": "vol", "level": level, "mute": mute }));
                    }
                }
            }
            if now.duration_since(t_mic) >= Duration::from_secs(3) {
                t_mic = now;
                let m = audio::mic_muted();
                if last_mic != Some(m) {
                    last_mic = Some(m);
                    sys::helper(json!({ "t": "mic", "has": m.is_some(), "mute": m == Some(true) }));
                }
            }
            if now.duration_since(t_clip) >= Duration::from_millis(750) {
                t_clip = now;
                clip::poll_tick();
            }
            if now.duration_since(t_net) >= Duration::from_secs(4) {
                t_net = now;
                netw.poll();
                shelf::prune();
            }
            std::thread::sleep(Duration::from_millis(90));
        }
    });
}
