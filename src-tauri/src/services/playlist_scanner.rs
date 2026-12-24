use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::fs;
use std::path::Path;

const MEDIA_EXTS: &[&str] = &["mp4", "mkv", "avi", "mov", "webm", "m4v"];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistItem {
    pub path: String,
    pub file_name: String,
    pub episode_label: Option<String>,
    pub is_current: bool,
}

pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let mut ai = a.chars().peekable();
    let mut bi = b.chars().peekable();

    while let (Some(&ac), Some(&bc)) = (ai.peek(), bi.peek()) {
        if ac.is_ascii_digit() && bc.is_ascii_digit() {
            let mut an = String::new();
            while let Some(&c) = ai.peek() {
                if c.is_ascii_digit() {
                    an.push(c);
                    ai.next();
                } else {
                    break;
                }
            }
            let mut bn = String::new();
            while let Some(&c) = bi.peek() {
                if c.is_ascii_digit() {
                    bn.push(c);
                    bi.next();
                } else {
                    break;
                }
            }
            let av: u64 = an.parse().unwrap_or(0);
            let bv: u64 = bn.parse().unwrap_or(0);
            match av.cmp(&bv) {
                Ordering::Equal => continue,
                ord => return ord,
            }
        } else {
            let ac_low = ac.to_ascii_lowercase();
            let bc_low = bc.to_ascii_lowercase();
            match ac_low.cmp(&bc_low) {
                Ordering::Equal => {
                    ai.next();
                    bi.next();
                }
                ord => return ord,
            }
        }
    }
    a.len().cmp(&b.len())
}

pub fn extract_episode_label(name: &str) -> Option<String> {
    let upper = name.to_ascii_uppercase();
    let bytes = upper.as_bytes();
    for i in 0..bytes.len().saturating_sub(4) {
        if bytes[i] == b'S' && bytes[i + 1].is_ascii_digit() {
            let mut j = i + 1;
            while j < bytes.len() && bytes[j].is_ascii_digit() {
                j += 1;
            }
            if j < bytes.len() && bytes[j] == b'E' && j + 1 < bytes.len() && bytes[j + 1].is_ascii_digit() {
                let mut k = j + 1;
                while k < bytes.len() && bytes[k].is_ascii_digit() {
                    k += 1;
                }
                return Some(upper[i..k].to_string());
            }
        }
    }
    None
}

pub fn scan_sibling_episodes(current_file: &Path) -> Vec<PlaylistItem> {
    let Some(parent) = current_file.parent() else {
        return Vec::new();
    };
    let Ok(entries) = fs::read_dir(parent) else {
        return Vec::new();
    };

    let mut files: Vec<_> = entries
        .filter_map(|e| e.ok())
        .map(|e| e.path())
        .filter(|p| {
            p.is_file()
                && p.extension()
                    .and_then(|e| e.to_str())
                    .map(|ext| MEDIA_EXTS.contains(&ext.to_ascii_lowercase().as_str()))
                    .unwrap_or(false)
        })
        .collect();

    files.sort_by(|a, b| {
        let an = a.file_name().and_then(|n| n.to_str()).unwrap_or("");
        let bn = b.file_name().and_then(|n| n.to_str()).unwrap_or("");
        natural_cmp(an, bn)
    });

    let canonical_current = fs::canonicalize(current_file).unwrap_or_else(|_| current_file.to_path_buf());

    files
        .into_iter()
        .map(|p| {
            let file_name = p
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("video")
                .to_string();
            let canonical = fs::canonicalize(&p).unwrap_or_else(|_| p.clone());
            PlaylistItem {
                path: p.to_string_lossy().into_owned(),
                episode_label: extract_episode_label(&file_name),
                file_name,
                is_current: canonical == canonical_current,
            }
        })
        .collect()
}
