// Mouse handling for a window that is click-through almost all the time.
//
// The page decides when it wants the mouse (cursor on the pill or on the list under it) and says so with
// `set_interactive`. Nothing here is edge-triggered: the wanted state is re-applied to the window 60 times a
// second until it sticks, the page repeats its wish twice a second, and a page that went silent loses the
// mouse — so one lost message can never leave the island unclickable (or blocking the app underneath).
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicIsize, AtomicU64, Ordering::SeqCst};
use std::time::{Duration, Instant};

use serde_json::json;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST};
use windows::Win32::UI::HiDpi::GetDpiForWindow;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

use crate::sys;

pub const WIN_W: f64 = 780.0;
pub const WIN_H: f64 = 470.0;

pub static INTERACTIVE: AtomicBool = AtomicBool::new(false);
pub static TYPING: AtomicBool = AtomicBool::new(false); // a text field is open: the window may take the keyboard
pub static DRAGGING: AtomicBool = AtomicBool::new(false); // a shelf file is on its way out
pub static STACK_OPEN: AtomicBool = AtomicBool::new(false); // a panel or context menu is open (for Esc dismissal)
pub static FOLLOW_CURSOR_MON: AtomicBool = AtomicBool::new(false); // follow cursor monitor instead of primary
pub static DOCK_EDGE: AtomicI32 = AtomicI32::new(0); // 0=top, 1=bottom, 2=left, 3=right
pub static DOCK_POS_BP: AtomicI32 = AtomicI32::new(5000); // 0..=10000 (0.01% precision along active edge)
pub static DOCK_DRAGGING: AtomicBool = AtomicBool::new(false); // dragging the dock grip handle
static DRAG_OFF_X: AtomicI32 = AtomicI32::new(0);
static DRAG_OFF_Y: AtomicI32 = AtomicI32::new(0);
static DRAG_LAST_X: AtomicI32 = AtomicI32::new(i32::MIN);
static DRAG_LAST_Y: AtomicI32 = AtomicI32::new(i32::MIN);
static ESC_CHAIN_UNTIL: AtomicU64 = AtomicU64::new(0); // allows rapid Esc -> Esc -> Esc chaining without hijacking other apps
static HEARTBEAT: AtomicU64 = AtomicU64::new(0);

pub fn set_dock_edge_str(s: &str) {
    let e = match s { "bottom" => 1, "left" => 2, "right" => 3, _ => 0 };
    DOCK_EDGE.store(e, SeqCst);
}
pub fn dock_edge_str(e: i32) -> &'static str {
    match e { 1 => "bottom", 2 => "left", 3 => "right", _ => "top" }
}
pub fn dock_drag_start() {
    unsafe {
        let h = sys::hwnd();
        let mut pt = POINT::default();
        if GetCursorPos(&mut pt).is_ok() && !h.0.is_null() {
            let r = sys::rect_of(h);
            DRAG_OFF_X.store(pt.x - r.left, SeqCst);
            DRAG_OFF_Y.store(pt.y - r.top, SeqCst);
            DRAG_LAST_X.store(r.left, SeqCst);
            DRAG_LAST_Y.store(r.top, SeqCst);
        }
    }
    DOCK_DRAGGING.store(true, SeqCst);
    INTERACTIVE.store(true, SeqCst);
    HEARTBEAT.store(sys::now_ms(), SeqCst);
}
pub fn dock_reset() {
    DOCK_EDGE.store(0, SeqCst);
    DOCK_POS_BP.store(5000, SeqCst);
    crate::settings::put("dockEdge", "top".into());
    crate::settings::put("dockPos", (0.5f64).into());
    crate::settings::broadcast();
    unsafe { place(sys::hwnd()); }
}
static PREV_FG: AtomicIsize = AtomicIsize::new(0);
pub static OFFSET_Y: AtomicIsize = AtomicIsize::new(0); // debug runs sit lower, next to an installed copy
static BOX_L: AtomicI32 = AtomicI32::new(0);
static BOX_T: AtomicI32 = AtomicI32::new(0);
static BOX_R: AtomicI32 = AtomicI32::new(0);
static BOX_B: AtomicI32 = AtomicI32::new(0);
static VIEW_W: AtomicI32 = AtomicI32::new(780);
static VIEW_H: AtomicI32 = AtomicI32::new(470);

