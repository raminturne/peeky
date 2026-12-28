// What the pill can do with the files it holds: make a picture small enough for an upload form, turn it into a
// JPG or PNG, put several into one PDF, or zip anything. The originals are never touched: each result is a new
// file next to them (or in Downloads when that folder cannot be written to).
use std::io::{Cursor, Write};
use std::path::{Path, PathBuf};

use image::{DynamicImage, ImageDecoder, RgbImage};
use serde_json::{json, Value};

use crate::{shelf, sys};

const PICTURES: [&str; 12] = ["jpg", "jpeg", "png", "bmp", "webp", "gif", "tif", "tiff", "heic", "heif", "avif", "jfif"];
const ZIP_MAX: u64 = 1 << 30;

fn ext(p: &Path) -> String {
    p.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default()
}
fn is_picture(p: &Path) -> bool {
    p.is_file() && PICTURES.contains(&ext(p).as_str())
}

// ---------------------------------------------------------------- pictures
/// The picture as it is meant to be seen (phones store a turned photo plus a note saying how to turn it).
fn open(p: &Path) -> Option<DynamicImage> {
    let own = || -> Option<DynamicImage> {
        let mut dec = image::ImageReader::open(p).ok()?.with_guessed_format().ok()?.into_decoder().ok()?;
        let turn = dec.orientation().ok();
        let mut img = DynamicImage::from_decoder(dec).ok()?;
        if let Some(t) = turn {
            img.apply_orientation(t);
        }
        Some(img)
    };
    own().or_else(|| by_system(p))
}
/// Other kinds (WebP, HEIC, GIF…) are read by Windows' own decoders.
#[cfg(windows)]
fn by_system(p: &Path) -> Option<DynamicImage> {
    use crate::media::wait;
    use windows::core::Interface;
    use windows::Graphics::Imaging::*;
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};
    let bytes = std::fs::read(p).ok()?;
    sys::com_init();
    let stream = InMemoryRandomAccessStream::new().ok()?;
    let w = DataWriter::CreateDataWriter(&stream).ok()?;
    w.WriteBytes(&bytes).ok()?;
    wait(w.StoreAsync().and_then(|o| o.cast::<windows_future::IAsyncOperation<u32>>()), 20_000)?;
    let _ = w.DetachStream();
    stream.Seek(0).ok()?;
    let dec = wait(BitmapDecoder::CreateAsync(&stream), 20_000)?;
    let (wd, ht) = (dec.OrientedPixelWidth().ok()?, dec.OrientedPixelHeight().ok()?);
    if wd == 0 || ht == 0 || wd as u64 * ht as u64 > 120_000_000 {
        return None;
    }
    let px = wait(
        dec.GetPixelDataTransformedAsync(BitmapPixelFormat::Rgba8, BitmapAlphaMode::Straight, &BitmapTransform::new().ok()?, ExifOrientationMode::RespectExifOrientation, ColorManagementMode::ColorManageToSRgb),
        30_000,
    )?;
    let data = px.DetachPixelData().ok()?;
    image::RgbaImage::from_raw(wd, ht, data.to_vec()).map(DynamicImage::ImageRgba8)
}
#[cfg(not(windows))]
fn by_system(_p: &Path) -> Option<DynamicImage> {
    None
}
/// JPEG has no transparency: what was see-through becomes white, not black.
fn on_white(img: &DynamicImage) -> RgbImage {
    if !img.color().has_alpha() {
        return img.to_rgb8();
    }
    let src = img.to_rgba8();
    let mut out = RgbImage::new(src.width(), src.height());
    for (a, b) in src.pixels().zip(out.pixels_mut()) {
        let k = a.0[3] as u32;
        for c in 0..3 {
            b.0[c] = ((a.0[c] as u32 * k + 255 * (255 - k) + 127) / 255) as u8;
        }
    }
    out
}
fn jpeg(img: &RgbImage, quality: u8) -> Option<Vec<u8>> {
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, quality).encode_image(img).ok()?;
    Some(out)
}
/// The best-looking JPEG that fits: first the quality goes down, and only when that is not enough the size.
fn fit(img: &DynamicImage, max: usize) -> Option<Vec<u8>> {
    let mut cur = on_white(img);
    // nobody can see more than this in a form's photo, and it saves many slow attempts on a 50-megapixel picture
    let guess = (max as f64 * 12.0).sqrt() as u32;
    let long = cur.width().max(cur.height());
    if long > guess.max(1600) * 2 {
        cur = shrink(&cur, (guess.max(1600) * 2) as f64 / long as f64);
    }
    for _ in 0..24 {
        if let Some(b) = jpeg(&cur, 90).filter(|b| b.len() <= max) {
            return Some(b);
        }
        let (mut lo, mut hi, mut best) = (45u8, 90u8, None);
        while hi - lo > 2 {
            let q = (lo + hi) / 2;
            let b = jpeg(&cur, q)?;
            if b.len() <= max {
                lo = q;
                best = Some(b);
            } else {
                hi = q;
            }
        }
        if best.is_none() {
            best = jpeg(&cur, 45).filter(|b| b.len() <= max);
        }
        if best.is_some() {
            return best;
        }
        if cur.width().max(cur.height()) < 48 {
            return None;
        }
        cur = shrink(&cur, 0.8);
    }
    None
}
fn shrink(img: &RgbImage, k: f64) -> RgbImage {
    let (w, h) = ((img.width() as f64 * k).round().max(1.0) as u32, (img.height() as f64 * k).round().max(1.0) as u32);
    image::imageops::resize(img, w, h, image::imageops::FilterType::CatmullRom)
}

