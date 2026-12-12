// LAN IP discovery and online/VPN/proxy watcher on macOS and Linux.
use std::net::{Ipv4Addr, UdpSocket};

use serde_json::json;

use crate::{settings, sys};

pub fn lan_ip() -> Option<Ipv4Addr> {
    for target in ["192.168.1.1", "192.168.0.1", "172.16.0.1", "10.0.0.1", "8.8.8.8"] {
        let Ok(s) = UdpSocket::bind("0.0.0.0:0") else { continue };
        if s.connect((target, 9)).is_err() {
            continue;
        }
        if let Ok(std::net::SocketAddr::V4(a)) = s.local_addr() {
            let ip = *a.ip();
            if ip.is_private() {
                return Some(ip);
            }
        }
    }
    None
}

fn proxy_on() -> bool {
    for k in ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"] {
        if std::env::var(k).map(|v| !v.trim().is_empty()).unwrap_or(false) {
            return true;
        }
    }
    #[cfg(target_os = "macos")]
    if let Some(out) = sys::cmd_out("scutil", &["--proxy"]) {
        if out.contains("HTTPEnable : 1") || out.contains("HTTPSEnable : 1") || out.contains("SOCKSEnable : 1") {
            return true;
        }
    }
    false
}

fn vpn_name() -> String {
    #[cfg(target_os = "macos")]
    {
        if let Some(out) = sys::cmd_out("scutil", &["--nc", "list"]) {
            for line in out.lines() {
                if line.contains("(Connected)") {
                    if let Some(q1) = line.find('"') {
                        if let Some(q2) = line[q1 + 1..].find('"') {
                            return line[q1 + 1..q1 + 1 + q2].to_string();
                        }
                    }
                    return "VPN".to_string();
                }
            }
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        if let Ok(rd) = std::fs::read_dir("/sys/class/net") {
            for e in rd.flatten() {
                let name = e.file_name().to_string_lossy().to_string();
                if name.starts_with("tun") || name.starts_with("wg") || name.starts_with("tailscale") || name.starts_with("ppp") {
                    return name;
                }
            }
        }
    }
    String::new()
}

fn net_state() -> (bool, String, bool) {
    let online = lan_ip().is_some();
    (online, vpn_name(), proxy_on())
}

pub struct Watch {
    last_net: Option<(bool, String, bool)>,
}

impl Watch {
    pub fn new() -> Self {
        Self { last_net: None }
    }

    pub fn poll(&mut self) {
        if !settings::flag("netAlerts") {
            return;
        }
        let now = net_state();
        if self.last_net.as_ref() != Some(&now) {
            let first = self.last_net.is_none();
            self.last_net = Some(now.clone());
            sys::helper(json!({ "t": "net", "online": now.0, "vpn": now.1, "proxy": now.2, "first": first }));
        }
    }
}
