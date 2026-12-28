// The Microsoft Store edition is this same program inside a Windows package. There the Store brings the updates,
// Windows keeps the "start with Windows" switch, some things need the person's word first, and the data lives in the
// package's own folder.
use std::path::{Path, PathBuf};
use std::sync::{Once, OnceLock};

use windows::core::HSTRING;
use windows::ApplicationModel::{Package, StartupTask, StartupTaskState};
use windows::Graphics::Capture::{GraphicsCaptureAccess, GraphicsCaptureAccessKind};
use windows::Security::Authorization::AppCapabilityAccess::{AppCapability, AppCapabilityAccessStatus};
use windows::Storage::ApplicationData;
use windows::UI::Notifications::Management::UserNotificationListener;

use crate::media::wait;
use crate::sys;

/// True only when the program runs from its own package. Started by some other packaged app, the installer edition
/// carries that app's identity and must not take it for its own.
pub fn on() -> bool {
    static ON: OnceLock<bool> = OnceLock::new();
    *ON.get_or_init(|| {
        let Ok(home) = Package::Current().and_then(|p| p.InstalledPath()) else { return false };
        let home = home.to_string().to_lowercase();
        let exe = std::env::current_exe().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
        !home.is_empty() && exe.starts_with(&home)
    })
}

// ---------------------------------------------------------------- its folder
/// The package's folder for what belongs to this computer. Windows does not carry it over to another one, which is
/// right: the password file can only be opened here.
pub fn folder() -> Option<&'static PathBuf> {
    static DIR: OnceLock<Option<PathBuf>> = OnceLock::new();
    DIR.get_or_init(|| {
        if !on() {
            return None;
        }
        Some(PathBuf::from(ApplicationData::Current().ok()?.LocalCacheFolder().ok()?.Path().ok()?.to_string()))
    })
    .as_ref()
}
pub fn data_dir() -> Option<PathBuf> {
    let dir = folder()?.join(sys::APP_NAME);
    static FIRST: Once = Once::new();
    FIRST.call_once(|| {
        if !dir.exists() {
            bring_over(&dir);
        }
    });
    Some(dir)
}
/// Someone who comes from the installer edition finds everything again. Copied once; the old files stay as they are.
fn bring_over(dir: &Path) {
    let _ = std::fs::create_dir_all(dir.join("clips"));
    let old = PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join(sys::APP_NAME);
    for name in ["settings.json", "notes.json", "vault.bin", "clips.json"] {
        let _ = std::fs::copy(old.join(name), dir.join(name));
    }
    for f in std::fs::read_dir(old.join("clips")).into_iter().flatten().flatten() {
        let _ = std::fs::copy(f.path(), dir.join("clips").join(f.file_name()));
    }
}

// ---------------------------------------------------------------- start with Windows
/// The same name stands in the package's manifest.
fn task() -> Option<StartupTask> {
    wait(StartupTask::GetAsync(&HSTRING::from("PeekyStartup")), 3000)
}
fn runs(s: StartupTaskState) -> bool {
    s == StartupTaskState::Enabled || s == StartupTaskState::EnabledByPolicy
}
pub fn autostart_on() -> bool {
    task().and_then(|t| t.State().ok()).is_some_and(runs)
}
pub fn set_autostart(on: bool) {
    let Some(t) = task() else { return };
    if !on {
        let _ = t.Disable();
    } else if !wait(t.RequestEnableAsync(), 5000).is_some_and(runs) {
        // switched off in the Task Manager: Windows lets only the person switch it on again, there
        sys::shell_open("ms-settings:startupapps", None);
    }
}

// ---------------------------------------------------------------- what the person has to allow
/// Windows shows its question only when it is asked from the window's own thread. Nobody waits for the answer: it is
/// looked up where it matters.
fn ask(once: &'static Once, question: fn()) {
    if on() {
        once.call_once(|| {
            if let Some(a) = sys::APP.get() {
                let _ = a.run_on_main_thread(question);
            }
        });
    }
}
/// What Windows would answer right now. Outside a package there is nothing to ask for.
fn status(capability: &str) -> AppCapabilityAccessStatus {
    if !on() {
        return AppCapabilityAccessStatus::Allowed;
    }
    AppCapability::Create(&HSTRING::from(capability)).and_then(|c| c.CheckAccess()).unwrap_or(AppCapabilityAccessStatus::DeniedBySystem)
}
/// "" = it may be used, "asking" = the person has not answered yet, "denied" = they said no.
pub fn microphone() -> &'static str {
    match status("microphone") {
        AppCapabilityAccessStatus::Allowed => "",
        AppCapabilityAccessStatus::UserPromptRequired => {
            ask_microphone();
            "asking"
        }
        _ => "denied",
    }
}
/// May the screen be recorded without the yellow frame around it?
pub fn borderless() -> bool {
    status("graphicsCaptureWithoutBorder") == AppCapabilityAccessStatus::Allowed
}
pub fn ask_notifications() {
    static ONCE: Once = Once::new();
    ask(&ONCE, || {
        let _ = UserNotificationListener::Current().and_then(|l| l.RequestAccessAsync());
    });
}
fn ask_microphone() {
    static ONCE: Once = Once::new();
    ask(&ONCE, || {
        let _ = AppCapability::Create(&HSTRING::from("microphone")).and_then(|c| c.RequestAccessAsync());
    });
}
pub fn ask_borderless() {
    static ONCE: Once = Once::new();
    ask(&ONCE, || {
        let _ = GraphicsCaptureAccess::RequestAccessAsync(GraphicsCaptureAccessKind::Borderless);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Means something only inside the package: lay it out (store\build.ps1 -Layout), register it, copy this test
    /// program next to Peeky.exe and start it there with Invoke-CommandInDesktopPackage, APPDATA pointing to a folder
    /// that holds made-up data of the installer edition in Peeky\.
    #[test]
    #[ignore]
    fn inside_its_package() {
        assert!(on(), "not running from a package");
        let old = PathBuf::from(std::env::var_os("APPDATA").unwrap()).join(sys::APP_NAME);
        let dir = data_dir().unwrap();
        eprintln!("data: {}", dir.display());
        assert!(dir.starts_with(folder().unwrap()) && dir.to_string_lossy().contains("\\Packages\\"));
        for name in ["settings.json", "notes.json", "vault.bin", "clips.json", "clips\\a.png"] {
            assert_eq!(std::fs::read(dir.join(name)).ok(), std::fs::read(old.join(name)).ok(), "{name} was not brought over");
        }
        eprintln!("startup task: {:?}", task().and_then(|t| t.State().ok()).map(|s| s.0));
        set_autostart(false);
        assert!(!autostart_on());
        let again = task().and_then(|t| wait(t.RequestEnableAsync(), 5000)).map(|s| s.0);
        eprintln!("switched off, then on again: {again:?}");
        assert!(autostart_on());
        set_autostart(false);
        // 1 = not in the manifest, 3 = Windows will ask, 4 = allowed
        eprintln!("microphone {}, borderless {}", status("microphone").0, status("graphicsCaptureWithoutBorder").0);
        assert!(status("microphone").0 != 1 && status("graphicsCaptureWithoutBorder").0 != 1);
        eprintln!("notifications {:?}", UserNotificationListener::Current().and_then(|l| l.GetAccessStatus()).map(|s| s.0));
    }
}
