// Window positioning, cursor tracking, and click-through toggling on macOS and Linux.
use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering::SeqCst};
use std::sync::OnceLock;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::{LogicalPosition, WebviewWindow};

use crate::sys;

pub const WIN_W: f64 = 780.0;
pub const WIN_H: f64 = 470.0;

pub static OFFSET_Y: AtomicIsize = AtomicIsize::new(0);
pub static HOTKEY_WANTED: AtomicBool = AtomicBool::new(true);
pub static FOLLOW_CURSOR_MON: AtomicBool = AtomicBool::new(false);
pub static DOCK_POS_BP: std::sync::atomic::AtomicI32 = std::sync::atomic::AtomicI32::new(500);

pub fn set_stack_open(_open: bool) {}
pub fn set_dock_edge_str(_s: &str) {}
pub fn dock_drag_start() {}
pub fn dock_reset() {}

static WIN: OnceLock<WebviewWindow> = OnceLock::new();
static INTERACTIVE: AtomicBool = AtomicBool::new(false);
static TYPING: AtomicBool = AtomicBool::new(false);
static HAS_GLOBAL_CURSOR: AtomicBool = AtomicBool::new(false);

pub fn init_window(win: &WebviewWindow) {
    let _ = WIN.set(win.clone());
    place(win);
}

fn place(win: &WebviewWindow) -> (f64, f64, f64) {
    let (mut mon_x, mut mon_y, mut mon_w, mut scale) = (0.0f64, 0.0f64, 1440.0f64, 1.0f64);
    if let Ok(Some(m)) = win.primary_monitor() {
        scale = m.scale_factor().max(1.0);
        mon_x = m.position().x as f64 / scale;
        mon_y = m.position().y as f64 / scale;
        mon_w = m.size().width as f64 / scale;
    }
    let ox = (mon_x + (mon_w - WIN_W) / 2.0).round();
    let oy = mon_y + OFFSET_Y.load(SeqCst) as f64;
    let _ = win.set_position(LogicalPosition::new(ox, oy));
    (ox, oy, scale)
}

pub fn set_hitbox(_l: i32, _t: i32, _r: i32, _b: i32, _vw: i32, _vh: i32) {}

pub fn set_interactive(on: bool) {
    INTERACTIVE.store(on, SeqCst);
    if !HAS_GLOBAL_CURSOR.load(SeqCst) {
        return; // without global cursor polling (e.g. pure Wayland), keep events enabled
    }
    if let Some(w) = WIN.get() {
        let _ = w.set_ignore_cursor_events(!on);
    }
}

pub fn set_typing(on: bool, _restore: bool) -> Value {
    TYPING.store(on, SeqCst);
    let ctx = if on { fg_context() } else { json!({}) };
    if let Some(w) = WIN.get() {
        if on {
            let _ = w.set_ignore_cursor_events(false);
        } else if HAS_GLOBAL_CURSOR.load(SeqCst) && !INTERACTIVE.load(SeqCst) {
            let _ = w.set_ignore_cursor_events(true);
        }
    }
    ctx
}

pub fn fg_context() -> Value {
    #[cfg(target_os = "macos")]
    {
        let script = r#"tell application "System Events"
            set p to first application process whose frontmost is true
            set n to name of p
            try
                set t to name of front window of p
            on error
                set t to ""
            end try
            return n & "\n" & t
        end tell"#;
        if let Some(out) = sys::cmd_out("osascript", &["-e", script]) {
            let mut lines = out.lines();
            let exe = lines.next().unwrap_or("").trim();
            let title = lines.next().unwrap_or("").trim();
            return json!({ "title": title, "exe": exe });
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        if let Some(title) = sys::cmd_out("xdotool", &["getactivewindow", "getwindowname"]) {
            let title = title.trim();
            if !title.is_empty() {
                return json!({ "title": title, "exe": "" });
            }
        }
    }
    json!({})
}

// ---------------------------------------------------------------- native global cursor polling
#[cfg(target_os = "macos")]
mod cursor {
    use std::ffi::c_void;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGPoint {
        x: f64,
        y: f64,
    }

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGEventCreate(source: *const c_void) -> *mut c_void;
        fn CGEventGetLocation(event: *const c_void) -> CGPoint;
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFRelease(cf: *const c_void);
    }

    pub struct Tracker;

    impl Tracker {
        pub fn open() -> Option<Self> {
            Some(Self)
        }
        pub fn pos(&self, _scale: f64) -> Option<(f64, f64)> {
            unsafe {
                let ev = CGEventCreate(std::ptr::null());
                if ev.is_null() {
                    return None;
                }
                let pt = CGEventGetLocation(ev);
                CFRelease(ev);
                Some((pt.x, pt.y))
            }
        }
    }
}

