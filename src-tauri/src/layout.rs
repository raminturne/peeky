// Text typed with the wrong keyboard language ("sghl" for «سلام»), put right in place: Ctrl+Alt+K takes the
// selected text, or the line up to the caret, types it as the other keyboard would have, and switches to that keyboard.
// The keys are looked up in the keyboards that are installed, so it follows the person's own Persian layout.
use std::time::Duration;

use serde_json::json;
use windows::Win32::Foundation::{LPARAM, WPARAM};
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, PostMessageW, WM_INPUTLANGCHANGEREQUEST};

use crate::{clip, sys};

fn keyboards() -> Vec<HKL> {
    unsafe {
        let n = GetKeyboardLayoutList(None);
        let mut v = vec![HKL::default(); n.max(0) as usize];
        let got = GetKeyboardLayoutList(Some(&mut v)).max(0) as usize;
        v.truncate(got);
        v
    }
}
/// Persian, Arabic, Urdu, Pashto, Kurdish, Uyghur, Sindhi
fn writes_arabic(k: &HKL) -> bool {
    matches!(k.0 as usize & 0x3FF, 0x29 | 0x01 | 0x20 | 0x63 | 0x92 | 0x80 | 0x59)
}
fn arabic(c: char) -> bool {
    matches!(c, '\u{0600}'..='\u{06FF}' | '\u{0750}'..='\u{077F}' | '\u{FB50}'..='\u{FDFF}' | '\u{FE70}'..='\u{FEFC}')
}
fn key_of(c: char, k: HKL) -> Option<i16> {
    let mut b = [0u16; 2];
    let [u] = c.encode_utf16(&mut b) else { return None };
    let r = unsafe { VkKeyScanExW(*u, k) };
    (r != -1).then_some(r)
}
fn typed(key: i16, k: HKL) -> Option<String> {
    let (vk, shift) = ((key & 0xFF) as u32, (key >> 8) as u8);
    let mut state = [0u8; 256];
    for (bit, v) in [(1, VK_SHIFT), (2, VK_CONTROL), (4, VK_MENU)] {
        if shift & bit != 0 {
            state[v.0 as usize] = 0x80;
        }
    }
    let mut buf = [0u16; 8];
    let n = unsafe { ToUnicodeEx(vk, MapVirtualKeyExW(vk, MAPVK_VK_TO_VSC, Some(k)), &state, &mut buf, 4, Some(k)) };
    (n > 0).then(|| String::from_utf16_lossy(&buf[..n as usize]))
}
/// The same keys on the other keyboard. None when there is no other keyboard, or nothing would change.
pub fn convert(text: &str) -> Option<(String, HKL)> {
    let all = keyboards();
    let (ar, la) = (text.chars().filter(|c| arabic(*c)).count(), text.chars().filter(|c| c.is_ascii_alphabetic()).count());
    if ar + la == 0 {
        return None;
    }
    let from_arabic = ar > la;
    let from = *all.iter().find(|k| writes_arabic(k) == from_arabic)?;
    let to = *all.iter().find(|k| writes_arabic(k) != from_arabic)?;
    let mut out = String::with_capacity(text.len() * 2);
    for c in text.chars() {
        // Arabic and Persian spell these two letters with different characters; the keyboard has one of them
        let twin = match c { 'ي' => 'ی', 'ی' => 'ي', 'ك' => 'ک', 'ک' => 'ك', _ => c };
        // what already is in the other script was typed right
        let right = if from_arabic { c.is_ascii_alphabetic() } else { arabic(c) };
        match key_of(c, from).or_else(|| key_of(twin, from)).filter(|_| !right && !c.is_whitespace()).and_then(|k| typed(k, to)) {
            Some(s) => out.push_str(&s),
            None => out.push(c),
        }
    }
    (out != text).then_some((out, to))
}
/// Of a whole line, the part at its end that is in one script: «سلام sghl» → 5 («سلام » stays as it is).
fn tail(line: &str) -> usize {
    let mut kind = None;
    let mut start = line.len();
    for (i, c) in line.char_indices().rev() {
        let k = if arabic(c) { Some(true) } else if c.is_ascii_alphabetic() { Some(false) } else { None };
        if let Some(k) = k {
            if *kind.get_or_insert(k) != k {
                break;
            }
            start = i;
        }
    }
    // the punctuation keys right before the first letter belong to its word (";" is a letter on the other keyboard)
    while let Some(c) = line[..start].chars().next_back().filter(|c| c.is_ascii_punctuation()) {
        start -= c.len_utf8();
    }
    start
}

