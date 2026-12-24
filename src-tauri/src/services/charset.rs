use crate::error::YumekoResult;
use chardetng::EncodingDetector;
use encoding_rs::WINDOWS_1254;
use std::fs;
use std::path::{Path, PathBuf};
use xxhash_rust::xxh3::xxh3_64;

/// Detects legacy subtitle encodings (especially Turkish Windows-1254) and transcodes
/// them to UTF-8 in a deterministic temp path so libass/libmpv never renders mojibake.
pub fn transcode_bytes_to_utf8(bytes: &[u8]) -> String {
    if let Ok(utf8) = std::str::from_utf8(bytes) {
        return utf8.trim_start_matches('\u{feff}').to_string();
    }

    let mut detector = EncodingDetector::new();
    detector.feed(bytes, true);
    let guessed = detector.guess(Some(b"tr"), true);

    let (decoded, _, had_errors) = guessed.decode(bytes);
    if !had_errors {
        return decoded.into_owned();
    }

    let (win1254, _, _) = WINDOWS_1254.decode(bytes);
    win1254.into_owned()
}

pub fn ensure_utf8_subtitle(path: &Path) -> YumekoResult<PathBuf> {
    let bytes = fs::read(path)?;
    if std::str::from_utf8(&bytes).is_ok() {
        return Ok(path.to_path_buf());
    }

    let utf8_text = transcode_bytes_to_utf8(&bytes);
    let hash = xxh3_64(&bytes);
    let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("srt");
    let out_dir = std::env::temp_dir().join("yumeko-subtitles");
    fs::create_dir_all(&out_dir)?;
    let out_path = out_dir.join(format!("{hash:016x}.{ext}"));
    fs::write(&out_path, utf8_text.as_bytes())?;
    Ok(out_path)
}
