//! User characters live in `<app data>/characters/<id>/{sprite.json,sheet.png}`.
//! Users may also drop folders there by hand; no source changes needed.

use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

const MAX_PNG_BYTES: u64 = 20 * 1024 * 1024;
const MAX_DIM: u32 = 8192;
const MAX_SOUND_BYTES: u64 = 2 * 1024 * 1024;
const SOUND_TYPES: [(&str, &str); 4] = [("mp3", "audio/mpeg"), ("wav", "audio/wav"), ("m4a", "audio/mp4"), ("ogg", "audio/ogg")];

pub fn dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?.join("characters");
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn slug(name: &str) -> String {
    let s: String = name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let s = s.trim_matches('-').to_string();
    if s.is_empty() { "character".into() } else { s.chars().take(32).collect() }
}

/// Returns (width, height) from a PNG header, or an error if it is not a sane PNG.
pub fn png_size(bytes: &[u8]) -> Result<(u32, u32), String> {
    if bytes.len() < 24 || bytes[..8] != [137, 80, 78, 71, 13, 10, 26, 10] || &bytes[12..16] != b"IHDR" {
        return Err("Not a valid PNG file".into());
    }
    let w = u32::from_be_bytes(bytes[16..20].try_into().unwrap());
    let h = u32::from_be_bytes(bytes[20..24].try_into().unwrap());
    if w == 0 || h == 0 || w > MAX_DIM || h > MAX_DIM {
        return Err(format!("Image size {w}x{h} is not supported (max {MAX_DIM}px)"));
    }
    Ok((w, h))
}

pub fn list(app: &AppHandle) -> Result<Vec<Value>, String> {
    let mut out = vec![json!({"id": "cat", "name": "Pixel Frenchie", "builtin": true})];
    for entry in fs::read_dir(dir(app)?).map_err(|e| e.to_string())?.flatten() {
        let p = entry.path();
        let id = entry.file_name().to_string_lossy().to_string();
        if !valid_id(&id) || !p.join("sprite.json").is_file() || !p.join("sheet.png").is_file() {
            continue;
        }
        let name = fs::read_to_string(p.join("sprite.json"))
            .ok()
            .and_then(|t| serde_json::from_str::<Value>(&t).ok())
            .and_then(|v| v.get("name").and_then(Value::as_str).map(String::from))
            .unwrap_or_else(|| id.clone());
        out.push(json!({"id": id, "name": name, "builtin": false}));
    }
    Ok(out)
}

