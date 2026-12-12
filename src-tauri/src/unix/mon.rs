// System monitor (CPU, memory, disk, network, optional NVIDIA GPU) on macOS and Linux.
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use crate::sys;

pub static ON: AtomicBool = AtomicBool::new(false);

fn disk_root() -> Option<(f64, f64, f64, String)> {
    let out = sys::cmd_out("df", &["-k", "/"])?;
    let line = out.lines().nth(1)?;
    let cols: Vec<&str> = line.split_whitespace().collect();
    if cols.len() < 4 {
        return None;
    }
    let total_kb = cols[1].parse::<f64>().ok()?;
    let used_kb = cols[2].parse::<f64>().ok()?;
    let total_gb = total_kb / (1024.0 * 1024.0);
    let used_gb = used_kb / (1024.0 * 1024.0);
    let ratio = if total_kb > 0.0 { (used_kb / total_kb).clamp(0.0, 1.0) } else { 0.0 };
    Some((ratio, used_gb, total_gb, "/".to_string()))
}

#[cfg(not(target_os = "macos"))]
fn cpu_times() -> Option<(u64, u64)> {
    let txt = std::fs::read_to_string("/proc/stat").ok()?;
    let line = txt.lines().next()?;
    let nums: Vec<u64> = line.split_whitespace().skip(1).filter_map(|s| s.parse().ok()).collect();
    if nums.len() < 4 {
        return None;
    }
    let idle = nums[3] + nums.get(4).copied().unwrap_or(0);
    let total: u64 = nums.iter().sum();
    Some((idle, total))
}

#[cfg(not(target_os = "macos"))]
fn mem_info() -> (f64, f64) {
    let Ok(txt) = std::fs::read_to_string("/proc/meminfo") else { return (0.0, 0.0) };
    let (mut total_kb, mut avail_kb) = (0.0f64, 0.0f64);
    for line in txt.lines() {
        if let Some(rest) = line.strip_prefix("MemTotal:") {
            total_kb = rest.split_whitespace().next().and_then(|s| s.parse().ok()).unwrap_or(0.0);
        } else if let Some(rest) = line.strip_prefix("MemAvailable:") {
            avail_kb = rest.split_whitespace().next().and_then(|s| s.parse().ok()).unwrap_or(0.0);
        }
    }
    (total_kb * 1024.0, avail_kb * 1024.0)
}

#[cfg(not(target_os = "macos"))]
fn net_bytes() -> (u64, u64) {
    let Ok(txt) = std::fs::read_to_string("/proc/net/dev") else { return (0, 0) };
    let (mut rx, mut tx) = (0u64, 0u64);
    for line in txt.lines().skip(2) {
        let Some((iface, rest)) = line.split_once(':') else { continue };
        if iface.trim() == "lo" {
            continue;
        }
        let cols: Vec<u64> = rest.split_whitespace().filter_map(|s| s.parse().ok()).collect();
        if cols.len() >= 9 {
            rx = rx.saturating_add(cols[0]);
            tx = tx.saturating_add(cols[8]);
        }
    }
    (rx, tx)
}

#[cfg(not(target_os = "macos"))]
fn nvidia_read() -> (Value, Value) {
    let Some(out) = sys::cmd_out("nvidia-smi", &["--query-gpu=utilization.gpu,temperature.gpu", "--format=csv,noheader,nounits"]) else {
        return (Value::Null, Value::Null);
    };
    let Some(line) = out.lines().next() else { return (Value::Null, Value::Null) };
    let parts: Vec<&str> = line.split(',').map(|s| s.trim()).collect();
    if parts.len() < 2 {
        return (Value::Null, Value::Null);
    }
    let load = parts[0].parse::<f64>().ok().map(|v| json!((v / 100.0).clamp(0.0, 1.0))).unwrap_or(Value::Null);
    let temp = parts[1].parse::<i64>().ok().map(|v| json!(v)).unwrap_or(Value::Null);
    (load, temp)
}

#[cfg(target_os = "macos")]
fn macos_cpu_load() -> f64 {
    if let Some(out) = sys::cmd_out("top", &["-l", "1", "-n", "0", "-stats", "pid"]) {
        for line in out.lines() {
            if line.contains("CPU usage:") {
                if let Some(idle_idx) = line.find("% idle") {
                    let head = &line[..idle_idx];
                    let num = head.rsplit(|c: char| !c.is_ascii_digit() && c != '.').next().unwrap_or("");
                    if let Ok(idle) = num.parse::<f64>() {
                        return ((100.0 - idle) / 100.0).clamp(0.0, 1.0);
                    }
                }
            }
        }
    }
    0.0
}

