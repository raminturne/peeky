// Quick notes (plain JSON) and the password vault (DPAPI on Windows, Keychain/keyfile + authenticated encryption on macOS/Linux).
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
#[cfg(windows)]
use windows::core::w;
#[cfg(windows)]
use windows::Win32::Foundation::{LocalFree, HLOCAL};
#[cfg(windows)]
use windows::Win32::Security::Cryptography::*;

use crate::{clip, sys};

fn write_atomic(path: &PathBuf, data: &[u8]) -> bool {
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, data).is_ok() && std::fs::rename(&tmp, path).is_ok()
}

// ---------------------------------------------------------------- notes
#[derive(Serialize, Deserialize, Clone)]
struct Note {
    id: u64,
    text: String,
    #[serde(default)]
    pinned: bool,
    at: u64,
    #[serde(default)]
    remind: u64, // when to bring it back as a reminder (ms since 1970), 0 = never
    #[serde(default)]
    fired: bool,
}
static NOTES: Mutex<Option<Vec<Note>>> = Mutex::new(None);

fn notes_file() -> PathBuf {
    sys::data_dir().join("notes.json")
}
fn with_notes<T>(f: impl FnOnce(&mut Vec<Note>) -> T) -> T {
    let mut g = NOTES.lock().unwrap();
    let list = g.get_or_insert_with(|| std::fs::read_to_string(notes_file()).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default());
    f(list)
}
fn notes_changed(list: &mut Vec<Note>) -> Value {
    list.sort_by(|a, b| b.pinned.cmp(&a.pinned).then(b.at.cmp(&a.at)));
    write_atomic(&notes_file(), serde_json::to_string(list).unwrap_or_default().as_bytes());
    let v = serde_json::to_value(&*list).unwrap_or(Value::Null);
    sys::emit("notes", v.clone());
    v
}
pub fn notes() -> Value {
    with_notes(|l| serde_json::to_value(&*l).unwrap_or(Value::Null))
}
pub fn note_save(id: Option<u64>, text: &str, remind: u64) -> Value {
    let text = text.trim();
    with_notes(|l| {
        if text.is_empty() || text.len() > 20_000 {
            return serde_json::to_value(&*l).unwrap_or(Value::Null);
        }
        match id.and_then(|id| l.iter_mut().find(|n| n.id == id)) {
            Some(n) => {
                n.text = text.to_string();
                n.remind = remind;
                n.fired = false;
            }
            None => {
                let id = l.iter().map(|n| n.id).max().unwrap_or(0) + 1;
                l.push(Note { id, text: text.to_string(), pinned: false, at: sys::now_ms(), remind, fired: false });
                if l.len() > 300 {
                    if let Some(i) = l.iter().rposition(|n| !n.pinned) {
                        l.remove(i);
                    }
                }
            }
        }
        notes_changed(l)
    })
}
pub fn note_pin(id: u64) -> Value {
    with_notes(|l| {
        if let Some(n) = l.iter_mut().find(|n| n.id == id) {
            n.pinned = !n.pinned;
        }
        notes_changed(l)
    })
}
pub fn note_fired(id: u64) -> Value {
    with_notes(|l| {
        if let Some(n) = l.iter_mut().find(|n| n.id == id) {
            n.fired = true;
        }
        notes_changed(l)
    })
}
pub fn note_remove(id: u64) -> Value {
    with_notes(|l| {
        l.retain(|n| n.id != id);
        notes_changed(l)
    })
}

// ---------------------------------------------------------------- vault
#[derive(Serialize, Deserialize, Clone)]
struct Entry {
    id: u64,
    site: String,
    user: String,
    pass: String,
    at: u64,
}
struct Vault {
    entries: Vec<Entry>,
    unreadable: bool, // a vault file exists but could not be opened: never write over it
}
static VAULT: Mutex<Option<Vault>> = Mutex::new(None);
const ENTROPY: &[u8] = b"island.vault.v1";

