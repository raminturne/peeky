// The screen recorder: the whole primary screen at 60 frames a second into an MP4 (H.264 + AAC), with the sound of
// the computer and the microphone each on or off, also while it runs. Windows hands over the screen's pictures and
// the graphics card encodes them, so the computer stays free for what is being recorded. The pill itself is left
// out of every capture meanwhile: its buttons and notifications are on the screen, never in the video.
use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering::SeqCst};
use std::sync::Mutex;
use std::thread::JoinHandle;
use std::time::Duration;

use serde_json::{json, Value};
use windows::core::{Interface, Result, GUID, HSTRING};
use windows::Graphics::Capture::*;
use windows::Graphics::DirectX::Direct3D11::IDirect3DDevice;
use windows::Graphics::DirectX::DirectXPixelFormat;
use windows::Graphics::SizeInt32;
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Direct3D::{D3D_DRIVER_TYPE_HARDWARE, D3D_DRIVER_TYPE_WARP};
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::{DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC};
use windows::Win32::Graphics::Dxgi::IDXGIDevice;
use windows::Win32::Graphics::Gdi::{MonitorFromPoint, MONITOR_DEFAULTTOPRIMARY};
use windows::Win32::Media::Audio::*;
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL, STGM_READ};
use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};
use windows::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED};
use windows::Win32::System::WinRT::Direct3D11::{CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess};
use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;
use windows::Win32::UI::Shell::{FOLDERID_Videos, SHGetKnownFolderPath, KNOWN_FOLDER_FLAG};
use windows::Win32::UI::WindowsAndMessaging::{SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE};

use crate::{pkg, settings, shelf, sys};

const FPS: i64 = 60;
const SEC: i64 = 10_000_000; // Media Foundation counts in 100 ns
const RATE: usize = 48_000;
/// Sound is written this far behind the clock, so that packets still on their way find their place.
const LAG: i64 = SEC / 6;
const MIN_FREE: u64 = 400 * 1024 * 1024;

static GO: AtomicBool = AtomicBool::new(false);
static STOP: AtomicBool = AtomicBool::new(false);
static PAUSE: AtomicBool = AtomicBool::new(false);
static SYS_ON: AtomicBool = AtomicBool::new(false);
static MIC_ON: AtomicBool = AtomicBool::new(false);
static ON: AtomicBool = AtomicBool::new(false);
static CHOSEN: AtomicU32 = AtomicU32::new(0); // goes up when the person chooses another device
static LISTENER: AtomicU32 = AtomicU32::new(0); // which listener is the current one
static WORKER: Mutex<Option<JoinHandle<()>>> = Mutex::new(None);
static LAST: Mutex<Option<PathBuf>> = Mutex::new(None); // the newest video

