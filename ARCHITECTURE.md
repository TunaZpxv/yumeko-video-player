# Yumeko Video Player V2.0 — Architecture Guide

## 1. Dual-Runtime `PlayerEngine` Abstraction
All UI components talk exclusively to `PlayerEngine` (`src/engines/types.ts`):
- **`TauriMpvEngine` (`src/engines/tauriMpvEngine.ts`)**: Used on macOS, Windows, and Linux desktop builds. Streams telemetry over Tauri v2 `Channel<EngineEvent>` with zero polling.
- **`WebMediaEngine` (`src/engines/webMediaEngine.ts`)**: Used in browsers and as a graceful fallback. Implements Web Audio API Night Mode DSP (`DynamicsCompressorNode` + `1.8kHz` peaking EQ), `File.slice` fingerprinting, cumulative seek guarding, and `64×36` Temporal-EMA Ambient Mode.

## 2. Native Rust Core & GPU Compositor (`src-tauri/`)
- **`mpv/ffi.rs`**: Loads `libmpv` dynamically via `libloading` (`MPV_DYLIB_PATH`, `@executable_path/../Frameworks/libmpv.2.dylib`, Homebrew, system paths) for LGPLv2.1+ compliance.
- **`mpv/controller.rs`**: Runs an isolated `mpv_wait_event` thread observing `time-pos`, `duration`, `track-list`, `chapter-list`, `hwdec-current`, and `sub-delay`.
- **`compositor/gl_pipeline.rs` & `macos_layer.m`**: Renders `mpv_render_context` into an offscreen FBO, downsamples to `64×36` every 3rd frame for Dual-Kawase blur + OKLab luminance clamping + Temporal EMA, and composites behind a transparent `WKWebView` with auto-hiding macOS Traffic Lights and `IOPMAssertion` sleep inhibition.
- **`services/`**:
  - `watch_progress.rs`: `XXH3-64` partial file fingerprint (head/mid/tail 64 KiB + size).
  - `charset.rs`: `chardetng` + `encoding_rs` automatic `Windows-1254` → `UTF-8` transcoding.
  - `thumbnail_worker.rs`: 64-entry LRU `ffmpeg` keyframe thumbnail cache.
  - `playlist_scanner.rs`: Natural alphanumeric episode sorting (`S01E02` < `S01E10`).
