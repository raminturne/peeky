// Speedo VPN helper stub on macOS and Linux.
use serde_json::{json, Value};

pub fn command(_cmd: &str, _id: Option<String>, _on: Option<bool>) -> Value {
    json!({ "ok": false })
}

#[allow(dead_code)]
pub fn start() {}