pub fn active() -> bool {
    ON.load(SeqCst)
}
/// Gets everything ready (it takes the better part of a second) and waits for `go`: called when the countdown
/// begins, so that the recording begins exactly when it ends.
pub fn start(sound: bool, mic: bool) -> bool {
    if STOP.load(SeqCst) {
        finish(); // the one before, just called off, is still putting its things away
    }
    if ON.swap(true, SeqCst) {
        return false;
    }
    GO.store(false, SeqCst);
    STOP.store(false, SeqCst);
    PAUSE.store(false, SeqCst);
    set_sound(sound, mic);
    let h = std::thread::spawn(|| {
        sys::com_init();
        // a test films this very window, so there it is only hidden on request
        let own = (sys::debug_dir().is_none() || std::env::var_os("ISLAND_REC_HIDE").is_some()).then(sys::hwnd);
        unsafe {
            if let Some(h) = own {
                let _ = SetWindowDisplayAffinity(h, WDA_EXCLUDEFROMCAPTURE);
            }
            SetThreadExecutionState(ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED); // the screen does not go dark meanwhile
        }
        let path = new_path();
        let done = unsafe { run(&path) };
        unsafe {
            SetThreadExecutionState(ES_CONTINUOUS);
            if let Some(h) = own {
                let _ = SetWindowDisplayAffinity(h, WDA_NONE);
            }
        }
        ON.store(false, SeqCst);
        match done {
            Ok(None) => {
                let _ = std::fs::remove_file(&path);
                sys::emit("rec", json!({ "state": "off" }));
            }
            Ok(Some((ms, why))) => {
                *LAST.lock().unwrap() = Some(path.clone());
                let kept = settings::flag("recKeep") && settings::flag("shelf"); // otherwise it is only in its folder
                let list = if kept { shelf::add(vec![path.to_string_lossy().to_string()]) } else { shelf::list() };
                let size = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
                sys::emit("rec", json!({ "state": "done", "ms": ms, "size": size, "path": path.to_string_lossy(), "why": why, "kept": kept, "shelf": list }));
            }
            Err(e) => {
                sys::log(&format!("recording failed: {e}"));
                let _ = std::fs::remove_file(&path); // never finished, so nothing can play it
                sys::emit("rec", json!({ "state": "failed", "why": e.message() }));
            }
        }
    });
    *WORKER.lock().unwrap() = Some(h);
    true
}
pub fn set_sound(sound: bool, mic: bool) {
    SYS_ON.store(sound, SeqCst);
    MIC_ON.store(mic, SeqCst);
}
/// Another microphone or output was chosen: whoever is listening goes over to it at once.
pub fn device_chosen() {
    CHOSEN.fetch_add(1, SeqCst);
}
/// While the recorder's card is open and nothing is recorded yet, the page learns how loud the chosen devices are:
/// a microphone that hears nothing shows before the recording, not after it. Nothing of the sound is kept.
pub fn listen(on: bool) {
    let me = LISTENER.fetch_add(1, SeqCst) + 1;
    if !on {
        return;
    }
    std::thread::spawn(move || {
        sys::com_init();
        let mut ears = Ears::default();
        while LISTENER.load(SeqCst) == me {
            unsafe { ears.tend(now(), |_| None) };
            ears.tell(now());
            std::thread::sleep(Duration::from_millis(20));
        }
    });
}
/// Every output and every microphone that is there now, by the name Windows shows for it; the one Windows itself uses comes first.
pub fn devices() -> Value {
    sys::com_init();
    let list = |flow: EDataFlow| -> Result<Vec<Value>> {
        unsafe {
            let e: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let usual = e.GetDefaultAudioEndpoint(flow, eMultimedia).and_then(|d| d.GetId()).map(|p| sys::pwstr_take(p)).unwrap_or_default();
            let all = e.EnumAudioEndpoints(flow, DEVICE_STATE_ACTIVE)?;
            let mut out = Vec::new();
            for i in 0..all.GetCount()? {
                let d = all.Item(i)?;
                let id = sys::pwstr_take(d.GetId()?);
                let name = d.OpenPropertyStore(STGM_READ).and_then(|s| s.GetValue(&PKEY_Device_FriendlyName)).and_then(|v| PropVariantToStringAlloc(&v)).map(|p| sys::pwstr_take(p));
                out.push(json!({ "usual": id == usual, "id": id, "name": name.unwrap_or_default() }));
            }
            out.sort_by_key(|d| d["usual"] != Value::Bool(true));
            Ok(out)
        }
    };
    json!({ "sound": list(eRender).unwrap_or_default(), "mic": list(eCapture).unwrap_or_default() })
}
pub fn go() {
    GO.store(true, SeqCst);
}
pub fn pause(on: bool) {
    PAUSE.store(on, SeqCst);
}
pub fn stop() {
    STOP.store(true, SeqCst);
}
/// Before the app closes: the file is finished first, or it could not be played.
pub fn finish() {
    if active() {
        stop();
        if let Some(h) = WORKER.lock().unwrap().take() {
            let _ = h.join();
        }
    }
}

/// Where the videos go: the folder chosen in Settings while it is there, otherwise one of our own among the person's videos.
pub fn folder() -> PathBuf {
    if let Some(p) = settings::get("recDir").as_str().filter(|s| !s.is_empty()).map(PathBuf::from).filter(|p| p.is_dir()) {
        return p;
    }
    if let Some(d) = sys::debug_dir() {
        return d.join("videos");
    }
    let videos = unsafe { SHGetKnownFolderPath(&FOLDERID_Videos, KNOWN_FOLDER_FLAG(0), None) }.map(|p| PathBuf::from(unsafe { sys::pwstr_take(p) }));
    videos.unwrap_or_else(|_| std::env::var_os("USERPROFILE").map(PathBuf::from).unwrap_or_default().join("Videos")).join(sys::APP_NAME)
}
/// "pick": another folder for the videos. "last": the newest video, shown in its folder. Otherwise the folder itself.
pub fn place(what: &str) {
    if what == "pick" {
        if let Some(p) = sys::pick_folder("Where should recordings be saved?") {
            settings::put("recDir", p.into());
            settings::broadcast();
        }
        return;
    }
    match LAST.lock().unwrap().clone().filter(|p| what == "last" && p.exists()) {
        Some(p) => sys::reveal_in_folder(&p.to_string_lossy()),
        None => {
            let dir = folder();
            let _ = std::fs::create_dir_all(&dir);
            sys::shell_open(&dir.to_string_lossy(), None);
        }
    }
}
fn new_path() -> PathBuf {
    let dir = folder();
    let _ = std::fs::create_dir_all(&dir);
    let t = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() };
    let stem = format!("Screen {:04}-{:02}-{:02} {:02}.{:02}.{:02}", t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond);
    let mut p = dir.join(format!("{stem}.mp4"));
    let mut i = 2;
    while p.exists() {
        p = dir.join(format!("{stem} ({i}).mp4"));
        i += 1;
    }
    p
}
fn free_space(p: &Path) -> u64 {
    let mut n = 0u64;
    let dir = HSTRING::from(p.parent().unwrap_or(p).as_os_str());
    match unsafe { windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW(&dir, Some(&mut n), None, None) } {
        Ok(()) => n,
        Err(_) => u64::MAX,
    }
}
fn now() -> i64 {
    let (mut c, mut f) = (0i64, 1i64);
    unsafe {
        let _ = QueryPerformanceCounter(&mut c);
        let _ = QueryPerformanceFrequency(&mut f);
    }
    (c as i128 * SEC as i128 / f as i128) as i64
}