#[cfg(not(target_os = "macos"))]
mod cursor {
    use std::ffi::{c_char, c_int, c_uint, c_ulong, c_void};

    type XOpenDisplayFn = unsafe extern "C" fn(*const c_char) -> *mut c_void;
    type XDefaultRootWindowFn = unsafe extern "C" fn(*mut c_void) -> c_ulong;
    type XQueryPointerFn = unsafe extern "C" fn(
        *mut c_void,
        c_ulong,
        *mut c_ulong,
        *mut c_ulong,
        *mut c_int,
        *mut c_int,
        *mut c_int,
        *mut c_int,
        *mut c_uint,
    ) -> c_int;

    extern "C" {
        fn dlopen(filename: *const c_char, flag: c_int) -> *mut c_void;
        fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
    }

    pub struct Tracker {
        dpy: *mut c_void,
        root: c_ulong,
        query: XQueryPointerFn,
    }
    unsafe impl Send for Tracker {}

    impl Tracker {
        pub fn open() -> Option<Self> {
            // Only use X11 pointer polling when an X display is present (X11 or XWayland)
            if std::env::var_os("DISPLAY").is_none() {
                return None;
            }
            unsafe {
                let lib = dlopen(b"libX11.so.6\0".as_ptr() as *const c_char, 1);
                if lib.is_null() {
                    return None;
                }
                let p_open = dlsym(lib, b"XOpenDisplay\0".as_ptr() as *const c_char);
                let p_root = dlsym(lib, b"XDefaultRootWindow\0".as_ptr() as *const c_char);
                let p_query = dlsym(lib, b"XQueryPointer\0".as_ptr() as *const c_char);
                if p_open.is_null() || p_root.is_null() || p_query.is_null() {
                    return None;
                }
                let open_fn: XOpenDisplayFn = std::mem::transmute(p_open);
                let root_fn: XDefaultRootWindowFn = std::mem::transmute(p_root);
                let query: XQueryPointerFn = std::mem::transmute(p_query);
                let dpy = open_fn(std::ptr::null());
                if dpy.is_null() {
                    return None;
                }
                let root = root_fn(dpy);
                Some(Self { dpy, root, query })
            }
        }

        pub fn pos(&self, scale: f64) -> Option<(f64, f64)> {
            unsafe {
                let (mut r, mut c) = (0 as c_ulong, 0 as c_ulong);
                let (mut rx, mut ry, mut wx, mut wy) = (0, 0, 0, 0);
                let mut mask: c_uint = 0;
                if (self.query)(self.dpy, self.root, &mut r, &mut c, &mut rx, &mut ry, &mut wx, &mut wy, &mut mask) != 0 {
                    Some((rx as f64 / scale.max(1.0), ry as f64 / scale.max(1.0)))
                } else {
                    None
                }
            }
        }
    }
}

pub fn start() {
    std::thread::spawn(|| {
        let tracker = cursor::Tracker::open();
        let has_cursor = tracker.is_some();
        HAS_GLOBAL_CURSOR.store(has_cursor, SeqCst);
        if let Some(w) = WIN.get() {
            let _ = w.set_ignore_cursor_events(has_cursor && !INTERACTIVE.load(SeqCst));
        }
        let mut last = (-9999.0f64, -9999.0f64);
        let mut ticks = 0u32;
        let (mut ox, mut oy, mut scale) = WIN.get().map(place).unwrap_or((0.0, 0.0, 1.0));
        loop {
            std::thread::sleep(Duration::from_millis(if has_cursor { 22 } else { 250 }));
            ticks = ticks.wrapping_add(1);
            if ticks % 140 == 0 {
                if let Some(w) = WIN.get() {
                    let (nx, ny, ns) = place(w);
                    ox = nx;
                    oy = ny;
                    scale = ns;
                }
            }
            let Some(tr) = tracker.as_ref() else { continue };
            let Some((gx, gy)) = tr.pos(scale) else { continue };
            // On macOS, window outer_position tracks actual menu-bar clamping
            let (wx, wy) = if let Some(w) = WIN.get() {
                if let Ok(p) = w.outer_position() {
                    (p.x as f64 / scale, p.y as f64 / scale)
                } else {
                    (ox, oy)
                }
            } else {
                (ox, oy)
            };
            let x = gx - wx;
            let y = gy - wy;
            let near = x > -80.0 && x < WIN_W + 80.0 && y > -80.0 && y < WIN_H + 80.0;
            if near && ((x - last.0).abs() > 0.4 || (y - last.1).abs() > 0.4) {
                last = (x, y);
                sys::emit("cursor", json!({ "x": (x * 10.0).round() / 10.0, "y": (y * 10.0).round() / 10.0 }));
            }
        }
    });
}

pub fn start_hotkey() {
    // Global hotkeys on macOS/Linux are optional and avoided without Accessibility/XGrabKey prompts.
}
