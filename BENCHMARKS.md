# Yumeko Video Player V2.0 — Reproducible Benchmarks

All benchmarks were executed on **macOS 27.0.1 (Apple Silicon ARM64)** with `rustc 1.100.1` (`--release`), `Node.js v26.15.1`, and `libmpv 0.42.0`.

## How to Run

### 1. Rust Core Benchmarks
```bash
cd src-tauri
cargo test --release --test bench_core -- --nocapture
```

### 2. Frontend & Bundle Benchmarks
```bash
npm run build
node benchmarks/bench-frontend.mjs
```

## Measured Results

### Rust Native Core (`--release`)
| Metric | Result | Notes |
| :--- | :--- | :--- |
| `XXH3-64` Partial Fingerprint (`66.69 MiB` `sf.mp4`) | **`0.0282 ms`** | `2,475.47 GB/s` effective throughput (3× 64 KiB slices + file size) |
| `Windows-1254 → UTF-8` (`100 KiB` Turkish `.srt`) | **`2.4635 ms`** | `32.45 MB/s` using `chardetng` + `encoding_rs` |
| `libmpv` `track-list` JSON Parse | **`1.57 µs`** | Multi-audio + multi-subtitle deserialization & Turkish/EN badge mapping |
| Natural Episode Sort (`1,000` files) | **`0.084 ms`** | Numeric-aware `S02Exxx` sorting |
| Headless `libmpv` Dynamic Load + Init | **`125.31 ms`** | `libloading` load of `/opt/homebrew/lib/libmpv.2.dylib` (API `2.6`) |

### Frontend & Web Engine (`Node v26.15.1` / Vite `6.4.6`)
| Metric | Result | Notes |
| :--- | :--- | :--- |
| 10,000-Cue `.srt` Parse | **`1.60 ms`** | Full cue array construction |
| Binary-Search Cue Lookup (`100,000` queries) | **`0.040 µs / lookup`** | Zero-stutter O(log n) subtitle sync |
| `Windows-1254` `100 KiB` Decode | **`0.102 ms`** | Browser `TextDecoder('windows-1254')` |
| Production JS Bundle | **`363.52 kB` (`105.85 kB` gzip)** | Full React 19 + Zustand + Dual Engines + UI |
| Production CSS Bundle | **`55.51 kB` (`9.77 kB` gzip)** | Tailwind CSS v4 |