// ---------------------------------------------------------------- the picture
struct Screen {
    dev: ID3D11Device,
    ctx: ID3D11DeviceContext,
    rt: IDirect3DDevice,
    pool: Direct3D11CaptureFramePool,
    session: GraphicsCaptureSession,
    from: SizeInt32,
    last: ID3D11Texture2D, // the newest picture: it is written again for as long as nothing changes on the screen
    w: u32,
    h: u32,
    seen: bool,
}
unsafe fn device() -> Result<(ID3D11Device, ID3D11DeviceContext)> {
    let mut err = windows::core::Error::from(E_FAIL);
    for (kind, flags) in [(D3D_DRIVER_TYPE_HARDWARE, D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT), (D3D_DRIVER_TYPE_HARDWARE, D3D11_CREATE_DEVICE_BGRA_SUPPORT), (D3D_DRIVER_TYPE_WARP, D3D11_CREATE_DEVICE_BGRA_SUPPORT)] {
        let (mut d, mut c) = (None, None);
        match D3D11CreateDevice(None, kind, HMODULE::default(), flags, None, D3D11_SDK_VERSION, Some(&mut d), None, Some(&mut c)) {
            Ok(()) => {
                if let (Some(d), Some(c)) = (d, c) {
                    let _ = c.cast::<ID3D11Multithread>()?.SetMultithreadProtected(true); // the encoder uses it from its own threads
                    return Ok((d, c));
                }
            }
            Err(e) => err = e,
        }
    }
    Err(err)
}
unsafe fn target() -> Result<GraphicsCaptureItem> {
    let make: IGraphicsCaptureItemInterop = windows::core::factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()?;
    if sys::debug_dir().is_some() {
        return make.CreateForWindow(sys::hwnd()); // tests look at the app's own window, never at the person's screen
    }
    make.CreateForMonitor(MonitorFromPoint(POINT { x: 0, y: 0 }, MONITOR_DEFAULTTOPRIMARY))
}
impl Screen {
    unsafe fn open() -> Result<Self> {
        let (dev, ctx) = device()?;
        let rt: IDirect3DDevice = CreateDirect3D11DeviceFromDXGIDevice(&dev.cast::<IDXGIDevice>()?)?.cast()?;
        // without this Windows 11 draws a yellow frame around the screen (Windows 10 always does)
        if pkg::borderless() {
            let _ = crate::media::wait(GraphicsCaptureAccess::RequestAccessAsync(GraphicsCaptureAccessKind::Borderless), 1500);
        }
        let item = target()?;
        let from = item.Size()?;
        let (w, h) = ((from.Width.max(64) & !1) as u32, (from.Height.max(64) & !1) as u32);
        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(&rt, DirectXPixelFormat::B8G8R8A8UIntNormalized, 3, from)?;
        let session = pool.CreateCaptureSession(&item)?;
        let _ = session.SetIsCursorCaptureEnabled(true);
        let _ = session.SetIsBorderRequired(false);
        let _ = session.SetMinUpdateInterval(windows::Foundation::TimeSpan { Duration: SEC / 125 });
        let desc = D3D11_TEXTURE2D_DESC {
            Width: w,
            Height: h,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: D3D11_USAGE_DEFAULT,
            BindFlags: (D3D11_BIND_RENDER_TARGET.0 | D3D11_BIND_SHADER_RESOURCE.0) as u32,
            ..Default::default()
        };
        let mut last = None;
        dev.CreateTexture2D(&desc, None, Some(&mut last))?;
        let last = last.ok_or_else(|| windows::core::Error::from(E_FAIL))?;
        session.StartCapture()?;
        Ok(Self { dev, ctx, rt, pool, session, from, last, w, h, seen: false })
    }
    unsafe fn look(&mut self) {
        let mut newest = None;
        while let Ok(f) = self.pool.TryGetNextFrame() {
            newest = Some(f);
        }
        let Some(f) = newest else { return };
        let size = f.ContentSize().unwrap_or(self.from);
        let _ = (|| -> Result<()> {
            let tex: ID3D11Texture2D = f.Surface()?.cast::<IDirect3DDxgiInterfaceAccess>()?.GetInterface()?;
            let part = D3D11_BOX { left: 0, top: 0, front: 0, right: (self.from.Width as u32).min(self.w), bottom: (self.from.Height as u32).min(self.h), back: 1 };
            self.ctx.CopySubresourceRegion(&self.last, 0, 0, 0, 0, &tex, 0, Some(&part));
            self.seen = true;
            Ok(())
        })();
        if size != self.from && size.Width > 0 && size.Height > 0 {
            // the resolution changed: the video keeps its size, the new picture is placed in its corner
            self.clear();
            self.from = size;
            let _ = f.Close();
            let _ = self.pool.Recreate(&self.rt, DirectXPixelFormat::B8G8R8A8UIntNormalized, 3, size);
        }
    }
    unsafe fn clear(&self) {
        let mut v = None;
        if self.dev.CreateRenderTargetView(&self.last, None, Some(&mut v)).is_ok() {
            if let Some(v) = v {
                self.ctx.ClearRenderTargetView(&v, &[0.0, 0.0, 0.0, 1.0]);
            }
        }
    }
}
impl Drop for Screen {
    fn drop(&mut self) {
        let _ = self.session.Close();
        let _ = self.pool.Close();
    }
}