// ---------------------------------------------------------------- doing it in the window in front
fn press(keys: &[(VIRTUAL_KEY, bool)]) {
    let input: Vec<INPUT> = keys
        .iter()
        .map(|&(vk, up)| {
            let far = matches!(vk, VK_INSERT | VK_HOME | VK_RIGHT);
            let mut flags = if up { KEYEVENTF_KEYUP } else { KEYBD_EVENT_FLAGS(0) };
            if far {
                flags |= KEYEVENTF_EXTENDEDKEY;
            }
            let scan = unsafe { MapVirtualKeyW(vk.0 as u32, MAPVK_VK_TO_VSC) } as u16;
            INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: vk, wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: 0 } } }
        })
        .collect();
    unsafe { SendInput(&input, std::mem::size_of::<INPUT>() as i32) };
}
fn chord(hold: VIRTUAL_KEY, key: VIRTUAL_KEY) {
    press(&[(hold, false), (key, false), (key, true), (hold, true)]);
}
/// Copies with Ctrl+Insert: in a terminal Ctrl+C would stop the running program.
fn selected() -> Option<String> {
    let seq = clip::blank()?;
    chord(VK_CONTROL, VK_INSERT);
    for _ in 0..25 {
        std::thread::sleep(Duration::from_millis(20));
        if clip::sequence() != seq {
            std::thread::sleep(Duration::from_millis(20));
            return clip::read_text().filter(|t| !t.trim().is_empty());
        }
    }
    None
}
fn say(ok: bool, title: &str, text: &str) {
    sys::emit("layout", json!({ "ok": ok, "title": title, "text": text }));
}
pub fn fix() {
    std::thread::spawn(|| {
        let front = unsafe { GetForegroundWindow() };
        if front.0.is_null() || sys::root_of(front) == sys::hwnd() {
            return;
        }
        // the shortcut's own keys must be up before other keys are pressed
        for _ in 0..75 {
            let down = [VK_CONTROL, VK_MENU, VK_SHIFT, VK_LWIN, VK_K].iter().any(|k| unsafe { GetAsyncKeyState(k.0 as i32) } < 0);
            if !down {
                break;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        let kept = clip::keep();
        let done = swap(front);
        std::thread::sleep(Duration::from_millis(450)); // the program reads the pasted text in its own time
        clip::give_back(kept);
        match done {
            Ok((text, to)) => {
                unsafe {
                    let _ = PostMessageW(Some(front), WM_INPUTLANGCHANGEREQUEST, WPARAM(0), LPARAM(to.0 as isize));
                }
                say(true, "Fixed", &text);
            }
            Err(why) => say(false, "Nothing to fix", why),
        }
    });
}
fn swap(front: windows::Win32::Foundation::HWND) -> Result<(String, HKL), &'static str> {
    if keyboards().iter().map(writes_arabic).fold((false, false), |a, x| (a.0 | x, a.1 | !x)) != (true, true) {
        return Err("only one keyboard language is installed");
    }
    // some editors copy the whole line when nothing is selected: that is not a selection
    let picked = selected().filter(|t| !(t.ends_with('\n') && t.trim_end_matches(['\r', '\n']).lines().count() == 1));
    let (keep, wrong) = match picked {
        Some(t) => (String::new(), t),
        None => {
            chord(VK_SHIFT, VK_HOME);
            std::thread::sleep(Duration::from_millis(40));
            let line = selected().filter(|l| !l.contains('\n') && l.chars().count() <= 500);
            let Some(line) = line else {
                press(&[(VK_RIGHT, false), (VK_RIGHT, true)]);
                return Err("select the text first");
            };
            let at = tail(&line);
            (line[..at].to_string(), line[at..].to_string())
        }
    };
    let back = |keep: &str| if !keep.is_empty() { press(&[(VK_RIGHT, false), (VK_RIGHT, true)]) };
    let Some((right, to)) = convert(&wrong) else {
        back(&keep);
        return Err("this text looks right");
    };
    if unsafe { GetForegroundWindow() } != front || !clip::write_private(&format!("{keep}{right}")) {
        return Err("the window changed");
    }
    chord(VK_SHIFT, VK_INSERT);
    Ok((right.chars().take(60).collect(), to))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn both() -> bool {
        let k = keyboards();
        k.iter().any(writes_arabic) && k.iter().any(|x| !writes_arabic(x))
    }
    #[test]
    fn english_keys_to_persian_and_back() {
        if !both() {
            eprintln!("SKIPPED: only one keyboard language here");
            return;
        }
        let fa = |s: &str| convert(s).map(|x| x.0).unwrap_or_default();
        assert_eq!(fa("sghl"), "سلام");
        assert_eq!(fa("sghl o,fd?").chars().take(9).collect::<String>(), "سلام خوبی");
        assert_eq!(fa("اثممخ"), "hello");
        assert_eq!(fa("اثممخ صخقمی"), "hello world");
        assert_eq!(fa(&fa("the quick brown fox")), "the quick brown fox");
        assert!(convert("123 !").is_none());
        assert!(writes_arabic(&convert("sghl").unwrap().1));
    }
    #[test]
    fn only_the_wrong_end_of_a_line() {
        let cut = |s: &'static str| &s[tail(s)..];
        assert_eq!(cut("سلام sghl"), "sghl");
        assert_eq!(cut("sghl"), "sghl");
        assert_eq!(cut("hello اثممخ"), "اثممخ");
        assert_eq!(cut("سلام ;dhvd"), ";dhvd");
    }
}