// ---------------------------------------------------------------- where results go
fn downloads() -> PathBuf {
    let home = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from).unwrap_or_default();
    home.join("Downloads")
}
fn free_name(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let mut p = dir.join(format!("{stem}.{ext}"));
    let mut i = 2;
    while p.exists() {
        p = dir.join(format!("{stem} ({i}).{ext}"));
        i += 1;
    }
    p
}
fn stem_of(p: &Path) -> String {
    p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "file".into())
}
/// Writes the result beside `near`. Things dragged out of an app live in a folder that is emptied, so theirs go to Downloads.
fn put(near: &Path, stem: &str, ext: &str, data: &[u8]) -> Option<PathBuf> {
    let own = near.parent().filter(|d| !d.starts_with(sys::temp_dir())).map(Path::to_path_buf);
    for dir in own.into_iter().chain([downloads()]) {
        let _ = std::fs::create_dir_all(&dir);
        let p = free_name(&dir, stem, ext);
        let ok = std::fs::OpenOptions::new().write(true).create_new(true).open(&p).and_then(|mut f| f.write_all(data));
        if ok.is_ok() {
            return Some(p);
        }
    }
    None
}

// ---------------------------------------------------------------- PDF: one picture to an A4 page
fn pdf(pages: &[(Vec<u8>, u32, u32)]) -> Vec<u8> {
    let mut out: Vec<u8> = b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n".to_vec();
    let mut at = Vec::new();
    let mut obj = |out: &mut Vec<u8>, head: String, stream: Option<&[u8]>| {
        at.push(out.len());
        out.extend_from_slice(format!("{} 0 obj\n{head}\n", at.len()).as_bytes());
        if let Some(s) = stream {
            out.extend_from_slice(b"stream\n");
            out.extend_from_slice(s);
            out.extend_from_slice(b"\nendstream\n");
        }
        out.extend_from_slice(b"endobj\n");
    };
    let kids: Vec<String> = (0..pages.len()).map(|i| format!("{} 0 R", 3 + i * 3)).collect();
    obj(&mut out, "<< /Type /Catalog /Pages 2 0 R >>".into(), None);
    obj(&mut out, format!("<< /Type /Pages /Kids [{}] /Count {} >>", kids.join(" "), pages.len()), None);
    for (i, (jpg, w, h)) in pages.iter().enumerate() {
        let (pw, ph) = if w > h { (841.89, 595.28) } else { (595.28, 841.89) };
        let (iw, ih, edge) = (*w as f64, *h as f64, 24.0);
        let k = ((pw - 2.0 * edge) / iw).min((ph - 2.0 * edge) / ih);
        let (dw, dh) = (iw * k, ih * k);
        let draw = format!("q {dw:.2} 0 0 {dh:.2} {:.2} {:.2} cm /Im0 Do Q", (pw - dw) / 2.0, (ph - dh) / 2.0);
        let n = 3 + i * 3;
        obj(&mut out, format!("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {pw} {ph}] /Resources << /XObject << /Im0 {} 0 R >> >> /Contents {} 0 R >>", n + 2, n + 1), None);
        obj(&mut out, format!("<< /Length {} >>", draw.len()), Some(draw.as_bytes()));
        obj(&mut out, format!("<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {} >>", jpg.len()), Some(jpg));
    }
    let xref = out.len();
    out.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", at.len() + 1).as_bytes());
    for a in &at {
        out.extend_from_slice(format!("{a:010} 00000 n \n").as_bytes());
    }
    out.extend_from_slice(format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n", at.len() + 1).as_bytes());
    out
}

// ---------------------------------------------------------------- ZIP
fn dos_time(p: &Path) -> (u16, u16) {
    let secs = std::fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0) as i64;
    let (days, s) = (secs.div_euclid(86400), secs.rem_euclid(86400));
    // days since 1970 to a calendar date
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let (d, m) = (doy - (153 * mp + 2) / 5 + 1, if mp < 10 { mp + 3 } else { mp - 9 });
    let y = yoe + era * 400 + i64::from(m <= 2);
    if !(1980..=2107).contains(&y) {
        return (0, 33);
    }
    (((s / 3600) << 11 | (s % 3600 / 60) << 5 | (s % 60) / 2) as u16, ((y - 1980) << 9 | m << 5 | d) as u16)
}
fn gather(p: &Path, name: String, out: &mut Vec<(PathBuf, String)>, size: &mut u64) {
    let link = std::fs::symlink_metadata(p).map(|m| m.file_type().is_symlink()).unwrap_or(true);
    if link || out.len() > 20_000 {
        return;
    }
    if p.is_dir() {
        let Ok(rd) = std::fs::read_dir(p) else { return };
        for e in rd.flatten() {
            gather(&e.path(), format!("{name}/{}", e.file_name().to_string_lossy()), out, size);
        }
    } else {
        *size += std::fs::metadata(p).map(|m| m.len()).unwrap_or(0);
        out.push((p.to_path_buf(), name));
    }
}
fn zip(files: &[(PathBuf, String)]) -> Option<Vec<u8>> {
    let (mut out, mut dir) = (Vec::new(), Vec::new());
    for (p, name) in files {
        let data = std::fs::read(p).ok()?;
        let crc = crc32fast::hash(&data);
        let packed = miniz_oxide::deflate::compress_to_vec(&data, 6);
        let (method, body) = if packed.len() < data.len() { (8u16, &packed) } else { (0u16, &data) };
        let (t, d) = dos_time(p);
        let mut head = Vec::new();
        head.extend_from_slice(&20u16.to_le_bytes());
        head.extend_from_slice(&0x0800u16.to_le_bytes()); // names are UTF-8 (they may be Persian)
        head.extend_from_slice(&method.to_le_bytes());
        head.extend_from_slice(&t.to_le_bytes());
        head.extend_from_slice(&d.to_le_bytes());
        head.extend_from_slice(&crc.to_le_bytes());
        head.extend_from_slice(&(body.len() as u32).to_le_bytes());
        head.extend_from_slice(&(data.len() as u32).to_le_bytes());
        head.extend_from_slice(&(name.len() as u16).to_le_bytes());
        head.extend_from_slice(&0u16.to_le_bytes());
        let at = out.len() as u32;
        out.extend_from_slice(b"PK\x03\x04");
        out.extend_from_slice(&head);
        out.extend_from_slice(name.as_bytes());
        out.extend_from_slice(body);
        dir.extend_from_slice(b"PK\x01\x02");
        dir.extend_from_slice(&20u16.to_le_bytes());
        dir.extend_from_slice(&head);
        dir.extend_from_slice(&[0u8; 10]); // comment, disk, attributes
        dir.extend_from_slice(&at.to_le_bytes());
        dir.extend_from_slice(name.as_bytes());
    }
    let (at, n) = (out.len() as u32, files.len() as u16);
    out.extend_from_slice(&dir);
    out.extend_from_slice(b"PK\x05\x06\0\0\0\0");
    out.extend_from_slice(&n.to_le_bytes());
    out.extend_from_slice(&n.to_le_bytes());
    out.extend_from_slice(&(dir.len() as u32).to_le_bytes());
    out.extend_from_slice(&at.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    Some(out)
}

// ---------------------------------------------------------------- the actions
fn no(why: &str) -> Value {
    json!({ "ok": false, "why": why })
}
/// Runs one action on files that are on the shelf. The results take the originals' place there.
pub fn run(action: &str, paths: Vec<String>, kb: u32) -> Value {
    let held: Vec<String> = shelf::files().into_iter().map(|f| f.0).collect();
    let paths: Vec<PathBuf> = paths.into_iter().filter(|p| held.contains(p)).map(PathBuf::from).collect();
    let (made, used, already) = match work(action, &paths, kb) {
        Ok(r) => r,
        Err(why) => return no(why),
    };
    if made.is_empty() {
        return no(if already > 0 { "already small enough" } else { "could not read it" });
    }
    let size: u64 = made.iter().map(|p| std::fs::metadata(p).map(|m| m.len()).unwrap_or(0)).sum();
    let name = made[0].file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    // the results first, then the originals off: an empty shelf in between would close its list
    shelf::add(made.iter().map(|p| p.to_string_lossy().to_string()).collect());
    for p in &used {
        shelf::remove(&p.to_string_lossy());
    }
    let list = shelf::list();
    json!({ "ok": true, "count": made.len(), "name": name, "size": size, "skipped": paths.len() - used.len(), "shelf": list })
}
type Done = (Vec<PathBuf>, Vec<PathBuf>, usize);
fn work(action: &str, paths: &[PathBuf], kb: u32) -> Result<Done, &'static str> {
    let (mut made, mut used, mut already) = (Vec::new(), Vec::new(), 0);
    let pics: Vec<&PathBuf> = paths.iter().filter(|p| is_picture(p)).collect();
    if action != "zip" && pics.is_empty() {
        return Err("no picture here");
    }
    match action {
        "small" => {
            let max = kb.clamp(10, 20_000) as usize * 1024;
            for p in pics {
                let small = std::fs::metadata(p).map(|m| m.len() as usize <= max).unwrap_or(false);
                if small && matches!(ext(p).as_str(), "jpg" | "jpeg") {
                    already += 1;
                    continue;
                }
                let label = if kb >= 1024 && kb % 1024 == 0 { format!("{} MB", kb / 1024) } else { format!("{kb} KB") };
                if let Some(out) = open(p).and_then(|i| fit(&i, max)).and_then(|b| put(p, &format!("{} (under {label})", stem_of(p)), "jpg", &b)) {
                    made.push(out);
                    used.push(p.clone());
                }
            }
        }
        "jpg" | "png" => {
            for p in pics {
                let e = ext(p);
                if e == action || (action == "jpg" && e == "jpeg") {
                    already += 1;
                    continue;
                }
                let Some(img) = open(p) else { continue };
                let data = if action == "jpg" {
                    jpeg(&on_white(&img), 92)
                } else {
                    let mut v = Cursor::new(Vec::new());
                    img.write_to(&mut v, image::ImageFormat::Png).ok().map(|_| v.into_inner())
                };
                if let Some(out) = data.and_then(|b| put(p, &stem_of(p), action, &b)) {
                    made.push(out);
                    used.push(p.clone());
                }
            }
            if made.is_empty() && already > 0 {
                return Err(if action == "jpg" { "already a JPG" } else { "already a PNG" });
            }
        }
        "pdf" => {
            let mut pages = Vec::new();
            for p in pics {
                let Some(img) = open(p) else { continue };
                let mut rgb = on_white(&img);
                let long = rgb.width().max(rgb.height());
                if long > 2480 {
                    rgb = shrink(&rgb, 2480.0 / long as f64);
                }
                if let Some(j) = jpeg(&rgb, 88) {
                    pages.push((j, rgb.width(), rgb.height()));
                    used.push(p.clone());
                }
            }
            if let Some(first) = used.first() {
                made.extend(put(first, &stem_of(first), "pdf", &pdf(&pages)));
            }
        }
        "zip" => {
            let (mut list, mut size) = (Vec::new(), 0u64);
            for p in paths {
                let mut name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
                if list.iter().any(|(_, n): &(PathBuf, String)| *n == name) {
                    name = format!("{} {name}", list.len() + 1); // two files of the same name from different folders
                }
                gather(p, name, &mut list, &mut size);
                used.push(p.clone());
            }
            if size > ZIP_MAX {
                return Err("more than 1 GB");
            }
            if list.is_empty() {
                return Err("nothing to zip");
            }
            let first = used[0].clone();
            let stem = if used.len() == 1 { stem_of(&first) } else { format!("{} and {} more", stem_of(&first), used.len() - 1) };
            let data = zip(&list).ok_or("could not read a file")?;
            made.extend(put(&first, &stem, "zip", &data));
        }
        _ => return Err("unknown"),
    }
    if made.is_empty() && !used.is_empty() {
        return Err("could not save it");
    }
    Ok((made, used, already))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("peeky-files-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }
    /// A busy picture (hard to compress), like a real photo.
    fn noisy(w: u32, h: u32) -> RgbImage {
        let mut s = 7u32;
        RgbImage::from_fn(w, h, |x, y| {
            s = s.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let n = (s >> 26) as u8;
            image::Rgb([(x / 8) as u8 ^ n, (y / 6) as u8 ^ n, ((x + y) / 9) as u8])
        })
    }
    #[test]
    fn a_photo_fits_under_the_limit() {
        let d = dir("small");
        let p = d.join("عکس من.png");
        noisy(2400, 1600).save(&p).unwrap();
        for kb in [100u32, 200, 1024] {
            let (made, ..) = work("small", &[p.clone()], kb).unwrap();
            let len = std::fs::metadata(&made[0]).unwrap().len();
            assert!(len <= kb as u64 * 1024, "{kb}: {len}");
            assert!(len > kb as u64 * 1024 / 3, "wastes room at {kb}: {len}");
            assert!(image::open(&made[0]).is_ok());
        }
        assert!(p.exists());
        let _ = std::fs::remove_dir_all(d);
    }
    #[test]
    fn see_through_becomes_white_and_names_never_clash() {
        let d = dir("jpg");
        let p = d.join("logo.png");
        image::RgbaImage::from_pixel(40, 40, image::Rgba([0, 0, 0, 0])).save(&p).unwrap();
        let a = work("jpg", &[p.clone()], 0).unwrap().0;
        let b = work("jpg", &[p.clone()], 0).unwrap().0;
        assert_ne!(a[0], b[0]);
        assert!(image::open(&a[0]).unwrap().to_rgb8().get_pixel(20, 20).0.iter().all(|c| *c > 250));
        assert_eq!(work("jpg", &[a[0].clone()], 0).err(), Some("already a JPG"));
        assert_eq!(work("pdf", &[d.join("nothing.txt")], 0).err(), Some("no picture here"));
        let _ = std::fs::remove_dir_all(d);
    }
    #[test]
    fn pictures_make_a_pdf_with_right_offsets() {
        let d = dir("pdf");
        let (a, b) = (d.join("a.png"), d.join("b.jpg"));
        noisy(300, 500).save(&a).unwrap();
        noisy(700, 200).save(&b).unwrap();
        let (made, used, _) = work("pdf", &[a, b], 0).unwrap();
        assert_eq!((made.len(), used.len()), (1, 2));
        let x = std::fs::read(&made[0]).unwrap();
        let find = |n: &[u8]| x.windows(n.len()).rposition(|w| w == n).unwrap();
        let start: usize = String::from_utf8_lossy(&x[find(b"startxref") + 10..]).lines().next().unwrap().parse().unwrap();
        assert!(x[start..].starts_with(b"xref"));
        let table = String::from_utf8_lossy(&x[start..]).to_string();
        for (i, l) in table.lines().skip(3).take(8).enumerate() {
            let at: usize = l[..10].parse().unwrap();
            assert!(x[at..].starts_with(format!("{} 0 obj", i + 1).as_bytes()));
        }
        if let Ok(keep) = std::env::var("PEEKY_KEEP") {
            let _ = std::fs::copy(&made[0], Path::new(&keep).join("test.pdf"));
        }
        let _ = std::fs::remove_dir_all(d);
    }
    #[test]
    fn a_folder_and_a_file_zip() {
        let d = dir("zip");
        std::fs::create_dir_all(d.join("پوشه/in")).unwrap();
        std::fs::write(d.join("پوشه/in/متن.txt"), "سلام ".repeat(500)).unwrap();
        std::fs::write(d.join("b.bin"), [1u8, 2, 3]).unwrap();
        let (made, ..) = work("zip", &[d.join("پوشه"), d.join("b.bin")], 0).unwrap();
        assert!(made[0].to_string_lossy().ends_with("and 1 more.zip"));
        if let Ok(keep) = std::env::var("PEEKY_KEEP") {
            let _ = std::fs::copy(&made[0], Path::new(&keep).join("test.zip"));
        }
        let _ = std::fs::remove_dir_all(d);
    }
    #[test]
    fn dates() {
        let d = dir("time");
        let p = d.join("x");
        std::fs::write(&p, "x").unwrap();
        let f = std::fs::File::options().write(true).open(&p).unwrap();
        f.set_modified(std::time::UNIX_EPOCH + std::time::Duration::from_secs(1_709_210_096)).unwrap(); // 2024-02-29 12:34:56 UTC
        drop(f);
        assert_eq!(dos_time(&p), (12 << 11 | 34 << 5 | 28, 44 << 9 | 2 << 5 | 29));
        let _ = std::fs::remove_dir_all(d);
    }
}
