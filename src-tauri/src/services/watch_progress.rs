use crate::error::YumekoResult;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use xxhash_rust::xxh3::xxh3_64;

const CHUNK_SIZE: usize = 64 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WatchHistoryEntry {
    pub fingerprint: String,
    pub file_name: String,
    pub file_path: String,
    pub position_sec: f64,
    pub duration_sec: f64,
    pub aid: Option<i64>,
    pub sid: Option<i64>,
    pub secondary_sid: Option<i64>,
    pub sub_delay_sec: f64,
    pub night_mode: bool,
    pub updated_at: u64,
    pub completed: bool,
}

/// Computes a fast (<0.3ms) XXH3-64 fingerprint from the first, middle, and last 64 KiB
/// plus total file size. Renaming or moving the file preserves resume progress.
pub fn compute_file_fingerprint(path: &Path) -> YumekoResult<String> {
    let mut file = File::open(path)?;
    let len = file.metadata()?.len();

    let mut buffer = Vec::with_capacity(CHUNK_SIZE * 3 + 8);
    buffer.extend_from_slice(&len.to_le_bytes());

    let mut chunk = vec![0_u8; CHUNK_SIZE];

    // Head 64 KiB
    let n1 = file.read(&mut chunk)?;
    buffer.extend_from_slice(&chunk[..n1]);

    // Middle 64 KiB
    if len > CHUNK_SIZE as u64 {
        let mid_offset = (len / 2).saturating_sub((CHUNK_SIZE / 2) as u64);
        file.seek(SeekFrom::Start(mid_offset))?;
        let n2 = file.read(&mut chunk)?;
        buffer.extend_from_slice(&chunk[..n2]);
    }

    // Tail 64 KiB
    if len > (CHUNK_SIZE * 2) as u64 {
        let tail_offset = len.saturating_sub(CHUNK_SIZE as u64);
        file.seek(SeekFrom::Start(tail_offset))?;
        let n3 = file.read(&mut chunk)?;
        buffer.extend_from_slice(&chunk[..n3]);
    }

    let hash = xxh3_64(&buffer);
    Ok(format!("xxh3:{hash:016x}"))
}

pub struct WatchProgressStore {
    store_path: PathBuf,
}

impl WatchProgressStore {
    pub fn new(app_data_dir: &Path) -> YumekoResult<Self> {
        fs::create_dir_all(app_data_dir)?;
        Ok(Self {
            store_path: app_data_dir.join("watch_history.json"),
        })
    }

    pub fn load_all(&self) -> Vec<WatchHistoryEntry> {
        let Ok(raw) = fs::read_to_string(&self.store_path) else {
            return Vec::new();
        };
        let mut entries: Vec<WatchHistoryEntry> = serde_json::from_str(&raw).unwrap_or_default();
        entries.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        entries
    }

    pub fn upsert(&self, mut entry: WatchHistoryEntry) -> YumekoResult<()> {
        if entry.duration_sec > 0.0 && entry.position_sec / entry.duration_sec >= 0.95 {
            entry.completed = true;
        }
        let mut entries = self.load_all();
        entries.retain(|e| e.fingerprint != entry.fingerprint);
        entries.insert(0, entry);
        entries.truncate(50);

        let tmp = self.store_path.with_extension("json.tmp");
        let payload = serde_json::to_string_pretty(&entries)?;
        fs::write(&tmp, payload)?;
        fs::rename(tmp, &self.store_path)?;
        Ok(())
    }

    pub fn remove(&self, fingerprint: &str) -> YumekoResult<()> {
        let mut entries = self.load_all();
        entries.retain(|e| e.fingerprint != fingerprint);
        let tmp = self.store_path.with_extension("json.tmp");
        let payload = serde_json::to_string_pretty(&entries)?;
        fs::write(&tmp, payload)?;
        fs::rename(tmp, &self.store_path)?;
        Ok(())
    }
}
