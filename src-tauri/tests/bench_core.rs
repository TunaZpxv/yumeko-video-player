use encoding_rs::WINDOWS_1254;
use std::path::Path;
use std::time::Instant;
use yumeko_video_player_lib::mpv::controller::MpvController;
use yumeko_video_player_lib::mpv::tracks::parse_track_list;
use yumeko_video_player_lib::services::charset::transcode_bytes_to_utf8;
use yumeko_video_player_lib::services::playlist_scanner::natural_cmp;
use yumeko_video_player_lib::services::watch_progress::compute_file_fingerprint;

#[test]
fn bench_yumeko_core_suite() {
    println!("\n=== Yumeko Video Player V2.0 — Rust Core Benchmarks ===");

    // 1. XXH3-64 Partial Fingerprint on 67 MB sf.mp4
    let sf_path = Path::new("../public/demo/sf.mp4");
    if sf_path.exists() {
        let size_bytes = std::fs::metadata(sf_path).unwrap().len();
        let iters = 100;
        let t0 = Instant::now();
        for _ in 0..iters {
            let fp = compute_file_fingerprint(sf_path).unwrap();
            std::hint::black_box(fp);
        }
        let elapsed = t0.elapsed();
        let avg_ms = elapsed.as_secs_f64() * 1000.0 / iters as f64;
        let eff_gbs = (size_bytes as f64 / 1e9) / (avg_ms / 1000.0);
        println!(
            "BENCH_XXH3_67MB: avg_ms={avg_ms:.4}, effective_gb_s={eff_gbs:.2}, file_mb={:.2}",
            size_bytes as f64 / (1024.0 * 1024.0)
        );
    }

    // 2. Windows-1254 -> UTF-8 100 KiB Turkish Subtitle Recovery
    let line = "1\n00:00:01,000 --> 00:00:03,000\nİstanbul'da güneşli bir akşamüstü: ğüşıöçĞÜŞİÖÇ\n\n";
    let mut big_text = String::with_capacity(105_000);
    while big_text.len() < 102_400 {
        big_text.push_str(line);
    }
    let (win1254_bytes, _, _) = WINDOWS_1254.encode(&big_text);
    let cp_iters = 200;
    let t1 = Instant::now();
    for _ in 0..cp_iters {
        let s = transcode_bytes_to_utf8(&win1254_bytes);
        std::hint::black_box(s);
    }
    let cp_ms = t1.elapsed().as_secs_f64() * 1000.0 / cp_iters as f64;
    let cp_mbs = (win1254_bytes.len() as f64 / (1024.0 * 1024.0)) / (cp_ms / 1000.0);
    println!("BENCH_WIN1254_100KB: avg_ms={cp_ms:.4}, throughput_mb_s={cp_mbs:.2}");

    // 3. libmpv track-list JSON parsing (1000 iterations)
    let track_json = r#"[
      {"id":1,"type":"video","codec":"hevc","default":true,"selected":true},
      {"id":1,"type":"audio","lang":"tur","title":"Turkish Dub","codec":"eac3","demux-channel-count":6,"default":true,"selected":true},
      {"id":2,"type":"audio","lang":"eng","codec":"aac","demux-channel-count":2,"default":false,"selected":false},
      {"id":1,"type":"sub","lang":"tur","title":"Full Subtitles","codec":"subrip","default":true,"forced":false,"selected":true},
      {"id":2,"type":"sub","lang":"jpn","title":"Signs","codec":"ass","default":false,"forced":true,"selected":false}
    ]"#;
    let tr_iters = 1000;
    let t2 = Instant::now();
    for _ in 0..tr_iters {
        let tracks = parse_track_list(track_json);
        std::hint::black_box(tracks);
    }
    let tr_us = t2.elapsed().as_secs_f64() * 1_000_000.0 / tr_iters as f64;
    println!("BENCH_TRACK_PARSE: avg_us={tr_us:.2}");

    // 4. Natural-sort 1,000 episode filenames
    let base_names: Vec<String> = (1..=1000)
        .rev()
        .map(|i| format!("Series.S02E{i:03}.1080p.HEVC.mkv"))
        .collect();
    let sort_iters = 50;
    let t3 = Instant::now();
    for _ in 0..sort_iters {
        let mut clone = base_names.clone();
        clone.sort_by(|a, b| natural_cmp(a, b));
        std::hint::black_box(clone);
    }
    let sort_ms = t3.elapsed().as_secs_f64() * 1000.0 / sort_iters as f64;
    println!("BENCH_NATURAL_SORT_1000: avg_ms={sort_ms:.3}");

    // 5. Headless libmpv dynamic load + init latency
    let t4 = Instant::now();
    let ctrl = MpvController::new(|_| {}).expect("libmpv init");
    let mpv_ms = t4.elapsed().as_secs_f64() * 1000.0;
    let (path, (maj, min)) = ctrl.lib_info();
    println!("BENCH_LIBMPV_INIT: init_ms={mpv_ms:.2}, version={maj}.{min}, path={path}");
}
