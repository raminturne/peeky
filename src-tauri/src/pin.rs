// Pin Screenshot (Snipaste-style): drag a box on screen and float that exact capture above all windows.
// Each pin is a tiny native Win32 layered window (zero WebView overhead):
//   Left-drag        -> move anywhere
//   Scroll wheel     -> zoom in / out smoothly around the cursor
//   Ctrl + wheel     -> change opacity (18%..100%)
//   Double-click / Middle-click / Esc -> close
//   Right-click      -> copy image, OCR text, scan QR, add to shelf, save PNG, opacity, close
use std::ffi::c_void;
use std::sync::atomic::{AtomicU64, Ordering::SeqCst};
use std::sync::Mutex;

use serde_json::json;
use windows::core::{w, HSTRING};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Controls::WM_MOUSELEAVE;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::Shell::Common::COMDLG_FILTERSPEC;
use windows::Win32::UI::Shell::{FileSaveDialog, IFileSaveDialog, FOS_OVERWRITEPROMPT, SIGDN_FILESYSPATH};
use windows::Win32::UI::WindowsAndMessaging::*;

use crate::{clip, ocr, qr, shelf, sys};

const BORDER: i32 = 2;
static NEXT_ID: AtomicU64 = AtomicU64::new(1);
static PINS: Mutex<Vec<isize>> = Mutex::new(Vec::new());

const CMD_COPY: u32 = 1;
const CMD_OCR: u32 = 2;
const CMD_QR: u32 = 3;
const CMD_SHELF: u32 = 4;
const CMD_SAVE: u32 = 5;
const CMD_RESET: u32 = 6;
const CMD_CLOSE: u32 = 7;
const CMD_CLOSE_ALL: u32 = 8;
const CMD_ALPHA_100: u32 = 10;
const CMD_ALPHA_80: u32 = 11;
const CMD_ALPHA_60: u32 = 12;
const CMD_ALPHA_40: u32 = 13;

struct PinState {
    id: u64,
    bgra: Vec<u8>,
    orig_w: i32,
    orig_h: i32,
    scale: f32,
    alpha: u8,
    hovered: bool,
    dragging: bool,
    drag_dx: i32,
    drag_dy: i32,
    tracking_leave: bool,
}

pub fn count() -> usize {
    PINS.lock().unwrap().len()
}

fn emit_count() {
    sys::emit("pins", json!({ "count": count() }));
}

pub fn close_all() -> usize {
    let handles: Vec<isize> = PINS.lock().unwrap().clone();
    let n = handles.len();
    for raw in handles {
        let h = HWND(raw as *mut c_void);
        unsafe {
            if IsWindow(Some(h)).as_bool() {
                let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0));
            }
        }
    }
    n
}

fn bgra_to_png(bgra: &[u8], w: i32, h: i32) -> Option<Vec<u8>> {
    if w <= 0 || h <= 0 {
        return None;
    }
    let mut rgba = bgra.to_vec();
    for p in rgba.chunks_exact_mut(4) {
        p.swap(0, 2);
        p[3] = 255;
    }
    sys::encode_png(&rgba, w as u32, h as u32)
}

fn save_png_dialog(png: Vec<u8>, id: u64) {
    std::thread::spawn(move || unsafe {
        sys::com_init();
        let Ok(d): windows::core::Result<IFileSaveDialog> = CoCreateInstance(&FileSaveDialog, None, CLSCTX_INPROC_SERVER) else { return };
        if let Ok(opts) = d.GetOptions() {
            let _ = d.SetOptions(opts | FOS_OVERWRITEPROMPT);
        }
        let spec = [COMDLG_FILTERSPEC { pszName: w!("PNG image"), pszSpec: w!("*.png") }];
        let _ = d.SetFileTypes(&spec);
        let _ = d.SetDefaultExtension(w!("png"));
        let _ = d.SetFileName(&HSTRING::from(format!("peeky-pin-{id}.png")));
        let _ = d.SetTitle(w!("Save pinned screenshot"));
        sys::allow_foreground();
        if d.Show(None).is_ok() {
            if let Ok(res) = d.GetResult() {
                if let Ok(p) = res.GetDisplayName(SIGDN_FILESYSPATH) {
                    let path = sys::pwstr_take(p);
                    if !path.is_empty() && std::fs::write(&path, &png).is_ok() {
                        sys::emit("pin-msg", json!({ "title": "Saved", "text": std::path::Path::new(&path).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or(path) }));
                    }
                }
            }
        }
    });
}