fn vault_file() -> PathBuf {
    sys::data_dir().join("vault.bin")
}
#[cfg(windows)]
fn blob(data: &[u8]) -> CRYPT_INTEGER_BLOB {
    CRYPT_INTEGER_BLOB { cbData: data.len() as u32, pbData: data.as_ptr() as *mut u8 }
}
#[cfg(windows)]
unsafe fn take(out: CRYPT_INTEGER_BLOB) -> Vec<u8> {
    let v = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
    let _ = LocalFree(Some(HLOCAL(out.pbData as *mut _)));
    v
}
#[cfg(windows)]
fn protect(data: &[u8]) -> Option<Vec<u8>> {
    unsafe {
        let mut out = CRYPT_INTEGER_BLOB::default();
        CryptProtectData(&blob(data), w!("Island vault"), Some(&blob(ENTROPY)), None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out).ok()?;
        Some(take(out))
    }
}
#[cfg(windows)]
fn unprotect(data: &[u8]) -> Option<Vec<u8>> {
    unsafe {
        let mut out = CRYPT_INTEGER_BLOB::default();
        CryptUnprotectData(&blob(data), None, Some(&blob(ENTROPY)), None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out).ok()?;
        Some(take(out))
    }
}

#[cfg(not(windows))]
fn fill_random(buf: &mut [u8]) -> bool {
    use std::io::Read;
    std::fs::File::open("/dev/urandom").and_then(|mut f| f.read_exact(buf)).is_ok()
}
#[cfg(not(windows))]
fn unix_vault_key() -> Option<[u8; 32]> {
    use std::os::unix::fs::PermissionsExt;
    #[cfg(target_os = "macos")]
    {
        if let Ok(out) = std::process::Command::new("security")
            .args(["find-generic-password", "-s", "com.peeky.app", "-a", "vault-key", "-w"])
            .output()
        {
            if out.status.success() {
                if let Some(bytes) = sys::unb64(&String::from_utf8_lossy(&out.stdout)) {
                    if bytes.len() == 32 {
                        let mut k = [0u8; 32];
                        k.copy_from_slice(&bytes);
                        return Some(k);
                    }
                }
            }
        }
    }
    let key_path = sys::data_dir().join("vault.key");
    if let Ok(raw) = std::fs::read(&key_path) {
        if raw.len() == 32 {
            let mut k = [0u8; 32];
            k.copy_from_slice(&raw);
            return Some(k);
        }
    }
    let mut k = [0u8; 32];
    if !fill_random(&mut k) {
        return None;
    }
    #[cfg(target_os = "macos")]
    {
        let b64k = sys::b64(&k);
        if std::process::Command::new("security")
            .args(["add-generic-password", "-U", "-s", "com.peeky.app", "-a", "vault-key", "-w", &b64k])
            .status()
            .map(|s| s.success())
            .unwrap_or(false)
        {
            return Some(k);
        }
    }
    if std::fs::write(&key_path, &k).is_ok() {
        let _ = std::fs::set_permissions(&key_path, std::fs::Permissions::from_mode(0o600));
        return Some(k);
    }
    None
}
#[cfg(not(windows))]
fn hmac_sha256(key: &[u8; 32], parts: &[&[u8]]) -> [u8; 32] {
    use sha2::{Digest, Sha256};
    let (mut ipad, mut opad) = ([0x36u8; 64], [0x5cu8; 64]);
    for i in 0..32 {
        ipad[i] ^= key[i];
        opad[i] ^= key[i];
    }
    let mut inner = Sha256::new();
    inner.update(ipad);
    for p in parts {
        inner.update(p);
    }
    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner.finalize());
    outer.finalize().into()
}
#[cfg(not(windows))]
fn xor_stream(key: &[u8; 32], nonce: &[u8; 16], data: &[u8]) -> Vec<u8> {
    use sha2::{Digest, Sha256};
    let mut out = Vec::with_capacity(data.len());
    for (idx, chunk) in data.chunks(32).enumerate() {
        let mut h = Sha256::new();
        h.update(key);
        h.update(nonce);
        h.update(ENTROPY);
        h.update((idx as u64).to_le_bytes());
        let mask = h.finalize();
        for (i, &b) in chunk.iter().enumerate() {
            out.push(b ^ mask[i]);
        }
    }
    out
}
#[cfg(not(windows))]
fn protect(data: &[u8]) -> Option<Vec<u8>> {
    use std::os::unix::fs::PermissionsExt;
    let key = unix_vault_key()?;
    let mut nonce = [0u8; 16];
    if !fill_random(&mut nonce) {
        return None;
    }
    let ct = xor_stream(&key, &nonce, data);
    let mac = hmac_sha256(&key, &[b"PKV2", &nonce, &ct]);
    let mut out = Vec::with_capacity(4 + 16 + ct.len() + 32);
    out.extend_from_slice(b"PKV2");
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ct);
    out.extend_from_slice(&mac);
    let _ = std::fs::set_permissions(vault_file(), std::fs::Permissions::from_mode(0o600));
    Some(out)
}
#[cfg(not(windows))]
fn unprotect(data: &[u8]) -> Option<Vec<u8>> {
    if data.len() < 4 + 16 + 32 || &data[..4] != b"PKV2" {
        return None;
    }
    let key = unix_vault_key()?;
    let mut nonce = [0u8; 16];
    nonce.copy_from_slice(&data[4..20]);
    let ct = &data[20..data.len() - 32];
    let want_mac = &data[data.len() - 32..];
    let got_mac = hmac_sha256(&key, &[b"PKV2", &nonce, ct]);
    let mut diff = 0u8;
    for i in 0..32 {
        diff |= got_mac[i] ^ want_mac[i];
    }
    if diff != 0 {
        return None;
    }
    Some(xor_stream(&key, &nonce, ct))
}
/// Reads the vault file. Only a file that is really not there counts as an empty vault: any other failure
/// (the file busy for a moment, a disk hiccup) is tried again, and if it keeps failing the vault is treated
/// as unreadable, so nothing is ever written over it.
fn load_vault() -> Vault {
    let mut tries = 0;
    let raw = loop {
        match std::fs::read(vault_file()) {
            Ok(raw) => break raw,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Vault { entries: Vec::new(), unreadable: false },
            Err(e) if tries < 6 => {
                tries += 1;
                if tries == 1 {
                    sys::log(&format!("the vault file could not be read ({e}); trying again"));
                }
                std::thread::sleep(Duration::from_millis(150));
            }
            Err(e) => {
                sys::log(&format!("the vault file could not be read ({e}); it is left untouched"));
                return Vault { entries: Vec::new(), unreadable: true };
            }
        }
    };
    match unprotect(&raw).and_then(|plain| serde_json::from_slice::<Vec<Entry>>(&plain).ok()) {
        Some(entries) => Vault { entries, unreadable: false },
        None => {
            sys::log("the vault file could not be opened with this Windows account; it is left untouched");
            Vault { entries: Vec::new(), unreadable: true }
        }
    }
}
fn with_vault<T>(f: impl FnOnce(&mut Vault) -> T) -> T {
    let mut g = VAULT.lock().unwrap();
    let v = g.get_or_insert_with(load_vault);
    f(v)
}
const BACKUPS_KEPT: usize = 50;
/// Before every change the current file is copied to vault-backups\vault-<time>.bin (still encrypted);
/// the newest 50 copies are kept.
fn backup_vault() {
    let src = vault_file();
    if !src.exists() {
        return;
    }
    let dir = sys::data_dir().join("vault-backups");
    if std::fs::create_dir_all(&dir).is_err() || std::fs::copy(&src, dir.join(format!("vault-{}.bin", sys::now_ms()))).is_err() {
        sys::log("could not keep a backup of the vault before changing it");
        return;
    }
    if let Ok(rd) = std::fs::read_dir(&dir) {
        let mut files: Vec<PathBuf> = rd
            .flatten()
            .map(|e| e.path())
            .filter(|p| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("vault-") && n.ends_with(".bin")))
            .collect();
        files.sort(); // the names carry the time, so this is oldest first
        if files.len() > BACKUPS_KEPT {
            for p in &files[..files.len() - BACKUPS_KEPT] {
                let _ = std::fs::remove_file(p);
            }
        }
    }
}
fn vault_changed(v: &mut Vault) -> bool {
    if v.unreadable {
        // keep the file we could not read under another name instead of destroying it
        let keep = sys::data_dir().join(format!("vault.unreadable.{}.bin", sys::now_ms()));
        if std::fs::rename(vault_file(), &keep).is_err() {
            return false;
        }
        v.unreadable = false;
    }
    backup_vault();
    let plain = serde_json::to_vec(&v.entries).unwrap_or_default();
    let ok = protect(&plain).is_some_and(|enc| write_atomic(&vault_file(), &enc));
    sys::emit("vault", vault_public(v));
    ok
}
/// What the page may see: everything except the passwords themselves.
fn vault_public(v: &Vault) -> Value {
    let mut list: Vec<&Entry> = v.entries.iter().collect();
    list.sort_by(|a, b| a.site.to_lowercase().cmp(&b.site.to_lowercase()));
    json!({
        "locked": v.unreadable,
        "items": list.iter().map(|e| json!({ "id": e.id, "site": e.site, "user": e.user, "len": e.pass.chars().count(), "at": e.at })).collect::<Vec<_>>(),
    })
}
pub fn vault_list() -> Value {
    with_vault(|v| vault_public(v))
}
/// Adds an entry (never replaces one, even with the same site and user). Returns its id, or 0 if it could not be written.
pub fn vault_save(site: &str, user: &str, pass: &str) -> u64 {
    let (site, user) = (site.trim(), user.trim());
    if pass.is_empty() || pass.len() > 1000 || site.len() > 300 || user.len() > 300 {
        return 0;
    }
    with_vault(|v| {
        let id = v.entries.iter().map(|e| e.id).max().unwrap_or(0) + 1;
        let site = if site.is_empty() { "Untitled" } else { site };
        v.entries.push(Entry { id, site: site.to_string(), user: user.to_string(), pass: pass.to_string(), at: sys::now_ms() });
        if vault_changed(v) { id } else { 0 }
    })
}
/// Updates an entry's site, username, and (when provided & non-empty) its password.
pub fn vault_edit(id: u64, site: &str, user: &str, pass: Option<&str>) -> bool {
    let (site, user) = (site.trim(), user.trim());
    if site.len() > 300 || user.len() > 300 {
        return false;
    }
    if let Some(p) = pass {
        if p.len() > 1000 {
            return false;
        }
    }
    with_vault(|v| {
        let Some(e) = v.entries.iter_mut().find(|e| e.id == id) else { return false };
        e.site = if site.is_empty() { "Untitled".to_string() } else { site.to_string() };
        e.user = user.to_string();
        if let Some(p) = pass {
            if !p.is_empty() {
                e.pass = p.to_string();
            }
        }
        vault_changed(v)
    })
}
pub fn vault_remove(id: u64) -> bool {
    with_vault(|v| {
        v.entries.retain(|e| e.id != id);
        vault_changed(v)
    })
}
pub fn vault_reveal(id: u64) -> Option<String> {
    with_vault(|v| v.entries.iter().find(|e| e.id == id).map(|e| e.pass.clone()))
}
/// Puts a secret on the clipboard for half a minute, hidden from clipboard histories.
pub fn copy_secret(text: &str) -> bool {
    if !clip::write_private(text) {
        return false;
    }
    let seq = clip::sequence();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(30));
        clip::clear_if_unchanged(seq);
    });
    true
}
pub fn vault_copy(id: u64, what: &str) -> bool {
    let Some((user, pass)) = with_vault(|v| v.entries.iter().find(|e| e.id == id).map(|e| (e.user.clone(), e.pass.clone()))) else { return false };
    if what == "user" { clip::write_text(&user) } else { copy_secret(&pass) }
}

