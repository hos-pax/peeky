// Pillar 5 Backend: File Shelf pure-Rust Store-ZIP bundler + PNG/JPEG conversion + safe shelf base64 export for WebP.
use std::collections::HashSet;
use std::fs::File;
use std::io::{BufWriter, Write};
use std::path::Path;

use serde_json::{json, Value};

use crate::{shelf, sys};

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for &b in data {
        crc ^= b as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

pub fn zip_shelf() -> Value {
    let items = shelf::files();
    if items.is_empty() {
        return json!({ "ok": false, "error": "Shelf is empty" });
    }
    let dir = sys::temp_dir();
    let _ = std::fs::create_dir_all(&dir);
    let epoch = sys::now_ms() / 1000;
    let mut out_name = format!("Peeky-Bundle-{epoch}.zip");
    let mut out_path = dir.join(&out_name);
    let mut z_idx = 2usize;
    while out_path.exists() {
        out_name = format!("Peeky-Bundle-{epoch}-{z_idx}.zip");
        out_path = dir.join(&out_name);
        z_idx += 1;
    }
    let Ok(f) = File::create(&out_path) else {
        return json!({ "ok": false, "error": "Cannot create ZIP" });
    };
    let mut w = BufWriter::new(f);

    struct Entry {
        name: Vec<u8>,
        crc: u32,
        size: u32,
        offset: u32,
    }

    let write_res: std::io::Result<usize> = (|| {
        let mut entries = Vec::new();
        let mut used_names = HashSet::new();
        let mut offset: u64 = 0;
        let mut total_bytes: u64 = 0;

        for (path, orig_name) in items {
            let Ok(meta) = std::fs::metadata(&path) else { continue };
            if !meta.is_file() { continue; }
            if total_bytes + meta.len() > 150 * 1024 * 1024 {
                break;
            }
            let Ok(data) = std::fs::read(&path) else { continue };
            if data.len() > u32::MAX as usize { continue; }
            total_bytes += data.len() as u64;

            let mut name = orig_name.clone();
            let mut idx = 2usize;
            while used_names.contains(&name) {
                let p = Path::new(&orig_name);
                let stem = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
                let ext = p.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
                name = format!("{stem} ({idx}){ext}");
                idx += 1;
            }
            used_names.insert(name.clone());

            let name_b = name.into_bytes();
            let crc = crc32(&data);
            let sz = data.len() as u32;
            let off = offset as u32;

            w.write_all(&0x0403_4B50u32.to_le_bytes())?;
            w.write_all(&20u16.to_le_bytes())?;
            w.write_all(&0x0800u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0x5421u16.to_le_bytes())?;
            w.write_all(&crc.to_le_bytes())?;
            w.write_all(&sz.to_le_bytes())?;
            w.write_all(&sz.to_le_bytes())?;
            w.write_all(&(name_b.len() as u16).to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&name_b)?;
            w.write_all(&data)?;

            offset += 30 + name_b.len() as u64 + data.len() as u64;
            entries.push(Entry { name: name_b, crc, size: sz, offset: off });
        }

        if entries.is_empty() {
            return Ok(0);
        }

        let cd_offset = offset as u32;
        let mut cd_size: u32 = 0;
        for e in &entries {
            w.write_all(&0x0201_4B50u32.to_le_bytes())?;
            w.write_all(&20u16.to_le_bytes())?;
            w.write_all(&20u16.to_le_bytes())?;
            w.write_all(&0x0800u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0x5421u16.to_le_bytes())?;
            w.write_all(&e.crc.to_le_bytes())?;
            w.write_all(&e.size.to_le_bytes())?;
            w.write_all(&e.size.to_le_bytes())?;
            w.write_all(&(e.name.len() as u16).to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0u16.to_le_bytes())?;
            w.write_all(&0u32.to_le_bytes())?;
            w.write_all(&e.offset.to_le_bytes())?;
            w.write_all(&e.name)?;
            cd_size += 46 + e.name.len() as u32;
        }

        w.write_all(&0x0605_4B50u32.to_le_bytes())?;
        w.write_all(&0u16.to_le_bytes())?;
        w.write_all(&0u16.to_le_bytes())?;
        w.write_all(&(entries.len() as u16).to_le_bytes())?;
        w.write_all(&(entries.len() as u16).to_le_bytes())?;
        w.write_all(&cd_size.to_le_bytes())?;
        w.write_all(&cd_offset.to_le_bytes())?;
        w.write_all(&0u16.to_le_bytes())?;
        w.flush()?;
        Ok(entries.len())
    })();

    drop(w);
    let count = match write_res {
        Ok(0) => {
            let _ = std::fs::remove_file(&out_path);
            return json!({ "ok": false, "error": "No readable files on shelf" });
        }
        Ok(n) => n,
        Err(_) => {
            let _ = std::fs::remove_file(&out_path);
            return json!({ "ok": false, "error": "ZIP write error" });
        }
    };

    let p_str = out_path.to_string_lossy().to_string();
    shelf::take(&p_str);
    json!({ "ok": true, "path": p_str, "name": out_name, "count": count })
}

pub fn convert_image(path: &str, format: &str) -> Value {
    let on_shelf = shelf::files().into_iter().any(|(p, _)| p.eq_ignore_ascii_case(path));
    if !on_shelf {
        return json!({ "ok": false, "error": "File is not on shelf" });
    }
    let fmt = format.trim().to_ascii_lowercase();
    let (ext, img_fmt) = match fmt.as_str() {
        "png" => ("png", image::ImageFormat::Png),
        "jpg" | "jpeg" => ("jpg", image::ImageFormat::Jpeg),
        _ => return json!({ "ok": false, "error": "Unsupported target format" }),
    };
    if let Ok((iw, ih)) = image::image_dimensions(path) {
        if iw > 12_000 || ih > 12_000 || (iw as u64) * (ih as u64) > 64_000_000 {
            return json!({ "ok": false, "error": "Image dimensions exceed safe limit" });
        }
    }
    let Ok(img) = image::open(path) else {
        return json!({ "ok": false, "error": "Not a supported raster image" });
    };
    let dir = sys::temp_dir();
    let _ = std::fs::create_dir_all(&dir);
    let stem = Path::new(path).file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "image".into());
    let mut out_path = dir.join(format!("{stem}.{ext}"));
    let mut i = 2usize;
    while out_path.exists() {
        out_path = dir.join(format!("{stem} ({i}).{ext}"));
        i += 1;
    }
    let saved = if img_fmt == image::ImageFormat::Jpeg {
        img.to_rgb8().save_with_format(&out_path, img_fmt)
    } else {
        img.save_with_format(&out_path, img_fmt)
    };
    if saved.is_err() {
        return json!({ "ok": false, "error": "Failed to encode image" });
    }
    let p_str = out_path.to_string_lossy().to_string();
    let name = out_path.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    shelf::take(&p_str);
    json!({ "ok": true, "path": p_str, "name": name })
}

pub fn read_image_b64(path: &str) -> Value {
    let on_shelf = shelf::files().into_iter().any(|(p, _)| p.eq_ignore_ascii_case(path));
    if !on_shelf {
        return json!({ "ok": false, "error": "File is not on shelf" });
    }
    let Ok(meta) = std::fs::metadata(path) else {
        return json!({ "ok": false, "error": "Missing file" });
    };
    if meta.len() > 15 * 1024 * 1024 {
        return json!({ "ok": false, "error": "Image too large (>15MB)" });
    }
    let Ok(bytes) = std::fs::read(path) else {
        return json!({ "ok": false, "error": "Read error" });
    };
    let ext = Path::new(path).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "gif" => "image/gif",
        _ => "application/octet-stream",
    };
    let name = Path::new(path).file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    json!({ "ok": true, "name": name, "mime": mime, "b64": sys::b64(&bytes) })
}