pub fn load(app: &AppHandle, id: &str) -> Result<Value, String> {
    if !valid_id(id) {
        return Err("invalid character id".into());
    }
    let p = dir(app)?.join(id);
    let config: Value = serde_json::from_str(&fs::read_to_string(p.join("sprite.json")).map_err(|e| e.to_string())?)
        .map_err(|e| format!("sprite.json: {e}"))?;
    let png = fs::read(p.join("sheet.png")).map_err(|e| e.to_string())?;
    png_size(&png)?;
    let sound = SOUND_TYPES.iter().find_map(|(ext, mime)| {
        let bytes = fs::read(p.join(format!("sound.{ext}"))).ok()?;
        Some(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
    });
    Ok(json!({"config": config, "image": format!("data:image/png;base64,{}", STANDARD.encode(png)), "sound": sound}))
}

/// Copy an audio file in as `<id>/sound.<ext>` (bubble sound); `None` removes it.
pub fn set_sound(app: &AppHandle, id: &str, path: Option<&str>) -> Result<(), String> {
    if !valid_id(id) || id == "cat" {
        return Err("This character cannot be modified".into());
    }
    let d = dir(app)?.join(id);
    if !d.is_dir() {
        return Err("Character not found".into());
    }
    let new = match path {
        Some(path) => {
            let src = PathBuf::from(path);
            let ext = src.extension().and_then(|e| e.to_str()).map(str::to_lowercase).unwrap_or_default();
            if !SOUND_TYPES.iter().any(|(e, _)| *e == ext) {
                return Err("Use an MP3, WAV, M4A or OGG file".into());
            }
            let meta = fs::metadata(&src).map_err(|e| e.to_string())?;
            if !meta.is_file() || meta.len() > MAX_SOUND_BYTES {
                return Err("File is missing or larger than 2 MB".into());
            }
            Some((ext, fs::read(&src).map_err(|e| e.to_string())?))
        }
        None => None,
    };
    for (ext, _) in SOUND_TYPES {
        let _ = fs::remove_file(d.join(format!("sound.{ext}")));
    }
    if let Some((ext, bytes)) = new {
        fs::write(d.join(format!("sound.{ext}")), bytes).map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn import(app: &AppHandle, path: &str, name: &str) -> Result<Value, String> {
    let src = PathBuf::from(path);
    let meta = fs::metadata(&src).map_err(|e| e.to_string())?;
    if !meta.is_file() || meta.len() > MAX_PNG_BYTES {
        return Err("File is missing or larger than 20 MB".into());
    }
    let bytes = fs::read(&src).map_err(|e| e.to_string())?;
    let (w, h) = png_size(&bytes)?;
    let id = new_id(name);
    let d = dir(app)?.join(&id);
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    fs::write(d.join("sheet.png"), &bytes).map_err(|e| e.to_string())?;
    fs::write(d.join("original.png"), &bytes).map_err(|e| e.to_string())?;
    // Starts as a single-frame sprite; the settings UI lets the user define the grid.
    let config = json!({
        "name": name,
        "frameWidth": w,
        "frameHeight": h,
        "animations": { "idle": { "start": 0, "count": 1, "fps": 4, "loop": true } },
        "states": { "idle": "idle" }
    });
    fs::write(d.join("sprite.json"), serde_json::to_string_pretty(&config).unwrap()).map_err(|e| e.to_string())?;
    Ok(json!({"id": id, "width": w, "height": h}))
}

fn new_id(name: &str) -> String {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() % 100000)
        .unwrap_or(0);
    format!("{}-{}", slug(name), stamp)
}

fn decode_data_url(data_url: &str) -> Result<Vec<u8>, String> {
    let b64 = data_url.split_once("base64,").map(|(_, b)| b).ok_or("expected a base64 data URL")?;
    if b64.len() > 28 * 1024 * 1024 {
        return Err("Image too large".into());
    }
    let bytes = STANDARD.decode(b64).map_err(|e| e.to_string())?;
    png_size(&bytes)?;
    Ok(bytes)
}

/// Replace the processed sheet (after background cleanup / animation generation).
pub fn save_image(app: &AppHandle, id: &str, data_url: &str) -> Result<(), String> {
    if !valid_id(id) || id == "cat" {
        return Err("This character cannot be modified".into());
    }
    let d = dir(app)?.join(id);
    if !d.is_dir() {
        return Err("Character not found".into());
    }
    fs::write(d.join("sheet.png"), decode_data_url(data_url)?).map_err(|e| e.to_string())
}

/// The untouched imported image (for re-running cleanup with different options).
pub fn load_original(app: &AppHandle, id: &str) -> Result<String, String> {
    if !valid_id(id) {
        return Err("invalid character id".into());
    }
    let p = dir(app)?.join(id);
    let bytes = fs::read(p.join("original.png")).or_else(|_| fs::read(p.join("sheet.png"))).map_err(|e| e.to_string())?;
    png_size(&bytes)?;
    Ok(format!("data:image/png;base64,{}", STANDARD.encode(bytes)))
}

const PACK_FORMAT: &str = "wanwanchan-character";
const COMPAT_PACK_FORMAT: &str = "pixelmate-character";

/// Write a single shareable `.wanwanchan` file (JSON: config + PNG as a data URL).
pub fn export_pack(app: &AppHandle, id: &str, dest: &str) -> Result<(), String> {
    let loaded = load(app, id)?;
    let name = loaded["config"].get("name").and_then(Value::as_str).unwrap_or("Character").to_string();
    let pack = json!({"format": PACK_FORMAT, "version": 1, "name": name, "config": loaded["config"], "image": loaded["image"]});
    let dest = PathBuf::from(dest);
    if dest.extension().and_then(|e| e.to_str()) != Some("wanwanchan") {
        return Err("Pack files must end in .wanwanchan".into());
    }
    fs::write(dest, serde_json::to_string(&pack).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

/// Import a `.wanwanchan` (or compatible `.pixelmate`) pack as a new character.
pub fn import_pack(app: &AppHandle, path: &str) -> Result<Value, String> {
    let src = PathBuf::from(path);
    let meta = fs::metadata(&src).map_err(|e| e.to_string())?;
    if !meta.is_file() || meta.len() > 28 * 1024 * 1024 {
        return Err("File is missing or too large".into());
    }
    let pack: Value = serde_json::from_str(&fs::read_to_string(&src).map_err(|e| e.to_string())?)
        .map_err(|_| "This is not a WanWan-chan character pack".to_string())?;
    match pack.get("format").and_then(Value::as_str) {
        Some(PACK_FORMAT) | Some(COMPAT_PACK_FORMAT) => {}
        _ => return Err("This is not a WanWan-chan character pack".into()),
    }
    let png = decode_data_url(pack.get("image").and_then(Value::as_str).ok_or("pack has no image")?)?;
    let config = pack.get("config").cloned().ok_or("pack has no config")?;
    let name = pack.get("name").and_then(Value::as_str).unwrap_or("Imported").chars().take(40).collect::<String>();
    let id = new_id(&name);
    let d = dir(app)?.join(&id);
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    fs::write(d.join("sheet.png"), &png).map_err(|e| e.to_string())?;
    fs::write(d.join("original.png"), &png).map_err(|e| e.to_string())?;
    fs::write(d.join("sprite.json"), serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    Ok(json!({"id": id, "name": name}))
}

pub fn save_config(app: &AppHandle, id: &str, config: &Value) -> Result<(), String> {
    if !valid_id(id) || id == "cat" {
        return Err("This character cannot be modified".into());
    }
    let p = dir(app)?.join(id).join("sprite.json");
    if !p.parent().map(|d| d.is_dir()).unwrap_or(false) {
        return Err("Character not found".into());
    }
    fs::write(p, serde_json::to_string_pretty(config).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

pub fn delete(app: &AppHandle, id: &str) -> Result<(), String> {
    if !valid_id(id) || id == "cat" {
        return Err("This character cannot be deleted".into());
    }
    let p = dir(app)?.join(id);
    if p.is_dir() {
        fs::remove_dir_all(p).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Returns (width, height) from a JPEG's SOF marker, or an error if it is not a sane JPEG.
pub fn jpeg_size(bytes: &[u8]) -> Result<(u32, u32), String> {
    if bytes.len() < 4 || bytes[..3] != [0xFF, 0xD8, 0xFF] {
        return Err("Not a valid JPEG file".into());
    }
    let mut i = 2;
    while i + 9 < bytes.len() {
        if bytes[i] != 0xFF {
            i += 1;
            continue;
        }
        let m = bytes[i + 1];
        // SOF0..SOF15 carry the size (C4 = DHT, C8 = JPG, CC = DAC are not frames)
        if (0xC0..=0xCF).contains(&m) && m != 0xC4 && m != 0xC8 && m != 0xCC {
            let h = u16::from_be_bytes([bytes[i + 5], bytes[i + 6]]) as u32;
            let w = u16::from_be_bytes([bytes[i + 7], bytes[i + 8]]) as u32;
            if w == 0 || h == 0 || w > MAX_DIM || h > MAX_DIM {
                return Err(format!("Image size {w}x{h} is not supported (max {MAX_DIM}px)"));
            }
            return Ok((w, h));
        }
        if m == 0xD8 || m == 0x01 || (0xD0..=0xD7).contains(&m) || m == 0xFF {
            i += if m == 0xFF { 1 } else { 2 };
            continue;
        }
        i += 2 + u16::from_be_bytes([bytes[i + 2], bytes[i + 3]]) as usize;
    }
    Err("Not a valid JPEG file".into())
}

/// Returns (width, height) from a WebP's first chunk (VP8, VP8L or VP8X), or an error if it is not a sane WebP.
pub fn webp_size(bytes: &[u8]) -> Result<(u32, u32), String> {
    const BAD: &str = "Not a valid WebP file";
    let checked = |w: u32, h: u32| {
        if w == 0 || h == 0 || w > MAX_DIM || h > MAX_DIM {
            Err(format!("Image size {w}x{h} is not supported (max {MAX_DIM}px)"))
        } else {
            Ok((w, h))
        }
    };
    // RIFF header, then chunks of: 4-byte tag, 4-byte little-endian length, payload (`d`).
    if bytes.len() < 20 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WEBP" {
        return Err(BAD.into());
    }
    let (tag, d) = (&bytes[12..16], &bytes[20..]);
    match tag {
        // Lossy: 3-byte frame tag, 3-byte start code, then 14-bit width and height.
        b"VP8 " if d.len() >= 10 && d[3..6] == [0x9D, 0x01, 0x2A] => checked(
            (u16::from_le_bytes([d[6], d[7]]) as u32) & 0x3FFF,
            (u16::from_le_bytes([d[8], d[9]]) as u32) & 0x3FFF,
        ),
        // Lossless: signature byte, then width-1 and height-1 as 14 bits each.
        b"VP8L" if d.len() >= 5 && d[0] == 0x2F => {
            let b = u32::from_le_bytes([d[1], d[2], d[3], d[4]]);
            checked((b & 0x3FFF) + 1, ((b >> 14) & 0x3FFF) + 1)
        }
        // Extended (alpha / animation): 4 flag bytes, then width-1 and height-1 as 3 bytes each.
        b"VP8X" if d.len() >= 10 => checked(
            1 + (d[4] as u32 | (d[5] as u32) << 8 | (d[6] as u32) << 16),
            1 + (d[7] as u32 | (d[8] as u32) << 8 | (d[9] as u32) << 16),
        ),
        _ => Err(BAD.into()),
    }
}

/// A user-picked PNG, JPEG or WebP (one animation row) as a data URL, for processing in the settings window.
pub fn read_image(path: &str) -> Result<String, String> {
    let p = PathBuf::from(path);
    let meta = fs::metadata(&p).map_err(|e| e.to_string())?;
    if !meta.is_file() || meta.len() > MAX_PNG_BYTES {
        return Err("File is missing or larger than 20 MB".into());
    }
    let bytes = fs::read(&p).map_err(|e| e.to_string())?;
    let mime = if png_size(&bytes).is_ok() {
        "image/png"
    } else if jpeg_size(&bytes).is_ok() {
        "image/jpeg"
    } else {
        webp_size(&bytes).map_err(|_| "Not a PNG, JPEG or WebP image".to_string())?;
        "image/webp"
    };
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

/// New character from an already processed sheet (the row importer builds it in the settings window).
pub fn create(app: &AppHandle, name: &str, data_url: &str, config: &Value) -> Result<String, String> {
    let png = decode_data_url(data_url)?;
    let id = new_id(name);
    let d = dir(app)?.join(&id);
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    fs::write(d.join("sheet.png"), png).map_err(|e| e.to_string())?;
    fs::write(d.join("sprite.json"), serde_json::to_string_pretty(config).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    Ok(id)
}

pub fn read_text(path: &str) -> Result<String, String> {
    let p = PathBuf::from(path);
    let meta = fs::metadata(&p).map_err(|e| e.to_string())?;
    if !meta.is_file() || meta.len() > 256 * 1024 {
        return Err("File is missing or too large".into());
    }
    fs::read_to_string(p).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Minimal RIFF/WEBP container around one chunk.
    fn riff(tag: &[u8], payload: &[u8]) -> Vec<u8> {
        let mut b = b"RIFF\0\0\0\0WEBP".to_vec();
        b.extend_from_slice(tag);
        b.extend_from_slice(&(payload.len() as u32).to_le_bytes());
        b.extend_from_slice(payload);
        b
    }
    #[test]
    fn reads_jpeg_size() {
        // SOI, APP0 (len 4), SOF0: len 17, precision 8, h=256, w=1024
        let j = [0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xC0, 0, 17, 8, 1, 0, 4, 0, 3, 0, 0, 0, 0];
        assert_eq!(jpeg_size(&j).unwrap(), (1024, 256));
        assert!(jpeg_size(b"not a jpeg at all").is_err());
    }

    #[test]
    fn reads_webp_size() {
        // Lossy: frame tag, start code, w=1024, h=256 (14 bits each)
        let lossy = riff(b"VP8 ", &[0, 0, 0, 0x9D, 0x01, 0x2A, 0x00, 0x04, 0x00, 0x01]);
        assert_eq!(webp_size(&lossy).unwrap(), (1024, 256));
        // Lossless: signature, then (w-1)=1023 | (h-1)=255<<14 as 14-bit fields
        let bits: u32 = 1023 | (255 << 14);
        let mut lossless = riff(b"VP8L", &[0x2F]);
        lossless.extend_from_slice(&bits.to_le_bytes());
        assert_eq!(webp_size(&lossless).unwrap(), (1024, 256));
        // Extended: flags + reserved, then w-1=1023 and h-1=255 as 3-byte little-endian
        let ext = riff(b"VP8X", &[0x10, 0, 0, 0, 0xFF, 0x03, 0, 0xFF, 0x00, 0]);
        assert_eq!(webp_size(&ext).unwrap(), (1024, 256));
        // RIFF but not WebP, garbage, and a truncated lossless header
        assert!(webp_size(b"RIFF\0\0\0\0WAVEfmt ").is_err());
        assert!(webp_size(b"not a webp at all, really!").is_err());
        assert!(webp_size(&riff(b"VP8L", &[0x2F, 0])).is_err());
    }

    #[test]
    fn read_image_picks_the_mime() {
        let jpeg: &[u8] = &[0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xC0, 0, 17, 8, 1, 0, 4, 0, 3, 0, 0, 0, 0];
        let webp = riff(b"VP8 ", &[0, 0, 0, 0x9D, 0x01, 0x2A, 0x00, 0x04, 0x00, 0x01]);
        // Signature, IHDR, 1×1
        let png: Vec<u8> = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, b'I', b'H', b'D', b'R', 0, 0, 0, 1, 0, 0, 0, 1].into();
        let cases: [(&str, &[u8], &str); 4] = [
            ("png", &png, "data:image/png;base64,"),
            ("jpg", jpeg, "data:image/jpeg;base64,"),
            ("webp", &webp, "data:image/webp;base64,"),
            ("webp", b"garbage", ""),
        ];
        for (ext, bytes, prefix) in cases {
            let p = std::env::temp_dir().join(format!("wanwanchan-read-image-test.{ext}"));
            fs::write(&p, bytes).unwrap();
            let r = read_image(p.to_str().unwrap());
            let _ = fs::remove_file(&p);
            if prefix.is_empty() { assert!(r.unwrap_err().contains("Not a PNG, JPEG or WebP image")); } else { assert!(r.unwrap().starts_with(prefix), "{ext}"); }
        }
    }

    #[test]
    fn rejects_non_png() {
        assert!(png_size(b"hello world, not a png at all!").is_err());
    }
    #[test]
    fn slug_is_safe() {
        assert_eq!(slug("My Cat!!"), "my-cat");
        assert_eq!(slug("../.."), "character");
        assert!(valid_id("my-cat-123") && !valid_id("../x"));
    }
}