/// A random password from the system's cryptographic generator, with every chosen kind of character present.
pub fn generate(len: usize, symbols: bool) -> String {
    const LOWER: &[u8] = b"abcdefghijkmnopqrstuvwxyz";
    const UPPER: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ";
    const DIGIT: &[u8] = b"23456789";
    const SYMBOL: &[u8] = b"!@#$%&*-_=+?";
    let len = len.clamp(8, 40);
    let mut sets: Vec<&[u8]> = vec![LOWER, UPPER, DIGIT];
    if symbols {
        sets.push(SYMBOL);
    }
    let all: Vec<u8> = sets.concat();
    let pick = |set: &[u8]| -> u8 {
        let limit = 256 - (256 % set.len());
        loop {
            let mut b = [0u8; 1];
            #[cfg(windows)]
            unsafe {
                let _ = BCryptGenRandom(None, &mut b, BCRYPT_USE_SYSTEM_PREFERRED_RNG);
            }
            #[cfg(not(windows))]
            {
                let _ = fill_random(&mut b);
            }
            if (b[0] as usize) < limit {
                return set[b[0] as usize % set.len()];
            }
        }
    };
    loop {
        let out: Vec<u8> = (0..len).map(|_| pick(&all)).collect();
        if sets.iter().all(|s| out.iter().any(|c| s.contains(c))) {
            return String::from_utf8(out).unwrap_or_default();
        }
    }
}