unsafe fn state_of<'a>(h: HWND) -> Option<&'a mut PinState> {
    let p = GetWindowLongPtrW(h, GWLP_USERDATA) as *mut PinState;
    if p.is_null() { None } else { Some(&mut *p) }
}

unsafe fn apply_scale(h: HWND, st: &mut PinState, new_scale: f32, anchor: Option<POINT>) {
    let clamped = new_scale.clamp(0.2, 4.0);
    if (clamped - st.scale).abs() < 0.001 {
        return;
    }
    let r = sys::rect_of(h);
    let old_w = (r.right - r.left).max(1);
    let old_h = (r.bottom - r.top).max(1);
    let new_w = ((st.orig_w as f32 * clamped).round() as i32).max(24) + BORDER * 2;
    let new_h = ((st.orig_h as f32 * clamped).round() as i32).max(24) + BORDER * 2;
    let (nx, ny) = if let Some(pt) = anchor {
        let rx = (pt.x - r.left) as f32 / old_w as f32;
        let ry = (pt.y - r.top) as f32 / old_h as f32;
        (pt.x - (rx * new_w as f32).round() as i32, pt.y - (ry * new_h as f32).round() as i32)
    } else {
        (r.left + (old_w - new_w) / 2, r.top + (old_h - new_h) / 2)
    };
    st.scale = clamped;
    let _ = SetWindowPos(h, Some(HWND_TOPMOST), nx, ny, new_w, new_h, SWP_NOACTIVATE);
    let _ = InvalidateRect(Some(h), None, false);
}

unsafe fn apply_alpha(h: HWND, st: &mut PinState, a: u8) {
    st.alpha = a.clamp(45, 255);
    let _ = SetLayeredWindowAttributes(h, COLORREF(0), st.alpha, LWA_ALPHA);
}

unsafe fn run_menu(h: HWND, st: &mut PinState) {
    let Ok(menu) = CreatePopupMenu() else { return };
    let Ok(sub) = CreatePopupMenu() else {
        let _ = DestroyMenu(menu);
        return;
    };
    let check = |cond: bool| if cond { MF_STRING | MF_CHECKED } else { MF_STRING };
    let _ = AppendMenuW(sub, check(st.alpha >= 245), CMD_ALPHA_100 as usize, w!("100%"));
    let _ = AppendMenuW(sub, check((185..245).contains(&st.alpha)), CMD_ALPHA_80 as usize, w!("80%"));
    let _ = AppendMenuW(sub, check((130..185).contains(&st.alpha)), CMD_ALPHA_60 as usize, w!("60%"));
    let _ = AppendMenuW(sub, check(st.alpha < 130), CMD_ALPHA_40 as usize, w!("40%"));

    let _ = AppendMenuW(menu, MF_STRING, CMD_COPY as usize, w!("Copy image\tCtrl+C"));
    let _ = AppendMenuW(menu, MF_STRING, CMD_OCR as usize, w!("Extract text (OCR)"));
    let _ = AppendMenuW(menu, MF_STRING, CMD_QR as usize, w!("Scan QR code"));
    let _ = AppendMenuW(menu, MF_STRING, CMD_SHELF as usize, w!("Add to File Shelf"));
    let _ = AppendMenuW(menu, MF_STRING, CMD_SAVE as usize, w!("Save as PNG…\tCtrl+S"));
    let _ = AppendMenuW(menu, MF_SEPARATOR, 0, None);
    let _ = AppendMenuW(menu, MF_POPUP, sub.0 as usize, w!("Opacity"));
    let _ = AppendMenuW(menu, MF_STRING, CMD_RESET as usize, w!("Reset size & opacity\t0"));
    let _ = AppendMenuW(menu, MF_SEPARATOR, 0, None);
    let _ = AppendMenuW(menu, MF_STRING, CMD_CLOSE as usize, w!("Close\tEsc"));
    if count() > 1 {
        let _ = AppendMenuW(menu, MF_STRING, CMD_CLOSE_ALL as usize, w!("Close all pins"));
    }

    let mut pt = POINT::default();
    let _ = GetCursorPos(&mut pt);
    let _ = SetForegroundWindow(h);
    let cmd = TrackPopupMenu(menu, TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_NONOTIFY, pt.x, pt.y, Some(0), h, None).0 as u32;
    let _ = PostMessageW(Some(h), WM_NULL, WPARAM(0), LPARAM(0));
    let _ = DestroyMenu(menu); // destroys sub too

    match cmd {
        CMD_COPY => {
            if let Some(png) = bgra_to_png(&st.bgra, st.orig_w, st.orig_h) {
                if clip::write_image_png(&png) {
                    sys::emit("pin-msg", json!({ "title": "Copied", "text": "pinned screenshot" }));
                }
            }
        }
        CMD_OCR => {
            let (px, w, hgt) = (st.bgra.clone(), st.orig_w, st.orig_h);
            ocr::run_on_bgra(px, w, hgt);
        }
        CMD_QR => {
            let (px, w, hgt) = (st.bgra.clone(), st.orig_w, st.orig_h);
            std::thread::spawn(move || qr::scan_bgra(&px, w, hgt));
        }
        CMD_SHELF => {
            if let Some(png) = bgra_to_png(&st.bgra, st.orig_w, st.orig_h) {
                let list = shelf::add_data(&format!("pin-{}.png", st.id), "image/png", &png);
                sys::emit("shelf", list);
                sys::emit("pin-msg", json!({ "title": "On shelf", "text": format!("pin-{}.png", st.id) }));
            }
        }
        CMD_SAVE => {
            if let Some(png) = bgra_to_png(&st.bgra, st.orig_w, st.orig_h) {
                save_png_dialog(png, st.id);
            }
        }
        CMD_RESET => {
            apply_scale(h, st, 1.0, None);
            apply_alpha(h, st, 255);
        }
        CMD_ALPHA_100 => apply_alpha(h, st, 255),
        CMD_ALPHA_80 => apply_alpha(h, st, 204),
        CMD_ALPHA_60 => apply_alpha(h, st, 153),
        CMD_ALPHA_40 => apply_alpha(h, st, 102),
        CMD_CLOSE => {
            let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0));
        }
        CMD_CLOSE_ALL => {
            close_all();
        }
        _ => {}
    }
}

