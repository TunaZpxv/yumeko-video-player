<div align="center">

<img src="docs/logo.png" alt="Yumeko Video Player Logo" width="140" />

# Yumeko Video Player V2.0

**High-Performance Cross-Platform Desktop & Responsive Web Cinema Player**  
Built with **Tauri v2 • Rust • `libmpv` • React 19 • Tailwind CSS v4**

[![License: MIT](https://img.shields.io/badge/License-MIT-E50914.svg)](LICENSE)
[![Release v2.0.0](https://img.shields.io/badge/Release-v2.0.0-brightgreen.svg)](https://github.com/TunaZpxv/yumeko-video-player/releases)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB.svg)](https://v2.tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-1.100+-orange.svg)](https://www.rust-lang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)

</div>

---

## Overview

**Yumeko Video Player V2.0** is an open-source, ultra-low-overhead video player designed with a **dual-runtime engine** (`PlayerEngine`):

- **Native Desktop (macOS Apple Silicon & Intel, Windows, Linux):** Dynamically loads `libmpv` (`vo=libmpv`, `hwdec=auto-safe`: VideoToolbox / D3D11VA / VAAPI) inside an OpenGL/Metal/Wayland surface layered beneath a transparent Tauri v2 WebView.
- **Responsive Web & Mobile Embed:** Runs natively in any browser—or embedded inside [**YumekoVP**](https://github.com/TunaZpxv/YumekoVP) on Android—via HTML5 `<video>` + Web Audio API DSP.

---

## Key Features

- **YouTube-Style Display Modes:**
  - **Inline Small Screen (`inline`, default):** Framed `16:9` widescreen stage with chapter cards and library directly below.
  - **Fullscreen (`F` key / double-click / button):** Expands smoothly to `100vw × 100dvh`; pressing `F` or `Escape` returns cleanly to Inline Small Screen.
  - **Swipe-Down to Mini-Player / PiP (`mini`):** Dragging/swiping down on the inline stage (or pressing `I`) collapses playback into a floating Mini-Player (and triggers native Android OS Picture-in-Picture when embedded in `YumekoVP`).
- **Zero-Rerender Timeline & 0ms Sprite Scrubbing:** `requestAnimationFrame` + CSS `scaleX` progress bar (0 React re-renders during playback), cumulative `±10s` seeking without snap-back, buffered range track, chapter notches, and instant tiled sprite previews.
- **Quality Selector (`Auto` + Resolution Tiers):** Automatic bandwidth/resolution selection (`Auto`) plus manual `2160p / 1080p / 720p / 480p / 360p` selection across Desktop, Web, and Android.
- **Embedded & External Dubs + Dual Subtitles:** Two-column glassmorphic **Audio & Subtitles** menu (tabbed Bottom Sheet on `< 768px` mobile), zero-latency `aid`/`sid` switching, **External Dub / Audio Track** import (`.mp3 / .m4a / .aac / .wav`), **Dual Subtitles**, `±50ms` live sync, and automatic **`Windows-1254` → `UTF-8`** Turkish charset recovery.
- **Minimal-by-Default Configuration (`src/config/playerConfig.ts`):** Clean, distraction-free player HUD out of the box; optional telemetry overlays (`Stats for Nerds`, `Video EQ`, header shortcuts) are disabled by default and toggleable via config.
- **XXH3-64 Smart Resume:** Identifies files by partial head/mid/tail `XXH3-64` fingerprint so progress and track selections persist even if files are moved or renamed.

---

## Benchmarks (Apple Silicon M-Series, Release Build)

Measured directly on macOS ARM64 (`--release`) via [`src-tauri/tests/bench_core.rs`](src-tauri/tests/bench_core.rs) and [`benchmarks/bench-frontend.mjs`](benchmarks/bench-frontend.mjs). Full methodology in [BENCHMARKS.md](BENCHMARKS.md).

| Benchmark | Workload | Measured Result |
| :--- | :--- | :--- |
| **XXH3-64 Partial Fingerprint** | `66.69 MiB` 1080p60 MP4 (`sf.mp4`) | **`0.0282 ms`** (`2,475.47 GB/s` effective) |
| **libmpv Dynamic Load & Init** | `libmpv.2.dylib` (API `2.6`) | **`125.31 ms`** |
| **`track-list` JSON Parse (Rust)** | Multi-audio + multi-sub payload | **`1.57 µs`** |
| **Natural Episode Sort (Rust)** | `1,000` `S02Exxx` filenames | **`0.084 ms`** |
| **`Windows-1254` → `UTF-8` (Rust)** | `100 KiB` Turkish `.srt` buffer | **`2.46 ms`** (`32.45 MB/s`) |
| **10,000-Cue `.srt` Parse (JS)** | Full 10K subtitle cues | **`1.60 ms`** |
| **Binary-Search Cue Lookup (JS)** | `100,000` active cue queries | **`0.040 µs / lookup`** |
| **Production Web Bundle** | Vite + React 19 + Tailwind v4 | **`105.85 kB`** JS gzip / **`9.77 kB`** CSS gzip |

---

## Architecture

```mermaid
flowchart TB
    UI["React 19 + Tailwind CSS v4 (Inline / Fullscreen / Swipe-Down Mini)"]
    Engine["Unified PlayerEngine Interface"]
    Tauri["TauriMpvEngine (IPC + Channel Telemetry)"]
    Web["WebMediaEngine (HTML5 Video + Web Audio DSP)"]
    Core["Rust Core + Dynamic libmpv (VideoToolbox / D3D11VA / VAAPI)"]

    UI --> Engine
    Engine --> Tauri --> Core
    Engine --> Web
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for full details.

---

## Quick Start

### Web Mode
```bash
npm install
npm run dev
```

### Desktop Mode (Tauri v2 + `libmpv`)
```bash
# macOS / Linux:
./scripts/setup-libmpv.sh

# Windows:
.\scripts\setup-libmpv.ps1

# Launch Desktop App:
npm run tauri dev
```

### Tests & Benchmarks
```bash
npm run typecheck && npm test && npm run build
node benchmarks/bench-frontend.mjs
cd src-tauri && cargo test && cargo test --release --test bench_core -- --nocapture
```

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` / `K` | Play / Pause *(Hold: `2.0x` temporary speed)* |
| `F` / Double-Click | Toggle Inline Small Screen ↔ Fullscreen |
| `I` | Collapse to Mini-Player / PiP |
| `P` | System Picture-in-Picture |
| `←` / `→` | Seek `±5s` |
| `J` / `L` | Seek `±10s` (cumulative) |
| `↑` / `↓` | Volume (`0% – 150%`) |
| `M` | Mute / Unmute |
| `C` / `V` | Toggle Subtitles / Cycle Subtitles |
| `B` | Cycle Audio / Dub Track |
| `N` | Toggle Night Mode DSP |
| `Z` / `X` | Subtitle Sync (`-50ms` / `+50ms`) |
| `[` / `]` | Playback Speed (`0.25x – 4.0x`) |
| `,` / `.` | Frame Step Backward / Forward |
| `S` | Clean PNG Frame Capture |
| `?` | Keyboard Shortcuts Modal |

---

## Companion Android App

Looking for an encrypted mobile video vault powered by **Yumeko Video Player V2.0**?  
Check out [**YumekoVP**](https://github.com/TunaZpxv/YumekoVP) — an open-source Android app with PIN lock, Seekable Chunked AES-256-GCM storage, and embedded Yumeko Player playback.

---

## License

Application source code is licensed under the **MIT License** ([LICENSE](LICENSE)).  
See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for `libmpv` and `FFmpeg` LGPLv2.1+ dynamic linking details.