// ---------------------------------------------------------------- the file
struct Movie {
    out: IMFSinkWriter,
    frames: IMFVideoSampleAllocatorEx,
    video: u32,
    audio: u32,
    size: u32,
}
fn pair(a: u32, b: u32) -> u64 {
    (a as u64) << 32 | b as u64
}
impl Movie {
    unsafe fn create(path: &Path, s: &Screen, by_card: bool) -> Result<Self> {
        let (mut token, mut mgr) = (0u32, None);
        MFCreateDXGIDeviceManager(&mut token, &mut mgr)?;
        let mgr: IMFDXGIDeviceManager = mgr.ok_or_else(|| windows::core::Error::from(E_FAIL))?;
        mgr.ResetDevice(&s.dev, token)?;
        let mut a = None;
        MFCreateAttributes(&mut a, 4)?;
        let a = a.ok_or_else(|| windows::core::Error::from(E_FAIL))?;
        a.SetUnknown(&MF_SINK_WRITER_D3D_MANAGER, &mgr)?;
        a.SetUINT32(&MF_READWRITE_ENABLE_HARDWARE_TRANSFORMS, by_card as u32)?;
        a.SetUINT32(&MF_SINK_WRITER_DISABLE_THROTTLING, 1)?; // the loop paces itself
        let out = MFCreateSinkWriterFromURL(&HSTRING::from(path.as_os_str()), None, &a)?;

        let picture = |sub: &GUID| -> Result<IMFMediaType> {
            let t = MFCreateMediaType()?;
            t.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
            t.SetGUID(&MF_MT_SUBTYPE, sub)?;
            t.SetUINT64(&MF_MT_FRAME_SIZE, pair(s.w, s.h))?;
            t.SetUINT64(&MF_MT_FRAME_RATE, pair(FPS as u32, 1))?;
            t.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, pair(1, 1))?;
            t.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32)?;
            Ok(t)
        };
        let h264 = picture(&MFVideoFormat_H264)?;
        // about 9 Mbit/s for a 1080p screen: moving things stay sharp, a minute is some 65 MB
        h264.SetUINT32(&MF_MT_AVG_BITRATE, ((s.w as u64 * s.h as u64 * FPS as u64) as f64 * 0.072).clamp(2.5e6, 45e6) as u32)?;
        h264.SetUINT32(&MF_MT_MPEG2_PROFILE, eAVEncH264VProfile_High.0 as u32)?;
        h264.SetUINT32(&MF_MT_YUV_MATRIX, MFVideoTransferMatrix_BT709.0 as u32)?;
        h264.SetUINT32(&MF_MT_VIDEO_PRIMARIES, MFVideoPrimaries_BT709.0 as u32)?;
        h264.SetUINT32(&MF_MT_TRANSFER_FUNCTION, MFVideoTransFunc_709.0 as u32)?;
        h264.SetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_16_235.0 as u32)?;
        let video = out.AddStream(&h264)?;
        let rgb = picture(&MFVideoFormat_ARGB32)?;
        rgb.SetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_0_255.0 as u32)?;
        out.SetInputMediaType(video, &rgb, None)?;

        let sound = |sub: &GUID, bytes_a_second: u32| -> Result<IMFMediaType> {
            let t = MFCreateMediaType()?;
            t.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Audio)?;
            t.SetGUID(&MF_MT_SUBTYPE, sub)?;
            t.SetUINT32(&MF_MT_AUDIO_SAMPLES_PER_SECOND, RATE as u32)?;
            t.SetUINT32(&MF_MT_AUDIO_NUM_CHANNELS, 2)?;
            t.SetUINT32(&MF_MT_AUDIO_BITS_PER_SAMPLE, 16)?;
            t.SetUINT32(&MF_MT_AUDIO_AVG_BYTES_PER_SECOND, bytes_a_second)?;
            Ok(t)
        };
        let audio = out.AddStream(&sound(&MFAudioFormat_AAC, 20_000)?)?;
        let pcm = sound(&MFAudioFormat_PCM, RATE as u32 * 4)?;
        pcm.SetUINT32(&MF_MT_AUDIO_BLOCK_ALIGNMENT, 4)?;
        out.SetInputMediaType(audio, &pcm, None)?;
        out.BeginWriting()?;

        let mut raw = std::ptr::null_mut();
        MFCreateVideoSampleAllocatorEx(&IMFVideoSampleAllocatorEx::IID, &mut raw)?;
        let frames = IMFVideoSampleAllocatorEx::from_raw(raw);
        frames.SetDirectXManager(&mgr)?;
        let mut a = None;
        MFCreateAttributes(&mut a, 2)?;
        let a = a.ok_or_else(|| windows::core::Error::from(E_FAIL))?;
        a.SetUINT32(&MF_SA_D3D11_BINDFLAGS, (D3D11_BIND_RENDER_TARGET.0 | D3D11_BIND_SHADER_RESOURCE.0) as u32)?;
        frames.InitializeSampleAllocatorEx(4, 14, &a, &rgb)?;
        Ok(Self { out, frames, video, audio, size: s.w * s.h * 4 })
    }
    /// False when every picture buffer is still in the encoder: this one is left out, the one before lasts longer.
    unsafe fn picture(&self, s: &Screen, at: i64) -> Result<bool> {
        let Ok(sample) = self.frames.AllocateSample() else { return Ok(false) };
        let buf = sample.GetBufferByIndex(0)?;
        let mut raw = std::ptr::null_mut();
        buf.cast::<IMFDXGIBuffer>()?.GetResource(&ID3D11Texture2D::IID, &mut raw)?;
        let tex = ID3D11Texture2D::from_raw(raw);
        s.ctx.CopyResource(&tex, &s.last);
        buf.SetCurrentLength(self.size)?;
        sample.SetSampleTime(at)?;
        sample.SetSampleDuration(SEC / FPS)?;
        self.out.WriteSample(self.video, &sample)?;
        Ok(true)
    }
    unsafe fn sound(&self, pcm: &[i16], from: u64) -> Result<()> {
        let bytes = pcm.len() as u32 * 2;
        let buf = MFCreateMemoryBuffer(bytes)?;
        let mut p = std::ptr::null_mut();
        buf.Lock(&mut p, None, None)?;
        std::ptr::copy_nonoverlapping(pcm.as_ptr() as *const u8, p, bytes as usize);
        buf.Unlock()?;
        buf.SetCurrentLength(bytes)?;
        let sample = MFCreateSample()?;
        sample.AddBuffer(&buf)?;
        sample.SetSampleTime((from as i128 * SEC as i128 / RATE as i128) as i64)?;
        sample.SetSampleDuration((pcm.len() / 2) as i64 * SEC / RATE as i64)?;
        self.out.WriteSample(self.audio, &sample)
    }
}

