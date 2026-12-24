use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MediaTrack {
    pub id: i64,
    pub track_type: String, // "audio" | "sub" | "video"
    pub lang_code: Option<String>,
    pub lang_label: String,
    pub title: Option<String>,
    pub codec_badge: Option<String>,
    pub channels: Option<String>,
    pub is_default: bool,
    pub is_forced: bool,
    pub is_external: bool,
    pub is_selected: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ChapterItem {
    pub id: usize,
    pub title: String,
    pub start_sec: f64,
    pub end_sec: f64,
    pub kind: String, // "intro" | "credits" | "content"
}

#[derive(Debug, Deserialize)]
struct RawMpvTrack {
    id: i64,
    #[serde(rename = "type")]
    track_type: String,
    lang: Option<String>,
    title: Option<String>,
    codec: Option<String>,
    #[serde(rename = "demux-channel-count")]
    channels: Option<i64>,
    default: Option<bool>,
    forced: Option<bool>,
    external: Option<bool>,
    selected: Option<bool>,
}

#[derive(Debug, Deserialize)]
struct RawMpvChapter {
    title: Option<String>,
    time: f64,
}

pub fn localize_language_code(code: Option<&str>) -> String {
    let Some(raw) = code else {
        return "Bilinmeyen Dil".to_string();
    };
    let norm = raw.trim().to_ascii_lowercase();
    match norm.as_str() {
        "tr" | "tur" => "Türkçe".to_string(),
        "en" | "eng" | "en-us" | "en-gb" => "İngilizce".to_string(),
        "ja" | "jpn" => "Japonca".to_string(),
        "de" | "deu" | "ger" => "Almanca".to_string(),
        "fr" | "fra" | "fre" => "Fransızca".to_string(),
        "es" | "spa" => "İspanyolca".to_string(),
        "it" | "ita" => "İtalyanca".to_string(),
        "ko" | "kor" => "Korece".to_string(),
        "ru" | "rus" => "Rusça".to_string(),
        "ar" | "ara" => "Arapça".to_string(),
        "pt" | "por" | "pt-br" => "Portekizce".to_string(),
        "zh" | "zho" | "chi" => "Çince".to_string(),
        "und" | "" => "Tanımsız".to_string(),
        other => other.to_ascii_uppercase(),
    }
}

pub fn format_codec_badge(codec: Option<&str>, channels: Option<i64>) -> Option<String> {
    let c = codec.map(|s| s.to_ascii_lowercase());
    let base = match c.as_deref() {
        Some("eac3") => Some("E-AC-3".to_string()),
        Some("ac3") => Some("AC-3".to_string()),
        Some("truehd") => Some("TrueHD".to_string()),
        Some("dts") | Some("dca") => Some("DTS".to_string()),
        Some("aac") => Some("AAC".to_string()),
        Some("opus") => Some("Opus".to_string()),
        Some("flac") => Some("FLAC".to_string()),
        Some("subrip") | Some("srt") => Some("SRT".to_string()),
        Some("ass") | Some("ssa") => Some("ASS".to_string()),
        Some("webvtt") | Some("vtt") => Some("VTT".to_string()),
        Some("hdmv_pgs_subtitle") => Some("PGS".to_string()),
        Some("dvd_subtitle") => Some("VobSub".to_string()),
        Some("hevc") | Some("h265") => Some("HEVC".to_string()),
        Some("h264") | Some("avc") => Some("H.264".to_string()),
        Some("av1") => Some("AV1".to_string()),
        Some(other) => Some(other.to_ascii_uppercase()),
        None => None,
    };

    match (base, channels) {
        (Some(b), Some(ch)) if ch > 0 => {
            let layout = match ch {
                1 => "1.0",
                2 => "2.0",
                6 => "5.1",
                8 => "7.1",
                _ => "",
            };
            if layout.is_empty() {
                Some(b)
            } else {
                Some(format!("{b} {layout}"))
            }
        }
        (b, _) => b,
    }
}

pub fn parse_track_list(json_str: &str) -> Vec<MediaTrack> {
    let raw: Vec<RawMpvTrack> = serde_json::from_str(json_str).unwrap_or_default();
    raw.into_iter()
        .map(|t| {
            let channels = t.channels.map(|ch| match ch {
                1 => "1.0".to_string(),
                2 => "2.0".to_string(),
                6 => "5.1".to_string(),
                8 => "7.1".to_string(),
                n => format!("{n}ch"),
            });
            MediaTrack {
                id: t.id,
                track_type: t.track_type,
                lang_label: localize_language_code(t.lang.as_deref()),
                lang_code: t.lang,
                title: t.title,
                codec_badge: format_codec_badge(t.codec.as_deref(), t.channels),
                channels,
                is_default: t.default.unwrap_or(false),
                is_forced: t.forced.unwrap_or(false),
                is_external: t.external.unwrap_or(false),
                is_selected: t.selected.unwrap_or(false),
            }
        })
        .collect()
}

pub fn classify_chapter_kind(title: &str) -> &'static str {
    let lower = title.to_ascii_lowercase();
    let tokens: Vec<&str> = lower
        .split(|c: char| !c.is_alphanumeric())
        .filter(|s| !s.is_empty())
        .collect();

    if tokens
        .iter()
        .any(|t| matches!(*t, "intro" | "opening" | "op" | "recap" | "jenerik"))
    {
        return "intro";
    }
    if tokens
        .iter()
        .any(|t| matches!(*t, "ending" | "ed" | "credits" | "outro" | "kapanis"))
    {
        return "credits";
    }
    "content"
}

pub fn parse_chapter_list(json_str: &str, duration_sec: f64) -> Vec<ChapterItem> {
    let raw: Vec<RawMpvChapter> = serde_json::from_str(json_str).unwrap_or_default();
    let len = raw.len();
    raw.iter()
        .enumerate()
        .map(|(idx, ch)| {
            let title = ch
                .title
                .clone()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| format!("Bölüm {}", idx + 1));
            let end_sec = if idx + 1 < len {
                raw[idx + 1].time
            } else {
                duration_sec.max(ch.time)
            };
            ChapterItem {
                id: idx + 1,
                kind: classify_chapter_kind(&title).to_string(),
                title,
                start_sec: ch.time.max(0.0),
                end_sec: end_sec.max(ch.time),
            }
        })
        .collect()
}
