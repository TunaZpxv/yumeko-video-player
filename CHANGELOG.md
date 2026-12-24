# Changelog

## [2.0.0] - 2026-12-24
### Added
- **Dual-Runtime Engine:** Native `Tauri v2 + libmpv` desktop engine and full-featured `WebMediaEngine` for browsers & Android WebView embedding (`?vaultStream=`).
- **YouTube-Style Display Modes:** Seamless `Inline Small Screen` ↔ `Fullscreen (F)` transitions plus `Swipe-Down` to Mini-Player / Android PiP.
- **0ms Sprite Hover Thumbnails & Cumulative Seeking:** Instant timeline frame previews, buffered progress bar, and zero-snap-back seeking.
- **Audio, Subtitles & DSP:** Two-column glassmorphic menu (Bottom Sheet on mobile), Dual Subtitles, `±50ms` live sync, `Windows-1254` Turkish recovery, Night Mode DSP, Video EQ, and live Stats for Nerds (`FPS` / `Buffer`).
- **Reproducible Benchmarks:** Rust `--release` and Node/Vite benchmark suites in `BENCHMARKS.md`.

### Removed
- Removed Ambient Mode from UI and GPU compositor for maximum OLED black-level contrast and zero background GPU overhead.