pub fn set_hitbox(l: i32, t: i32, r: i32, b: i32, vw: i32, vh: i32) {
    BOX_L.store(l, SeqCst);
    BOX_T.store(t, SeqCst);
    BOX_R.store(r, SeqCst);
    BOX_B.store(b, SeqCst);
    if vw > 0 { VIEW_W.store(vw, SeqCst); }
    if vh > 0 { VIEW_H.store(vh, SeqCst); }
}

pub fn set_stack_open(open: bool) {
    STACK_OPEN.store(open, SeqCst);
}

pub fn set_interactive(on: bool) {
    INTERACTIVE.store(on, SeqCst);
    HEARTBEAT.store(sys::now_ms(), SeqCst);
    if !DRAGGING.load(SeqCst) {
        unsafe {
            let h = sys::hwnd();
            apply_style(h);
            if on && !h.0.is_null() {
                let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            }
        }
    }
}

/// Brings the wanted state onto the real window. Cheap when nothing changed.
unsafe fn apply_style(h: HWND) {
    if h.0.is_null() {
        return;
    }
    let ex = GetWindowLongPtrW(h, GWL_EXSTYLE) as u32;
    // Keep WS_EX_LAYERED stable once applied so DWM / WebView2 does not rebuild the layered surface on every hover toggle.
    let mut want = ex | WS_EX_TOOLWINDOW.0 | WS_EX_LAYERED.0;
    if INTERACTIVE.load(SeqCst) { want &= !WS_EX_TRANSPARENT.0 } else { want |= WS_EX_TRANSPARENT.0 }
    if TYPING.load(SeqCst) { want &= !WS_EX_NOACTIVATE.0 } else { want |= WS_EX_NOACTIVATE.0 }
    if want != ex {
        SetWindowLongPtrW(h, GWL_EXSTYLE, want as isize);
        if want & WS_EX_LAYERED.0 != 0 && ex & WS_EX_LAYERED.0 == 0 {
            let _ = SetLayeredWindowAttributes(h, COLORREF(0), 255, LWA_ALPHA);
        }
        // Flush cached GWL_EXSTYLE hit-test state immediately and assert topmost Z-order authority.
        let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
    }
}

