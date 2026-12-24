# Contributing to Yumeko Video Player V2.0

Thank you for helping make Yumeko Video Player V2.0 better!

## Architecture Overview
- `src/engines/`: Dual-runtime `PlayerEngine` abstraction (`tauriMpvEngine.ts` and `webMediaEngine.ts`). Every UI feature should work across both runtimes cleanly.
- `src-tauri/src/mpv/`: Safe dynamic `libmpv` FFI wrapper (`ffi.rs`, `controller.rs`, `tracks.rs`).
- `src-tauri/src/compositor/`: Cross-platform GPU surface host and GLSL Ambient Mode pipeline (`gl_pipeline.rs`, `macos_layer.m`, `macos.rs`, `windows.rs`, `linux.rs`).
- `src-tauri/src/services/`: `XXH3` watch progress (`watch_progress.rs`), `Windows-1254` subtitle recovery (`charset.rs`), keyframe thumbnails (`thumbnail_worker.rs`), and natural-sort episode scanner (`playlist_scanner.rs`).

## Running Checks Before Opening a PR
```bash
npm run typecheck
npm test
npm run build
cd src-tauri && cargo test
```
