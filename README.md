<div align="center">

# Peeky

**A tiny dynamic island for Windows, macOS, and Linux.** One small pill at the top of your screen that shows what is playing,
catches your notifications & 2FA codes, remembers what you copied, holds your files, pins screenshots, and blinks at you in between.

[![release](https://img.shields.io/github/v/release/raminturne/peeky?label=release&color=555)](https://github.com/raminturne/peeky/releases/latest)
[![downloads](https://img.shields.io/github/downloads/raminturne/peeky/total?label=downloads&color=555)](https://github.com/raminturne/peeky/releases)
[![build](https://img.shields.io/github/actions/workflow/status/raminturne/peeky/build.yml?branch=main&label=build)](https://github.com/raminturne/peeky/actions/workflows/build.yml)
![size](https://img.shields.io/badge/size-~3%20MB-555)
[![license](https://img.shields.io/badge/license-MIT-555)](LICENSE)

[![Windows installer](https://img.shields.io/badge/WINDOWS-INSTALLER-0a7cd6?style=for-the-badge)](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Setup.exe)
[![Windows portable exe](https://img.shields.io/badge/WINDOWS-PORTABLE%20.EXE-1f2328?style=for-the-badge)](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Portable.exe)
[![Windows zip](https://img.shields.io/badge/WINDOWS-.ZIP-1f2328?style=for-the-badge)](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Windows.zip)

[![macOS Universal DMG](https://img.shields.io/badge/MACOS-UNIVERSAL%20.DMG-000000?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/raminturne/peeky/releases/latest/download/Peeky-macOS-Universal.dmg)
[![Linux DEB](https://img.shields.io/badge/LINUX-.DEB-e95420?style=for-the-badge&logo=ubuntu&logoColor=white)](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Linux-amd64.deb)
[![Linux TAR.GZ](https://img.shields.io/badge/LINUX-.TAR.GZ-1f2328?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Linux-x86_64.tar.gz)

[فارسی](#فارسی)

<img src="docs/1-music.png" width="860" alt="Look what's playing: the pill shows the cover, the controls and a theme that moves with the music">

<img src="docs/2-reply.png" width="428" alt="Took a message: a notification drops out of the pill as a card with a Reply button"> <img src="docs/3-phone.png" width="428" alt="Scoot files to your phone: the phone card with its QR code">

<img src="docs/4-record.png" width="428" alt="Smooth screen recording: the recorder with its microphone menu"> <img src="docs/5-look.png" width="428" alt="Choose its mood: the page with fifteen themes">

</div>

## What it does

- **Now playing.** Title, artist, cover, controls and a scrubber for whatever is playing on the system. Films and fullscreen games are left alone.
- **Themes that move, or stay still.** Liquid skins that drift at rest and flood with colour on the beat (or stay calm, if you switch that off). In **Venom** the pill turns to black goo; in **Snow** a frosted snow ridge sits along the top edge with gentle falling snow that disappears when hidden. Prefer quiet? Graphite, Paper, Sand, Smoke, Hairline and Midnight are minimal ones, two of them light.
- **Eyes you pick.** The resting pill looks at you with classic, dot, line, robot, pixel, googly, cat or visor eyes, or just shows the time. Themes and eyes are chosen from small live previews in Settings.
- **Notifications & one-click OTP / 2FA.** Incoming verification codes are detected automatically and get a one-click copy chip right on the pill. While you are using the pill, alerts wait beside it instead of taking it over.
- **Alerts your way.** Three looks (a line, a drop that falls out of the pill and opens into a card, or just a glance), six sounds that are off until you pick one, and a rule for each app: silent, its own sound, or not at all. Mute everything for a while from the bell, or type `mute 45m`; login codes and your own timers still come through.
- **Answer from the pill.** Apps whose Windows notifications carry a reply box (Telegram does) can be answered without opening them.
- **Wrong keyboard language (`Ctrl+Alt+K`).** Typed `sghl` instead of «سلام»? One shortcut puts the selected text, or the line, right and switches the keyboard.
- **Microphone switch (`Ctrl+Alt+M`).** Mutes the microphone for every program at once, and the pill shows a red sign for as long as it is off.
- **Pin Screenshot (`Ctrl+Alt+P`).** Drag a box around any region of your screen to float it always-on-top like Snipaste — scroll to zoom, `Ctrl+scroll` for opacity, right-click for copy / OCR / QR / save.
- **Screen recorder (Windows).** The whole screen at 60 frames a second, with the computer's sound and the microphone each on or off, also while it runs. Both switches show what they hear; right-click one to choose the device. Pause, go on, stop: all from the pill, which is never in the video, and neither are its notifications. The video goes to a folder of your choice and, if you like, waits on the pill to be dragged out.
- **Offline QR Scanner (`Ctrl+Alt+Q`).** Drag a box around any QR code on screen to decode links, text, or Wi-Fi credentials completely offline.
- **Mini Command Bar (`Ctrl+Alt+Space`).** Quick launcher, live calculator, Gregorian / Shamsi / Qamari date converter, shutdown timer commands, and instant search across notes, passwords, and clipboard.
- **Shutdown / Sleep / Restart Timer.** Schedule system shutdown, restart, or sleep with a live countdown right on the pill and a 60-second cancel warning.
- **Customizable Toolbar & Right-Click Menus.** Drag icons directly on the top bar to reorder, merge them into collapsible branches (folders), or drop them into the dock to hide — plus full right-click context menus everywhere.
- **Shamsi, Qamari & Gregorian Reminders.** Schedule exact date/time reminders in Persian (Shamsi), Hijri (Qamari), or Gregorian calendars.
- **To your phone and back.** Click the phone button and scan the code: the phone gets a page (nothing to install) to take files from the shelf, send files and photos back, and pass text either way. Same Wi-Fi only; the link carries a random key and lasts until the phone leaves.
- **Smart copy.** A copied link can be opened, a sum gets its answer, a date its twin in the other calendar (Gregorian ⇄ Shamsi), a colour its swatch.
- **File shelf.** Drop files on the pill; up to five sit there side by side until you drag them out again.
- **Work on held files.** Make pictures smaller than 200 KB, 500 KB or 1 MB for upload forms, turn them into JPG, PNG or one PDF, or zip anything. The originals stay as they are.
- **Timer.** Stays in sight while it runs, even over a fullscreen app.
- **System at a glance.** Processor, memory, system drive, network speed, and graphics load and heat (NVIDIA), measured only while you look.
- **Settings inside the island.** One panel with sections. No extra windows.

And also:

- **Quick notes.** `Ctrl+Alt+N` from anywhere, type one line, Enter. A time in the line (`call Ali in 20m`, `at 18:30 gym`, «۱۰ دقیقه دیگه چای») turns it into a reminder.
- **Passwords.** Generate one, edit site / username / password anytime, and store encrypted (Windows DPAPI / macOS Keychain / Linux user-only encrypted key); copies clear themselves from the clipboard after 30 seconds.
- **Text grab.** `Ctrl+Alt+T`, drag a box, and the text in it is on your clipboard. English & Persian OCR completely offline — nothing leaves your machine.
- **Clipboard history** with images, pins, screen-pin, OCR, and QR scan.
- **Small signs.** A dot while the microphone or camera is in use, a line when the internet or a VPN goes up or down, Bluetooth devices and the charger.
- **Downloads.** While the browser downloads, the pill shows how much has arrived and how fast.
- **Updates itself.** New releases are downloaded, checked against the project's signing key (on Windows), and installed when you step away or with one click.

## Install

- **Windows (10 / 11):** Download **[Peeky-Setup.exe](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Setup.exe)** (or portable **[Peeky-Portable.exe](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Portable.exe)**). Installs for the current user without admin rights. Windows SmartScreen may ask once since the binary is not code-signed.
- **macOS (Apple Silicon & Intel, macOS 12+):** Download **[Peeky-macOS-Universal.dmg](https://github.com/raminturne/peeky/releases/latest/download/Peeky-macOS-Universal.dmg)** and drag `Peeky.app` to Applications. On first launch, right-click → Open (or `xattr -cr /Applications/Peeky.app`) since it is ad-hoc signed.
- **Linux (x86_64):** Download **[Peeky-Linux-amd64.deb](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Linux-amd64.deb)** (`sudo apt install ./Peeky-Linux-amd64.deb`) or **[Peeky-Linux-x86_64.tar.gz](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Linux-x86_64.tar.gz)**. Optional tools like `playerctl`, `wl-clipboard`/`xclip`, and `grim`+`slurp`/`gnome-screenshot` enable media, clipboard, and region capture features.

## Privacy

Peeky makes no network requests except checking this repository for a new release (which can be switched off) and fetching a picture you drag onto it from a web page.
While the phone card is open (and until the phone leaves) it runs a small server on your own network for that phone; it is reachable only with the random key in the code and never from the internet.
Notifications, clipboard contents, notes, passwords and recordings stay on your computer. The whole story is in the [privacy policy](PRIVACY.md).

## Build it yourself

```bash
cd src-tauri
cargo build --release --locked
```

Every push is built for **Windows**, **macOS (Universal)**, and **Linux** by [GitHub Actions](.github/workflows/build.yml); pushing a tag `vX.Y.Z` publishes a multi-platform release.

## Platforms

- **Windows:** Full native Win32 / WinRT backend (system notifications, OTP detection, WASAPI audio visualizer, OLE drag-and-drop shelf, DPAPI vault, WinRT OCR, native GDI screen pin & region selector, signed auto-updater).
- **macOS:** Universal binary (Apple Silicon + Intel) with transparent Accessory window, CoreGraphics cursor tracking, Keychain-backed vault, `screencapture` region snip / QR / OCR / floating pins, AppleScript media & volume, LaunchAgent login item, system monitor, and Phone Beam.
- **Linux:** Native GTK / WebKitGTK build with X11/Wayland support, PipeWire/PulseAudio volume, MPRIS (`playerctl`) media, `/proc` system monitor, `systemctl` power timer, clipboard history, region snip / QR / OCR / floating pins, and Phone Beam.

## License

[MIT](LICENSE). Bundles tesseract.js and Tesseract's Persian data (Apache 2.0).

---

<div dir="rtl">

## فارسی

**Peeky یک جزیرهٔ کوچک و زنده برای ویندوز، مک و لینوکس است.** یک قرص کوچک بالای صفحه که آهنگ در حال پخش را نشان می‌دهد،
نوتیفیکیشن‌ها و کدهای تأیید (OTP) را می‌گیرد، چیزهایی که کپی کرده‌ای یادش می‌ماند، اسکرین‌شات پین می‌کند، فایل‌هایت را نگه می‌دارد و بین این کارها پلک می‌زند.

### امکانات

- **تشخیص و کپی یک‌کلیکی کد تأیید (OTP / 2FA):** کدهای ورود را در نوتیفیکیشن‌ها تشخیص می‌دهد و دکمهٔ کپی سریع مستقیم روی جزیره نشان می‌دهد.
- **اعلان به سلیقهٔ خودت:** سه ظاهر (یک خط، قطره‌ای که کارت می‌شود، یا فقط یک نگاه)، شش صدا که تا انتخاب نکنی خاموش‌اند، و تنظیم جدا برای هر برنامه. با `mute 45m` هم می‌شود همه را برای مدتی خاموش کرد.
- **جواب دادن از روی جزیره:** به پیام برنامه‌هایی مثل تلگرام، بدون باز کردنشان.
- **تصحیح زبان کیبورد (`Ctrl+Alt+K`):** «sghl» با یک میان‌بر «سلام» می‌شود.
- **قطع میکروفون (`Ctrl+Alt+M`):** برای همهٔ برنامه‌ها با هم، با نشان قرمز روی جزیره.
- **کار روی فایل‌ها:** کم‌حجم کردن عکس (زیر ۲۰۰ کیلوبایت)، تبدیل به JPG، PNG یا PDF و زیپ کردن.
- **پین اسکرین‌شات (`Ctrl+Alt+P`):** مثل Snipaste هر بخش صفحه را با کادر کشیدن روی همه پنجره‌ها سنجاق کن (اسکرول برای زوم، `Ctrl+اسکرول` برای شفافیت).
- **ضبط صفحه (ویندوز):** کل صفحه با ۶۰ فریم، با صدای سیستم و میکروفون یا بی‌صدا. با کلیک راست روی هرکدام، دستگاهش را انتخاب کن. مکث و توقف از روی جزیره؛ خود جزیره و اعلان‌هایش در ویدیو نمی‌افتند. پوشهٔ ذخیره هم دست خودت است.
- **اسکن آفلاین QR Code (`Ctrl+Alt+Q`):** با کادر کشیدن دور هر QR روی صفحه، لینک، متن یا رمز وای‌فای را آفلاین بخوان و کپی کن.
- **نوار فرمان سریع (`Ctrl+Alt+Space`):** ماشین‌حساب، تبدیل تاریخ شمسی/قمری/میلادی، تایمر خاموشی و جستجوی فوری در یادداشت‌ها، رمزها و کلیپ‌بورد.
- **تایمر خاموش کردن سیستم:** زمان‌بندی خاموشی، ری‌استارت یا اسلیپ با شمارش معکوس زنده روی جزیره و هشدار لغو در ۶۰ ثانیه پایانی.
- **یادآور دقیق با تقویم شمسی، قمری و میلادی:** تنظیم یادآور با انتخاب تاریخ و ساعت دقیق شمسی، قمری یا میلادی.
- **شخصی‌سازی مستقیم نوار ابزار و کلیک راست همه‌جا:** آیکون‌های پنل بالا را مستقیم با درگ‌دراپ جابه‌جا کن، در شاخه (پوشه) بگذار یا مخفی کن؛ به همراه منوی کلیک راست کامل روی همه بخش‌ها.
- **تم‌های متحرک و تم برف (Snow):** تم‌های مایع واکنش‌گر به موزیک، ونوم و تم **برف** با لایه برف روی لبهٔ بالا و ریزش برف از بالا به پایین (که هنگام مخفی شدن جزیره کاملاً ناپدید می‌شود).
- **تم‌های مینیمال و مدل چشم:** شش تم ساده (Graphite، Paper، Sand، Smoke، Hairline، Midnight) که دوتایشان روشن‌اند، و چشم‌های کلاسیک، نقطه‌ای، خطی، رباتی، پیکسلی، عروسکی، گربه‌ای و ویزور (یا ساعت). همه را از پیش‌نمایش‌های کوچک در تنظیمات انتخاب کن.
- **مدیریت رمزها:** ساخت رمز، ویرایش کامل هر سه فیلد (سایت، نام کاربری، رمز) و ذخیره‌سازی رمزنگاری‌شده با پاک‌سازی خودکار کلیپ‌بورد بعد از ۳۰ ثانیه.
- **پخش موزیک، انتقال با گوشی (بدون نصب اپ)، نمای سیستم، خواندن متن از صفحه (OCR انگلیسی و فارسی)، تاریخچه کلیپ‌بورد، قفسه فایل و تایمر.**

### نصب

- **ویندوز:** فایل **[Peeky-Setup.exe](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Setup.exe)** یا نسخهٔ پرتابل **[Peeky-Portable.exe](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Portable.exe)** را دانلود و اجرا کن.
- **مک (Apple Silicon و Intel):** فایل **[Peeky-macOS-Universal.dmg](https://github.com/raminturne/peeky/releases/latest/download/Peeky-macOS-Universal.dmg)** را دانلود کرده و `Peeky.app` را به Applications بکش.
- **لینوکس:** بستهٔ **[Peeky-Linux-amd64.deb](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Linux-amd64.deb)** یا آرشیو پرتابل **[Peeky-Linux-x86_64.tar.gz](https://github.com/raminturne/peeky/releases/latest/download/Peeky-Linux-x86_64.tar.gz)** را دانلود کن.

### حریم خصوصی

Peeky هیچ درخواست اینترنتی‌ای نمی‌فرستد، به‌جز بررسی همین مخزن برای نسخهٔ جدید (که می‌شود خاموشش کرد) و گرفتن عکسی که از یک صفحهٔ وب رویش می‌کشی.
نوتیفیکیشن‌ها، کلیپ‌بورد، یادداشت‌ها، رمزها و ویدیوها روی سیستم خودت می‌مانند. متن کامل در [سیاست حریم خصوصی](PRIVACY.md) است.

</div>
