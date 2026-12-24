use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use lru::LruCache;
use parking_lot::Mutex;
use std::num::NonZeroUsize;
use std::path::Path;
use std::process::Command;

pub struct ThumbnailWorker {
    cache: Mutex<LruCache<(String, u64), String>>,
}

impl ThumbnailWorker {
    pub fn new() -> Self {
        Self {
            cache: Mutex::new(LruCache::new(NonZeroUsize::new(64).unwrap())),
        }
    }

    pub fn get_thumbnail(&self, path: &Path, timestamp_sec: f64) -> Option<String> {
        let bucket = (timestamp_sec.max(0.0) / 2.0).floor() as u64 * 2;
        let key = (path.to_string_lossy().into_owned(), bucket);

        if let Some(hit) = self.cache.lock().get(&key).cloned() {
            return Some(hit);
        }

        let output = Command::new("ffmpeg")
            .args([
                "-v",
                "error",
                "-ss",
                &format!("{bucket}"),
                "-i",
                path.to_str()?,
                "-frames:v",
                "1",
                "-vf",
                "scale=240:-2",
                "-q:v",
                "6",
                "-f",
                "image2pipe",
                "-vcodec",
                "mjpeg",
                "-",
            ])
            .output()
            .ok()?;

        if !output.status.success() || output.stdout.is_empty() {
            return None;
        }

        let data_url = format!("data:image/jpeg;base64,{}", BASE64.encode(&output.stdout));
        self.cache.lock().put(key, data_url.clone());
        Some(data_url)
    }
}