// ---------------------------------------------------------------- the sound
/// What one source has delivered, placed on the video's own time line (in samples since its start).
#[derive(Default)]
struct Track {
    base: u64,
    data: VecDeque<[f32; 2]>,
}
impl Track {
    fn put(&mut self, at: i64, frames: &[[f32; 2]]) {
        let end = self.base + self.data.len() as u64;
        // packets follow each other: only a real gap (or an overlap) moves them, not the clock's trembling
        let mut at = if !self.data.is_empty() && (at - end as i64).abs() < RATE as i64 / 40 { end as i64 } else { at };
        let mut frames = frames;
        if at < end as i64 {
            let late = ((end as i64 - at) as usize).min(frames.len());
            frames = &frames[late..];
            at += late as i64;
        }
        if frames.is_empty() {
            return;
        }
        if at as u64 > end {
            let gap = (at as u64 - end).min(RATE as u64 * 5);
            if self.data.is_empty() {
                self.base = at as u64;
            } else {
                self.data.extend(std::iter::repeat_n([0.0; 2], gap as usize));
            }
        }
        self.data.extend(frames);
    }
    /// Adds this source's part of [from, from + out.len()) and forgets it.
    fn mix(&mut self, from: u64, out: &mut [[f32; 2]]) {
        let end = from + out.len() as u64;
        while self.base < end {
            let Some(f) = self.data.pop_front() else {
                self.base = end;
                break;
            };
            if self.base >= from {
                let o = &mut out[(self.base - from) as usize];
                o[0] += f[0];
                o[1] += f[1];
            }
            self.base += 1;
        }
    }
}
struct Ear {
    client: IAudioClient,
    cap: IAudioCaptureClient,
    id: String,
    of_system: bool,
}
/// The device to listen to: the chosen one while it is there, otherwise Windows' default. (Windows keeps a second
/// default for calls. That one is not meant here: it is often another device, such as a capture card that hears nothing.)
unsafe fn endpoint(of_system: bool) -> Result<(IMMDevice, String)> {
    let e: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
    let wanted = settings::get(if of_system { "recSoundDev" } else { "recMicDev" });
    let there = |d: &IMMDevice| d.GetState().is_ok_and(|s| s == DEVICE_STATE_ACTIVE);
    let d = match wanted["id"].as_str().and_then(|id| e.GetDevice(&HSTRING::from(id)).ok()).filter(there) {
        Some(d) => d,
        None => e.GetDefaultAudioEndpoint(if of_system { eRender } else { eCapture }, eMultimedia)?,
    };
    let id = sys::pwstr_take(d.GetId()?);
    Ok((d, id))
}
impl Ear {
    unsafe fn open(of_system: bool) -> Result<Self> {
        let (d, id) = endpoint(of_system)?;
        let client: IAudioClient = d.Activate(CLSCTX_ALL, None)?;
        // one format for everything; Windows converts from whatever the device speaks
        let f = WAVEFORMATEX { wFormatTag: 3, nChannels: 2, nSamplesPerSec: RATE as u32, nAvgBytesPerSec: RATE as u32 * 8, nBlockAlign: 8, wBitsPerSample: 32, cbSize: 0 };
        let mut flags = AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;
        if of_system {
            flags |= AUDCLNT_STREAMFLAGS_LOOPBACK;
        }
        client.Initialize(AUDCLNT_SHAREMODE_SHARED, flags, SEC, 0, &f, None)?;
        let cap = client.GetService()?;
        client.Start()?;
        Ok(Self { client, cap, id, of_system })
    }
    /// Moves what has been heard since the last time into its track. Returns how loud the loudest of it was.
    unsafe fn drain(&self, to: &mut Track, place: impl Fn(i64) -> Option<i64>) -> Result<f32> {
        let mut loud = 0f32;
        while self.cap.GetNextPacketSize()? > 0 {
            let (mut p, mut n, mut flags, mut qpc) = (std::ptr::null_mut::<u8>(), 0u32, 0u32, 0u64);
            self.cap.GetBuffer(&mut p, &mut n, &mut flags, None, Some(&mut qpc))?;
            if n > 0 {
                let silent = flags & 2 != 0 || p.is_null();
                let got: Vec<[f32; 2]> = if silent { vec![[0.0; 2]; n as usize] } else { std::slice::from_raw_parts(p as *const [f32; 2], n as usize).to_vec() };
                loud = got.iter().flatten().fold(loud, |m, v| m.max(v.abs()));
                if let Some(at) = place(qpc as i64) {
                    let at = (at as i128 * RATE as i128 / SEC as i128) as i64;
                    let skip = (-at).clamp(0, got.len() as i64) as usize; // heard before the video began
                    to.put(at + skip as i64, &got[skip..]);
                }
            }
            self.cap.ReleaseBuffer(n)?;
        }
        Ok(loud)
    }
    /// Headphones plugged in, another microphone chosen: the recording follows.
    unsafe fn moved(&self) -> bool {
        endpoint(self.of_system).map(|e| e.1 != self.id).unwrap_or(true)
    }
}
impl Drop for Ear {
    fn drop(&mut self) {
        unsafe {
            let _ = self.client.Stop();
        }
    }
}
/// The computer's sound [0] and the microphone [1]. Each is open only while it is wanted, and follows when another
/// device is chosen or plugged in.
#[derive(Default)]
struct Ears {
    open: [Option<Ear>; 2],
    track: [Track; 2],
    retry: [i64; 2],
    fault: [&'static str; 2], // why one that is wanted could not be opened
    loud: [f32; 2],           // the loudest since the page was last told
    chosen: u32,
    checked: i64,
    told: i64,
}
impl Ears {
    fn wanted() -> [bool; 2] {
        [SYS_ON.load(SeqCst), MIC_ON.load(SeqCst)]
    }
    unsafe fn tend(&mut self, t: i64, place: impl Fn(i64) -> Option<i64>) {
        let chosen = CHOSEN.load(SeqCst);
        let at_once = chosen != self.chosen;
        let look = at_once || t - self.checked > 2 * SEC;
        for (i, on) in Self::wanted().into_iter().enumerate() {
            if !on {
                (self.open[i], self.retry[i], self.fault[i]) = (None, 0, "");
                continue;
            }
            if self.open[i].is_none() && (at_once || t >= self.retry[i]) {
                let may = if i == 1 { pkg::microphone() } else { "" };
                if !may.is_empty() {
                    self.fault[i] = may; // the Store edition may not even try before the person has said yes
                } else {
                    match Ear::open(i == 0) {
                        Ok(e) => (self.open[i], self.fault[i]) = (Some(e), ""),
                        Err(e) => {
                            if self.fault[i].is_empty() {
                                sys::log(&format!("recorder: no {} ({e})", if i == 0 { "system sound" } else { "microphone" }));
                            }
                            self.fault[i] = if e.code() == E_ACCESSDENIED { "denied" } else { "none" };
                        }
                    }
                }
                self.retry[i] = t + 2 * SEC;
            }
            let Some(ear) = &self.open[i] else { continue };
            match ear.drain(&mut self.track[i], &place) {
                Ok(loud) if !(look && ear.moved()) => self.loud[i] = self.loud[i].max(loud),
                _ => {
                    self.open[i] = None;
                    self.retry[i] = if at_once { 0 } else { t + SEC / 2 };
                }
            }
        }
        if look {
            (self.checked, self.chosen) = (t, chosen);
        }
    }
    /// A dozen times a second: how loud each one is, in dB. Null = not wanted, a word = why it could not be opened.
    fn tell(&mut self, t: i64) {
        if t - self.told < SEC / 12 {
            return;
        }
        self.told = t;
        let on = Self::wanted();
        let level = |i: usize| match self.fault[i] {
            _ if !on[i] => Value::Null,
            "" => json!((20.0 * self.loud[i].max(1e-8).log10()).round()),
            why => why.into(),
        };
        let v = json!({ "sound": level(0), "mic": level(1) });
        sys::emit("rec-level", v);
        self.loud = [0.0; 2];
    }
}

// ---------------------------------------------------------------- the loop
/// Returns the length in ms, and why it ended by itself ("" = it was stopped). None = called off before it began.
unsafe fn run(path: &Path) -> Result<Option<(i64, &'static str)>> {
    MFStartup(MF_VERSION, MFSTARTUP_FULL)?;
    let mut screen = Screen::open()?;
    for _ in 0..100 {
        screen.look();
        if screen.seen {
            break;
        }
        std::thread::sleep(Duration::from_millis(10));
    }
    let movie = Movie::create(path, &screen, true).or_else(|e| {
        sys::log(&format!("recorder: the graphics card's encoder is not available ({e}), using the processor"));
        let _ = std::fs::remove_file(path);
        Movie::create(path, &screen, false)
    })?;

    let mut ears = Ears::default();
    while !GO.load(SeqCst) {
        if STOP.load(SeqCst) {
            return Ok(None);
        }
        ears.tend(now(), |_| None); // open before it begins, so that the first word is in the video
        std::thread::sleep(Duration::from_millis(4));
    }
    screen.look();

    let origin = now();
    let mut held = 0i64; // time spent paused
    let mut paused_at: Option<i64> = None;
    let (mut next, mut lost, mut written) = (0i64, 0u32, 0u64);
    let (mut told, mut checked) = (0i64, 0i64);
    let mut why = "";
    let mut prev = origin;
    let say = |state: &str, at: i64| sys::emit("rec", json!({ "state": state, "ms": at / 10_000 }));
    say("on", 0);
    loop {
        let t = now();
        if t - prev > 3 * SEC && paused_at.is_none() {
            held += t - prev; // the computer slept: that is not part of the video
        }
        prev = t;
        let stop = STOP.load(SeqCst) || !why.is_empty();
        let want_pause = PAUSE.load(SeqCst);
        if paused_at.is_none() && want_pause {
            paused_at = Some(t);
            say("paused", t - origin - held);
        } else if let Some(p) = paused_at.filter(|_| !want_pause) {
            held += t - p;
            paused_at = None;
            say("on", t - origin - held);
        }
        let at = paused_at.unwrap_or(t) - origin - held;

        ears.tend(t, |heard| paused_at.is_none().then_some(heard - origin - held));
        ears.tell(t);
        let until = ((at - if stop { 0 } else { LAG }).max(0) as i128 * RATE as i128 / SEC as i128) as u64;
        while until >= written + RATE as u64 / 50 {
            let mut part = [[0f32; 2]; RATE / 50];
            for tr in &mut ears.track {
                tr.mix(written, &mut part);
            }
            let pcm: Vec<i16> = part.iter().flatten().map(|v| (v.clamp(-1.0, 1.0) * 32767.0) as i16).collect();
            movie.sound(&pcm, written)?;
            written += part.len() as u64;
        }

        // picture: sixty a second whether or not something moved
        screen.look();
        if paused_at.is_none() && !stop {
            if at - next * SEC / FPS > SEC / 4 {
                next = at * FPS / SEC; // the computer was busy: go on from now instead of catching up
            }
            while next * SEC / FPS <= at {
                if !movie.picture(&screen, next * SEC / FPS)? {
                    lost += 1;
                }
                next += 1;
            }
        }
        if stop {
            say("saving", at);
            drop(ears);
            movie.out.Finalize()?;
            if lost > 0 {
                sys::log(&format!("recorder: {lost} of {next} pictures were left out"));
            }
            return Ok(Some((at / 10_000, why)));
        }
        if t - told >= SEC / 2 {
            told = t;
            say(if paused_at.is_some() { "paused" } else { "on" }, at);
        }
        if t - checked > 2 * SEC {
            checked = t;
            if free_space(path) < MIN_FREE {
                why = "the disk is nearly full";
            }
        }
        let wait = if paused_at.is_some() { SEC / 60 } else { (origin + held + next * SEC / FPS - now()).clamp(0, SEC / FPS) };
        std::thread::sleep(Duration::from_nanos(wait as u64 * 100));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Not part of the usual run (cargo test -- --ignored): the real screen's size at full speed. Its pictures are
    /// wiped before anything is written: the file is a moving bar on black, never what is on the screen.
    #[test]
    #[ignore]
    fn full_screen_speed() {
        sys::com_init();
        unsafe {
            MFStartup(MF_VERSION, MFSTARTUP_FULL).unwrap();
            let mut s = Screen::open().unwrap();
            for _ in 0..200 {
                s.look();
                if s.seen {
                    break;
                }
                std::thread::sleep(Duration::from_millis(5));
            }
            assert!(s.seen, "no picture arrived");
            let p = std::env::temp_dir().join("peeky-speed.mp4");
            let m = Movie::create(&p, &s, true).unwrap();
            let mut view = None;
            s.dev.CreateRenderTargetView(&s.last, None, Some(&mut view)).unwrap();
            let (view, ctx) = (view.unwrap(), s.ctx.cast::<ID3D11DeviceContext1>().unwrap());
            let (t0, mut lost, mut worst) = (now(), 0, 0);
            for n in 0..300i64 {
                s.look();
                s.clear();
                let x = (n * 11 % s.w as i64) as i32;
                ctx.ClearView(&view, &[1.0, 0.8, 0.0, 1.0], Some(&[RECT { left: x, top: 100, right: x + 200, bottom: 700 }]));
                let a = now();
                lost += !m.picture(&s, n * SEC / FPS).unwrap() as i32;
                worst = worst.max(now() - a);
                m.sound(&[0i16; 1600], n as u64 * 800).unwrap(); // the file wants both streams to move along together
                assert!(now() - t0 < 12 * SEC, "far too slow at picture {n}");
                let left = t0 + (n + 1) * SEC / FPS - now();
                std::thread::sleep(Duration::from_nanos(left.max(0) as u64 * 100));
            }
            let took = (now() - t0) as f64 / SEC as f64;
            m.out.Finalize().unwrap();
            eprintln!("{}x{}: 300 pictures in {took:.2} s, {lost} left out, slowest {:.1} ms, {} KB", s.w, s.h, worst as f64 / 10_000.0, std::fs::metadata(&p).unwrap().len() / 1024);
            assert!(lost == 0 && took < 5.2);
        }
    }
    #[test]
    fn sound_lands_where_it_was_heard() {
        let mut t = Track::default();
        t.put(1000, &[[1.0; 2]; 480]); // first heard a little after the start
        t.put(1485, &[[1.0; 2]; 480]); // five samples of trembling: still one piece
        t.put(1960 + 9600, &[[0.5; 2]; 480]); // silence in between, then sound again
        let mut out = vec![[0f32; 2]; 13_000];
        t.mix(0, &mut out);
        assert_eq!((out[999][0], out[1000][0], out[1480][0], out[1959][0], out[1960][0]), (0.0, 1.0, 1.0, 1.0, 0.0));
        assert_eq!((out[11_559][0], out[11_560][0], out[12_039][0], out[12_040][0]), (0.0, 0.5, 0.5, 0.0));
        // what comes too late for a part that is already written is dropped, not shifted
        t.put(11_000, &[[1.0; 2]; 3000]);
        let mut more = vec![[0f32; 2]; 2000];
        t.mix(13_000, &mut more);
        assert_eq!((more[0][0], more[999][0], more[1000][0]), (1.0, 1.0, 0.0));
    }
}