unsafe extern "system" fn wndproc(h: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_ERASEBKGND => LRESULT(1),
        WM_SETCURSOR => {
            SetCursor(LoadCursorW(None, IDC_SIZEALL).ok());
            LRESULT(1)
        }
        WM_LBUTTONDOWN => {
            if let Some(st) = state_of(h) {
                let mut pt = POINT::default();
                let _ = GetCursorPos(&mut pt);
                let r = sys::rect_of(h);
                st.dragging = true;
                st.drag_dx = pt.x - r.left;
                st.drag_dy = pt.y - r.top;
                SetCapture(h);
                let _ = SetFocus(Some(h));
                let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE);
                let _ = InvalidateRect(Some(h), None, false);
            }
            LRESULT(0)
        }
        WM_MOUSEMOVE => {
            if let Some(st) = state_of(h) {
                if !st.tracking_leave {
                    let mut tme = TRACKMOUSEEVENT { cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE, hwndTrack: h, dwHoverTime: 0 };
                    let _ = TrackMouseEvent(&mut tme);
                    st.tracking_leave = true;
                    if !st.hovered {
                        st.hovered = true;
                        let _ = InvalidateRect(Some(h), None, false);
                    }
                }
                if st.dragging {
                    let mut pt = POINT::default();
                    if GetCursorPos(&mut pt).is_ok() {
                        let _ = SetWindowPos(h, None, pt.x - st.drag_dx, pt.y - st.drag_dy, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
                    }
                }
            }
            LRESULT(0)
        }
        WM_MOUSELEAVE => {
            if let Some(st) = state_of(h) {
                st.tracking_leave = false;
                st.hovered = false;
                let _ = InvalidateRect(Some(h), None, false);
            }
            LRESULT(0)
        }
        WM_LBUTTONUP => {
            if let Some(st) = state_of(h) {
                if st.dragging {
                    st.dragging = false;
                    let _ = ReleaseCapture();
                    let _ = InvalidateRect(Some(h), None, false);
                }
            }
            LRESULT(0)
        }
        WM_CAPTURECHANGED => {
            if let Some(st) = state_of(h) {
                if st.dragging {
                    st.dragging = false;
                    let _ = InvalidateRect(Some(h), None, false);
                }
            }
            LRESULT(0)
        }
        WM_LBUTTONDBLCLK | WM_MBUTTONUP => {
            let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0));
            LRESULT(0)
        }
        WM_RBUTTONUP => {
            if let Some(st) = state_of(h) {
                run_menu(h, st);
            }
            LRESULT(0)
        }
        WM_MOUSEWHEEL => {
            if let Some(st) = state_of(h) {
                let delta = ((wp.0 >> 16) as i16) as f32 / 120.0;
                if GetKeyState(VK_CONTROL.0 as i32) < 0 {
                    let next = (st.alpha as i32 + (delta * 20.0).round() as i32).clamp(45, 255) as u8;
                    apply_alpha(h, st, next);
                } else {
                    let mut pt = POINT::default();
                    let _ = GetCursorPos(&mut pt);
                    let factor = 1.1f32.powf(delta);
                    apply_scale(h, st, st.scale * factor, Some(pt));
                }
            }
            LRESULT(0)
        }
        WM_KEYDOWN => {
            if let Some(st) = state_of(h) {
                let ctrl = GetKeyState(VK_CONTROL.0 as i32) < 0;
                match wp.0 as u16 {
                    0x1B => {
                        let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0));
                    }
                    0x43 if ctrl => {
                        // Ctrl+C
                        if let Some(png) = bgra_to_png(&st.bgra, st.orig_w, st.orig_h) {
                            if clip::write_image_png(&png) {
                                sys::emit("pin-msg", json!({ "title": "Copied", "text": "pinned screenshot" }));
                            }
                        }
                    }
                    0x53 if ctrl => {
                        // Ctrl+S
                        if let Some(png) = bgra_to_png(&st.bgra, st.orig_w, st.orig_h) {
                            save_png_dialog(png, st.id);
                        }
                    }
                    0x30 | 0x60 | 0x52 => {
                        // 0 or R
                        apply_scale(h, st, 1.0, None);
                        apply_alpha(h, st, 255);
                    }
                    0xBB | 0x6B => apply_scale(h, st, st.scale * 1.12, None), // +
                    0xBD | 0x6D => apply_scale(h, st, st.scale / 1.12, None), // -
                    _ => {}
                }
            }
            LRESULT(0)
        }
        WM_PAINT => {
            let mut ps = PAINTSTRUCT::default();
            let dc = BeginPaint(h, &mut ps);
            if let Some(st) = state_of(h) {
                let mut rc = RECT::default();
                let _ = GetClientRect(h, &mut rc);
                let (w, hgt) = (rc.right.max(1), rc.bottom.max(1));
                let mem = CreateCompatibleDC(Some(dc));
                let bmp = CreateCompatibleBitmap(dc, w, hgt);
                let old = SelectObject(mem, HGDIOBJ(bmp.0));

                // Border colour (BGR): accent violet on hover/drag, subtle dark frame at rest
                let border_col = if st.hovered || st.dragging { COLORREF(0x00F06B8A) } else { COLORREF(0x00463E3E) };
                let brush = CreateSolidBrush(border_col);
                FillRect(mem, &rc, brush);
                let _ = DeleteObject(HGDIOBJ(brush.0));

                let mut bi = BITMAPINFO::default();
                bi.bmiHeader = BITMAPINFOHEADER {
                    biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: st.orig_w,
                    biHeight: -st.orig_h,
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                };
                SetStretchBltMode(mem, HALFTONE);
                let _ = SetBrushOrgEx(mem, 0, 0, None);
                StretchDIBits(
                    mem,
                    BORDER,
                    BORDER,
                    (w - BORDER * 2).max(1),
                    (hgt - BORDER * 2).max(1),
                    0,
                    0,
                    st.orig_w,
                    st.orig_h,
                    Some(st.bgra.as_ptr() as *const c_void),
                    &bi,
                    DIB_RGB_COLORS,
                    SRCCOPY,
                );
                let _ = BitBlt(dc, 0, 0, w, hgt, Some(mem), 0, 0, SRCCOPY);
                SelectObject(mem, old);
                let _ = DeleteObject(HGDIOBJ(bmp.0));
                let _ = DeleteDC(mem);
            }
            let _ = EndPaint(h, &ps);
            LRESULT(0)
        }
        WM_NCDESTROY => {
            {
                let mut list = PINS.lock().unwrap();
                list.retain(|&raw| raw != h.0 as isize);
            }
            emit_count();
            let p = SetWindowLongPtrW(h, GWLP_USERDATA, 0) as *mut PinState;
            if !p.is_null() {
                drop(Box::from_raw(p));
            }
            PostQuitMessage(0);
            LRESULT(0)
        }
        _ => DefWindowProcW(h, msg, wp, lp),
    }
}