#[cfg(target_os = "macos")]
fn mem_info() -> (f64, f64) {
    let total = sys::cmd_out("sysctl", &["-n", "hw.memsize"])
        .and_then(|s| s.trim().parse::<f64>().ok())
        .unwrap_or(0.0);
    let mut avail = 0.0f64;
    if let Some(out) = sys::cmd_out("vm_stat", &[]) {
        let mut page = 4096.0f64;
        if let Some(first) = out.lines().next() {
            if let Some(idx) = first.find("page size of ") {
                let s = &first[idx + 13..];
                if let Some(n) = s.split_whitespace().next().and_then(|v| v.parse::<f64>().ok()) {
                    page = n;
                }
            }
        }
        let mut free_pages = 0.0f64;
        for line in out.lines() {
            if line.starts_with("Pages free:") || line.starts_with("Pages inactive:") || line.starts_with("Pages speculative:") {
                if let Some(v) = line.split(':').nth(1) {
                    let n = v.trim().trim_end_matches('.').parse::<f64>().unwrap_or(0.0);
                    free_pages += n;
                }
            }
        }
        avail = (free_pages * page).min(total);
    }
    (total, avail)
}

#[cfg(target_os = "macos")]
fn net_bytes() -> (u64, u64) {
    let Some(out) = sys::cmd_out("netstat", &["-ibn"]) else { return (0, 0) };
    let (mut rx, mut tx) = (0u64, 0u64);
    for line in out.lines().skip(1) {
        if !line.contains("<Link#") || line.starts_with("lo") {
            continue;
        }
        let cols: Vec<&str> = line.split_whitespace().collect();
        if cols.len() >= 10 {
            rx = rx.saturating_add(cols[6].parse::<u64>().unwrap_or(0));
            tx = tx.saturating_add(cols[9].parse::<u64>().unwrap_or(0));
        }
    }
    (rx, tx)
}

pub fn start() {
    std::thread::spawn(|| {
        #[cfg(not(target_os = "macos"))]
        let mut cpu = cpu_times();
        let mut net = net_bytes();
        let mut at = Instant::now();
        let (mut was_on, mut emitted) = (false, false);
        loop {
            std::thread::sleep(Duration::from_millis(if !ON.load(SeqCst) { 150 } else if emitted { 1000 } else { 350 }));
            if !ON.load(SeqCst) {
                was_on = false;
                emitted = false;
                continue;
            }
            let (now_net, secs) = (net_bytes(), at.elapsed().as_secs_f64().max(0.05));
            at = Instant::now();
            #[cfg(not(target_os = "macos"))]
            let now_cpu = cpu_times();

            if was_on {
                #[cfg(not(target_os = "macos"))]
                let load = match (cpu, now_cpu) {
                    (Some((i0, t0)), Some((i1, t1))) if t1 > t0 => 1.0 - (i1.saturating_sub(i0)) as f64 / (t1 - t0) as f64,
                    _ => 0.0,
                };
                #[cfg(target_os = "macos")]
                let load = macos_cpu_load();

                let (total, free) = mem_info();
                let disk = disk_root();
                #[cfg(not(target_os = "macos"))]
                let (gpu, gpu_temp) = nvidia_read();
                #[cfg(target_os = "macos")]
                let (gpu, gpu_temp) = (Value::Null, Value::Null);

                sys::emit(
                    "mon",
                    json!({
                        "cpu": load.clamp(0.0, 1.0),
                        "mem": if total > 0.0 { (1.0 - free / total).clamp(0.0, 1.0) } else { 0.0 },
                        "memUsed": (total - free).max(0.0) / 1073741824.0,
                        "memTotal": total / 1073741824.0,
                        "down": now_net.0.saturating_sub(net.0) as f64 / secs,
                        "up": now_net.1.saturating_sub(net.1) as f64 / secs,
                        "disk": disk.as_ref().map(|d| d.0),
                        "diskUsed": disk.as_ref().map(|d| d.1),
                        "diskTotal": disk.as_ref().map(|d| d.2),
                        "diskName": disk.as_ref().map(|d| d.3.clone()),
                        "gpu": gpu,
                        "gpuTemp": gpu_temp,
                    }),
                );
            }
            emitted = was_on;
            #[cfg(not(target_os = "macos"))]
            {
                cpu = now_cpu;
            }
            net = now_net;
            was_on = true;
        }
    });
}