/// Position the island window flush against the saved monitor edge (`top`, `bottom`, `left`, `right`) at `DOCK_POS_BP`.
unsafe fn place(h: HWND) {
    if h.0.is_null() {
        return;
    }
    let scale = GetDpiForWindow(h).max(96) as f64 / 96.0;
    let (w, hgt) = ((WIN_W * scale).round() as i32, (WIN_H * scale).round() as i32);
    let offset_y = OFFSET_Y.load(SeqCst) as i32;
    let (mut ml, mut mt, mut mr, mut mb) = (0, 0, GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
    if FOLLOW_CURSOR_MON.load(SeqCst) || DOCK_DRAGGING.load(SeqCst) {
        let mut pt = POINT::default();
        if GetCursorPos(&mut pt).is_ok() {
            let mon = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
            let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
            if GetMonitorInfoW(mon, &mut mi).as_bool() {
                ml = mi.rcMonitor.left;
                mt = mi.rcMonitor.top;
                mr = mi.rcMonitor.right;
                mb = mi.rcMonitor.bottom;
            }
        }
    }
    let mw = (mr - ml).max(w);
    let mh = (mb - mt).max(hgt);
    let frac = (DOCK_POS_BP.load(SeqCst).clamp(0, 10000) as f64) / 10000.0;
    let edge = DOCK_EDGE.load(SeqCst);
    let (x, y) = match edge {
        1 => (
            (ml + (mw as f64 * frac).round() as i32 - w / 2).clamp(ml, mr - w),
            mb - hgt,
        ),
        2 => (
            ml,
            (mt + (mh as f64 * frac).round() as i32 - hgt / 2).clamp(mt, mb - hgt),
        ),
        3 => (
            mr - w,
            (mt + (mh as f64 * frac).round() as i32 - hgt / 2).clamp(mt, mb - hgt),
        ),
        _ => (
            (ml + (mw as f64 * frac).round() as i32 - w / 2).clamp(ml, mr - w),
            mt + offset_y,
        ),
    };
    let r = sys::rect_of(h);
    if r.left != x || r.top != y || r.right - r.left != w || r.bottom - r.top != hgt {
        let _ = SetWindowPos(h, None, x, y, w, hgt, SWP_NOZORDER | SWP_NOACTIVATE);
    }
}

/// A text field opened or closed on the pill. While one is open the window is an ordinary focusable window.
pub fn set_typing(on: bool, restore: bool) -> serde_json::Value {
    let h = sys::hwnd();
    let mut ctx = json!({});
    unsafe {
        if on {
            let fg = GetForegroundWindow();
            if sys::root_of(fg) != h {
                PREV_FG.store(fg.0 as isize, SeqCst);
                ctx = context_of(fg);
            }
            TYPING.store(true, SeqCst);
            INTERACTIVE.store(true, SeqCst);
            HEARTBEAT.store(sys::now_ms(), SeqCst);
            apply_style(h);
            sys::force_foreground(h);
        } else if TYPING.swap(false, SeqCst) {
            apply_style(h);
            let prev = HWND(PREV_FG.swap(0, SeqCst) as *mut _);
            if restore && !prev.0.is_null() && IsWindow(Some(prev)).as_bool() && sys::root_of(GetForegroundWindow()) == h {
                let _ = SetForegroundWindow(prev);
            }
        }
    }
    ctx
}

/// What the user is looking at (window title and program): used to suggest a name when a password is saved.
unsafe fn context_of(w: HWND) -> serde_json::Value {
    let exe = sys::exe_of_pid(sys::pid_of(w)).unwrap_or_default();
    json!({ "title": sys::title_of(w), "exe": exe.rsplit('\\').next().unwrap_or("") })
}
/// The same, for the window in front right now, without taking the focus from it ({} when the island itself is in front).
pub fn fg_context() -> serde_json::Value {
    unsafe {
        let fg = GetForegroundWindow();
        if fg.0.is_null() || sys::root_of(fg) == sys::hwnd() {
            return json!({});
        }
        context_of(fg)
    }
}

pub fn start() {
    std::thread::spawn(|| unsafe {
        let h = sys::hwnd();
        let swapped = GetSystemMetrics(SM_SWAPBUTTON) != 0;
        let vk = if swapped { VK_RBUTTON } else { VK_LBUTTON };
        let vk_r = if swapped { VK_LBUTTON } else { VK_RBUTTON };
        let (mut last, mut last_emit, mut was_near) = ((i32::MIN, i32::MIN), Instant::now(), false);
        let (mut down, mut rdown, mut esc_down, mut ours, mut tick, mut said_at, mut last_top_fix) = (false, false, false, false, 0u64, 0u64, 0u64);
        place(h);
        let mut calm = false; // the cursor is nowhere near the island and nothing holds the mouse: look less often
        loop {
            std::thread::sleep(Duration::from_millis(if DOCK_DRAGGING.load(SeqCst) { 4 } else if calm { 32 } else { 8 }));
            tick += if calm { 4 } else { 1 };
            if !IsWindow(Some(h)).as_bool() {
                break;
            }
            let now = sys::now_ms();
            // a page that stopped talking must not keep the mouse
            if INTERACTIVE.load(SeqCst) && !TYPING.load(SeqCst) && now.saturating_sub(HEARTBEAT.load(SeqCst)) > 4000 {
                INTERACTIVE.store(false, SeqCst);
                sys::log("page silent for 4s while holding the mouse: released it");
            }
            if !DRAGGING.load(SeqCst) {
                apply_style(h);
                if tick % 200 < if calm { 4 } else { 1 } {
                    let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                }
                if tick % 240 < if calm { 4 } else { 1 } && !DOCK_DRAGGING.load(SeqCst) && (!FOLLOW_CURSOR_MON.load(SeqCst) || (!INTERACTIVE.load(SeqCst) && !TYPING.load(SeqCst))) {
                    place(h);
                }
            }

            let mut pt = POINT::default();
            if GetCursorPos(&mut pt).is_err() {
                continue;
            }
            // Silky-smooth 1px-accurate live dragging preserving exact grip offset; snaps to nearest edge on release.
            if DOCK_DRAGGING.load(SeqCst) {
                let d_held = GetAsyncKeyState(vk.0 as i32) < 0;
                let mon = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
                let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
                if GetMonitorInfoW(mon, &mut mi).as_bool() {
                    let rc = mi.rcMonitor;
                    let r = sys::rect_of(h);
                    let w = (r.right - r.left).max(1);
                    let hgt = (r.bottom - r.top).max(1);
                    let raw_x = (pt.x - DRAG_OFF_X.load(SeqCst)).clamp(rc.left, (rc.right - w).max(rc.left));
                    let raw_y = (pt.y - DRAG_OFF_Y.load(SeqCst)).clamp(rc.top, (rc.bottom - hgt).max(rc.top));
                    let dt = (pt.y - rc.top).max(0) as f64;
                    let db = (rc.bottom - pt.y).max(0) as f64;
                    let dl = (pt.x - rc.left).max(0) as f64;
                    let dr = (rc.right - pt.x).max(0) as f64;
                    let side_snap = 140.0;
                    let edge = if dl < side_snap && dl <= dt && dl <= db && dl <= dr {
                        2 // left
                    } else if dr < side_snap && dr <= dt && dr <= db && dr < dl {
                        3 // right
                    } else if db < dt {
                        1 // bottom
                    } else {
                        0 // top
                    };
                    let offset_y = OFFSET_Y.load(SeqCst) as i32;
                    let (nx_pos, ny_pos) = match edge {
                        0 => (raw_x, rc.top + offset_y),
                        1 => (raw_x, rc.bottom - hgt),
                        2 => (rc.left, raw_y),
                        _ => (rc.right - w, raw_y),
                    };
                    if nx_pos != DRAG_LAST_X.load(SeqCst) || ny_pos != DRAG_LAST_Y.load(SeqCst) {
                        DRAG_LAST_X.store(nx_pos, SeqCst);
                        DRAG_LAST_Y.store(ny_pos, SeqCst);
                        let _ = SetWindowPos(h, Some(HWND_TOPMOST), nx_pos, ny_pos, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
                    }
                    let prev_e = DOCK_EDGE.swap(edge, SeqCst);
                    let mw = (rc.right - rc.left).max(1) as f64;
                    let mh = (rc.bottom - rc.top).max(1) as f64;
                    let frac = match edge {
                        2 | 3 => (((ny_pos + hgt / 2) - rc.top) as f64 / mh).clamp(0.0, 1.0),
                        _ => (((nx_pos + w / 2) - rc.left) as f64 / mw).clamp(0.0, 1.0),
                    };
                    DOCK_POS_BP.store((frac * 10000.0).round() as i32, SeqCst);
                    if edge != prev_e {
                        sys::emit("dock-edge", json!({ "edge": dock_edge_str(edge), "pos": frac }));
                    }
                    if !d_held {
                        DOCK_DRAGGING.store(false, SeqCst);
                        place(h);
                        crate::settings::put("dockEdge", dock_edge_str(edge).into());
                        crate::settings::put("dockPos", frac.into());
                        crate::settings::broadcast();
                        sys::emit("dock-edge", json!({ "edge": dock_edge_str(edge), "pos": frac }));
                    }
                } else if !d_held {
                    DOCK_DRAGGING.store(false, SeqCst);
                }
                down = d_held;
                calm = false;
                continue;
            }
            let r = sys::rect_of(h);
            let scale = GetDpiForWindow(h).max(96) as f64 / 96.0;
            let (x, y) = ((pt.x - r.left) as f64 / scale, (pt.y - r.top) as f64 / scale);
            let win_w = (r.right - r.left).max(1) as f64;
            let win_h = (r.bottom - r.top).max(1) as f64;
            let nx = (pt.x - r.left) as f64 / win_w;
            let ny = (pt.y - r.top) as f64 / win_h;
            let vw = VIEW_W.load(SeqCst).max(1) as f64;
            let vh = VIEW_H.load(SeqCst).max(1) as f64;
            let (css_x, css_y) = (nx * vw, ny * vh);
            let near = x > -80.0 && x < WIN_W + 80.0 && y > -80.0 && y < WIN_H + 80.0;

            // Zero-latency Rust-side hit-test pre-activation & active Z-order authority guard:
            // Strip WS_EX_TRANSPARENT and reclaim HWND_TOPMOST immediately on cursor entry without waiting for a JS IPC round-trip.
            let (bl, bt, br, bb) = (BOX_L.load(SeqCst), BOX_T.load(SeqCst), BOX_R.load(SeqCst), BOX_B.load(SeqCst));
            let in_pill = br > bl && css_x >= (bl - 16) as f64 && css_x <= (br + 16) as f64 && css_y >= (bt - 10).max(0) as f64 && css_y <= (bb + 14) as f64;
            if in_pill && !DRAGGING.load(SeqCst) {
                if !INTERACTIVE.load(SeqCst) {
                    INTERACTIVE.store(true, SeqCst);
                    HEARTBEAT.store(now, SeqCst);
                    apply_style(h);
                } else if now.saturating_sub(last_top_fix) >= 120 && sys::root_of(WindowFromPoint(pt)) != h {
                    last_top_fix = now;
                    let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                }
            }
            // a wider ring wakes the fast pace before the cursor arrives
            calm = !(x > -400.0 && x < WIN_W + 400.0 && y > -300.0 && y < WIN_H + 300.0) && !INTERACTIVE.load(SeqCst) && !TYPING.load(SeqCst) && !DRAGGING.load(SeqCst) && !down && !rdown;
            if (near || was_near) && (pt.x, pt.y) != last && last_emit.elapsed() >= Duration::from_millis(12) {
                last = (pt.x, pt.y);
                last_emit = Instant::now();
                sys::emit("cursor", json!({ "x": (x * 10.0).round() / 10.0, "y": (y * 10.0).round() / 10.0, "nx": nx, "ny": ny }));
                was_near = near;
            }

            // The page is told about every press that lands on the island. If its own click event never shows up,
            // it performs the click itself — so a swallowed click still does what the user meant.
            let d = GetAsyncKeyState(vk.0 as i32) < 0;
            if d && !down && INTERACTIVE.load(SeqCst) && near {
                let hit = sys::root_of(WindowFromPoint(pt));
                if hit == h {
                    ours = true;
                    sys::emit("press", json!({ "x": x, "y": y, "nx": nx, "ny": ny }));
                } else if now.saturating_sub(said_at) > 30_000 {
                    said_at = now;
                    let exe = sys::exe_of_pid(sys::pid_of(hit)).unwrap_or_default();
                    sys::log(&format!("a press on the island went to another window: class={} title={:?} exe={}", sys::class_of(hit), sys::title_of(hit), exe));
                    let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                }
            }
            if !d && down && ours {
                ours = false;
                sys::emit("release", json!({ "x": x, "y": y, "nx": nx, "ny": ny }));
            }
            down = d;

            // Mirror fallback for secondary (right) clicks so context menus open even if WS_EX_NOACTIVATE swallows one.
            let rd = GetAsyncKeyState(vk_r.0 as i32) < 0;
            if rd && !rdown && INTERACTIVE.load(SeqCst) && near {
                if sys::root_of(WindowFromPoint(pt)) == h {
                    sys::emit("rpress", json!({ "x": x, "y": y, "nx": nx, "ny": ny }));
                }
            }
            rdown = rd;

            // Progressive Escape dismissal: Context Menu -> Panel -> Dock (tools) -> Tuck eyes away.
            // Only fires while actively interacting with Peeky OR within a 3s Esc-chain window after the previous press.
            let esc = GetAsyncKeyState(VK_ESCAPE.0 as i32) < 0;
            if esc && !esc_down && !TYPING.load(SeqCst) {
                let chaining = now < ESC_CHAIN_UNTIL.load(SeqCst);
                let active = STACK_OPEN.load(SeqCst) || INTERACTIVE.load(SeqCst) || sys::root_of(GetForegroundWindow()) == h;
                if active || chaining {
                    ESC_CHAIN_UNTIL.store(now + 3000, SeqCst);
                    sys::emit("hotkey", "escape");
                }
            }
            esc_down = esc;
        }
    });
}

/// Global shortcuts: Ctrl+Alt+N (note), Ctrl+Alt+T (OCR), Ctrl+Alt+Space (command bar), Ctrl+Alt+P (pin), Ctrl+Alt+Q (QR), Ctrl+Alt+Down (toggle pill), Ctrl+Alt+O (copy latest OTP).
pub static HOTKEY_WANTED: AtomicBool = AtomicBool::new(true);
pub fn start_hotkey() {
    std::thread::spawn(|| unsafe {
        const KEYS: [(i32, u32, &str); 7] = [
            (1, 'N' as u32, "Ctrl+Alt+N (quick note)"),
            (2, 'T' as u32, "Ctrl+Alt+T (text grab)"),
            (3, VK_SPACE.0 as u32, "Ctrl+Alt+Space (command bar)"),
            (4, 'P' as u32, "Ctrl+Alt+P (pin screenshot)"),
            (5, 'Q' as u32, "Ctrl+Alt+Q (QR scan)"),
            (6, VK_DOWN.0 as u32, "Ctrl+Alt+Down (toggle pill)"),
            (7, 'O' as u32, "Ctrl+Alt+O (copy latest OTP)"),
        ];
        let mut have = [false; 7];
        let mut tried = false;
        loop {
            let want = HOTKEY_WANTED.load(SeqCst);
            if want && !tried {
                tried = true;
                for (i, &(id, vk, label)) in KEYS.iter().enumerate() {
                    if RegisterHotKey(None, id, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, vk).is_ok() {
                        have[i] = true;
                    } else {
                        sys::log(&format!("{label} is taken by another program: shortcut is off"));
                    }
                }
            } else if !want && tried {
                tried = false;
                for (i, &(id, _, _)) in KEYS.iter().enumerate() {
                    if have[i] {
                        let _ = UnregisterHotKey(None, id);
                        have[i] = false;
                    }
                }
            }
            let mut msg = MSG::default();
            while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
                if msg.message == WM_HOTKEY {
                    match msg.wParam.0 {
                        1 => sys::emit("hotkey", "note"),
                        2 => crate::ocr::start(),
                        3 => sys::emit("hotkey", "cmd"),
                        4 => crate::pin::start(),
                        5 => crate::qr::start(),
                        6 => sys::emit("hotkey", "toggle"),
                        7 => sys::emit("hotkey", "otp"),
                        _ => {}
                    }
                }
            }
            std::thread::sleep(Duration::from_millis(40));
        }
    });
}
