# Yumeko Video Player V2.0 — Architecture Guide

## 1. Dual-Runtime `PlayerEngine` Abstraction
All UI components talk exclusively to `PlayerEngine` (`src/engines/types.ts`):
- **`TauriMpvEngine` (`src/engines/tauriMpvEngine.ts`)**: Used on macOS, Windows, and Linux desktop builds. Streams telemetry over Tauri v2 `Channel<EngineEvent>` with zero polling.
- **`WebMediaEngine` (`src/engines/webMediaEngine.ts`)**: Used in browsers and embedded inside `YumekoVP` on Android. Implements Web Audio API Night Mode DSP (`DynamicsCompressorNode` + `1.8kHz` peaking EQ), `File.slice` fingerprinting, cumulative seek guarding, and 0ms sprite preview integration.

## 2. YouTube-Style View Modes
- **`inline` (Small Screen):** Framed `16:9` player with metadata, chapter cards, and library below.
- **`fullscreen` (`F` key):** Full-viewport `100vw × 100dvh` cinema playback; `F` or `Escape` returns smoothly to `inline`.
- **`mini` (Swipe-Down / `I` key):** Collapses playback into a draggable corner Mini-Player (and triggers `YumekoAndroid.enterPip()` on Android).

## 3. Native Rust Core & GPU Surface (`src-tauri/`)
- **`mpv/ffi.rs`**: Loads `libmpv` dynamically via `libloading` (`MPV_DYLIB_PATH`, `@executable_path/../Frameworks/libmpv.2.dylib`, Homebrew, system paths) for LGPLv2.1+ compliance.
- **`mpv/controller.rs`**: Runs an isolated `mpv_wait_event` thread observing `time-pos`, `duration`, `track-list`, `chapter-list`, `hwdec-current`, and `sub-delay`.
- **`compositor/macos_layer.m` & `macos.rs`**: Attaches a `CAOpenGLLayer` beneath the transparent `WKWebView`, renders `mpv_render_context` directly to the FBO, auto-hides macOS Traffic Lights during idle playback, and manages `IOPMAssertion` display sleep inhibition.
- **`services/`**:
  - `watch_progress.rs`: `XXH3-64` partial file fingerprint (head/mid/tail 64 KiB + size).
  - `charset.rs`: `chardetng` + `encoding_rs` automatic `Windows-1254` → `UTF-8` transcoding.
  - `thumbnail_worker.rs`: 64-entry LRU `ffmpeg` keyframe thumbnail cache.
  - `playlist_scanner.rs`: Natural alphanumeric episode sorting (`S01E02` < `S01E10`).