/// Spawns a floating pinned screenshot window on its own thread.
pub fn spawn_pin(bgra: Vec<u8>, w: i32, hgt: i32, origin: Option<(i32, i32)>) {
    if w < 4 || hgt < 4 || bgra.len() < (w * hgt * 4) as usize {
        return;
    }
    let id = NEXT_ID.fetch_add(1, SeqCst);
    std::thread::spawn(move || unsafe {
        let Ok(mod_h) = GetModuleHandleW(None) else { return };
        let inst = HINSTANCE(mod_h.0);
        let class = w!("PeekyPinWindow");
        let wc = WNDCLASSW {
            style: CS_DBLCLKS,
            lpfnWndProc: Some(wndproc),
            hInstance: inst,
            lpszClassName: class,
            ..Default::default()
        };
        RegisterClassW(&wc);

        let (x, y, init_scale) = if let Some((ox, oy)) = origin {
            (ox - BORDER, oy - BORDER, 1.0f32)
        } else {
            let mut pt = POINT::default();
            let _ = GetCursorPos(&mut pt);
            let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
            let m = if GetMonitorInfoW(MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST), &mut mi).as_bool() {
                mi.rcWork
            } else {
                RECT { left: 0, top: 0, right: 1920, bottom: 1080 }
            };
            let max_w = ((m.right - m.left) as f32 * 0.72).max(200.0);
            let max_h = ((m.bottom - m.top) as f32 * 0.72).max(200.0);
            let s = (max_w / w as f32).min(max_h / hgt as f32).min(1.0);
            let ww = (w as f32 * s).round() as i32 + BORDER * 2;
            let wh = (hgt as f32 * s).round() as i32 + BORDER * 2;
            (m.left + (m.right - m.left - ww) / 2, m.top + (m.bottom - m.top - wh) / 2, s)
        };

        let win_w = ((w as f32 * init_scale).round() as i32).max(24) + BORDER * 2;
        let win_h = ((hgt as f32 * init_scale).round() as i32).max(24) + BORDER * 2;
        let Ok(h) = CreateWindowExW(
            WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
            class,
            w!("Peeky Pin"),
            WS_POPUP,
            x,
            y,
            win_w,
            win_h,
            None,
            None,
            Some(inst),
            None,
        ) else {
            return;
        };

        let state = Box::new(PinState {
            id,
            bgra,
            orig_w: w,
            orig_h: hgt,
            scale: init_scale,
            alpha: 255,
            hovered: false,
            dragging: false,
            drag_dx: 0,
            drag_dy: 0,
            tracking_leave: false,
        });
        SetWindowLongPtrW(h, GWLP_USERDATA, Box::into_raw(state) as isize);
        let _ = SetLayeredWindowAttributes(h, COLORREF(0), 255, LWA_ALPHA);
        PINS.lock().unwrap().push(h.0 as isize);
        emit_count();
        let _ = ShowWindow(h, SW_SHOW);
        let _ = InvalidateRect(Some(h), None, false);

        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    });
}

/// Interactive Pin Screenshot: dims the screen, lets the user drag a box, then pins it right in place.
pub fn start() {
    std::thread::spawn(|| {
        let Some(r) = ocr::pick_rect() else { return };
        std::thread::sleep(std::time::Duration::from_millis(140));
        if let Some((px, w, h)) = unsafe { ocr::capture_rect(r, false) } {
            spawn_pin(px, w, h, Some((r.left, r.top)));
            sys::emit("pin-msg", json!({ "title": "Pinned", "text": "scroll to zoom · double-click to close" }));
        }
    });
}

/// Pins whatever image is currently on the clipboard (returns false if no image is there).
pub fn pin_clipboard() -> bool {
    let Some((bgra, w, h)) = clip::read_image_bgra() else { return false };
    spawn_pin(bgra, w, h, None);
    sys::emit("pin-msg", json!({ "title": "Pinned", "text": "from clipboard · double-click to close" }));
    true
}
