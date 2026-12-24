use encoding_rs::WINDOWS_1254;
use std::fs;
use std::path::PathBuf;
use yumeko_video_player_lib::mpv::controller::MpvController;
use yumeko_video_player_lib::mpv::ffi::MpvLibrary;
use yumeko_video_player_lib::mpv::tracks::{classify_chapter_kind, parse_track_list};
use yumeko_video_player_lib::services::charset::transcode_bytes_to_utf8;
use yumeko_video_player_lib::services::playlist_scanner::{extract_episode_label, natural_cmp};
use yumeko_video_player_lib::services::watch_progress::compute_file_fingerprint;

#[test]
fn test_dynamic_libmpv_loads_and_initializes_headless() {
    let lib = MpvLibrary::load().expect("libmpv should load from Homebrew or system path");
    let (maj, min) = lib.version_tuple();
    assert!(maj >= 2, "Expected libmpv client API >= 2.x, got {maj}.{min}");

    let controller = MpvController::new(|_ev| {}).expect("MpvController should initialize cleanly");
    controller
        .set_property_f64("volume", 85.0)
        .expect("Should set volume property");
    let vol = controller
        .get_property_string("volume")
        .expect("Should read volume property");
    assert!(vol.starts_with("85"), "Expected volume ~85, got {vol}");
}

#[test]
fn test_track_list_parsing_with_turkish_labels() {
    let sample = r#"[
      {"id":1,"type":"video","codec":"hevc","default":true,"selected":true},
      {"id":1,"type":"audio","lang":"tur","title":"Türkçe Dublaj","codec":"eac3","demux-channel-count":6,"default":true,"selected":true},
      {"id":2,"type":"audio","lang":"eng","codec":"aac","demux-channel-count":2,"default":false,"selected":false},
      {"id":1,"type":"sub","lang":"tur","title":"Tam Altyazı","codec":"subrip","default":true,"forced":false,"selected":true},
      {"id":2,"type":"sub","lang":"tur","title":"Tabelalar","codec":"ass","default":false,"forced":true,"selected":false}
    ]"#;

    let tracks = parse_track_list(sample);
    assert_eq!(tracks.len(), 5);
    assert_eq!(tracks[1].lang_label, "Türkçe");
    assert_eq!(tracks[1].codec_badge.as_deref(), Some("E-AC-3 5.1"));
    assert_eq!(tracks[2].lang_label, "İngilizce");
    assert_eq!(tracks[3].codec_badge.as_deref(), Some("SRT"));
    assert!(tracks[4].is_forced);
    assert_eq!(tracks[4].codec_badge.as_deref(), Some("ASS"));
}

#[test]
fn test_xxh3_fingerprint_invariant_on_copy_and_rename() {
    let tmp = std::env::temp_dir().join("yumeko-fp-test");
    fs::create_dir_all(&tmp).unwrap();
    let p1 = tmp.join("original-movie.mkv");
    let p2 = tmp.join("renamed-folder-movie.mkv");

    // 256 KiB synthetic payload
    let data: Vec<u8> = (0..262_144).map(|i| (i % 251) as u8).collect();
    fs::write(&p1, &data).unwrap();
    fs::copy(&p1, &p2).unwrap();

    let fp1 = compute_file_fingerprint(&p1).unwrap();
    let fp2 = compute_file_fingerprint(&p2).unwrap();
    assert_eq!(fp1, fp2);
    assert!(fp1.starts_with("xxh3:"));

    let _ = fs::remove_dir_all(&tmp);
}

#[test]
fn test_windows_1254_turkish_subtitle_transcoding() {
    let original = "1\n00:00:01,000 --> 00:00:04,000\nİstanbul'da güneşli bir akşamüstü: ğüşıöçĞÜŞİÖÇ\n";
    let (encoded, _, had_err) = WINDOWS_1254.encode(original);
    assert!(!had_err);
    assert!(std::str::from_utf8(&encoded).is_err(), "Windows-1254 bytes should not be valid UTF-8");

    let recovered = transcode_bytes_to_utf8(&encoded);
    assert_eq!(recovered, original);
}

#[test]
fn test_natural_sort_and_chapter_classification() {
    let mut names = vec![
        "Show.S01E10.mkv",
        "Show.S01E02.mkv",
        "Show.S01E01.mkv",
        "Show.S01E12.mkv",
    ];
    names.sort_by(|a, b| natural_cmp(a, b));
    assert_eq!(
        names,
        vec![
            "Show.S01E01.mkv",
            "Show.S01E02.mkv",
            "Show.S01E10.mkv",
            "Show.S01E12.mkv",
        ]
    );
    assert_eq!(extract_episode_label("Dark.S02E05.1080p.mkv").as_deref(), Some("S02E05"));

    assert_eq!(classify_chapter_kind("Opening Credits"), "intro");
    assert_eq!(classify_chapter_kind("OP 1"), "intro");
    assert_eq!(classify_chapter_kind("Ending Theme"), "credits");
    assert_eq!(classify_chapter_kind("Chapter 3: The Forest"), "content");
    let _ = PathBuf::from("unused");
}
