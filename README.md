<div align="center">
  <img src="docs/logo.png" alt="Yumeko Video Player Logo" width="128" height="128" />
  <h1>Yumeko Video Player V2.0</h1>
  <p><strong>Mobile-first, ultra-fast open-source Web Video Player with finger gestures, rich configuration, external dubbing, and dual subtitles.</strong></p>
</div>

---

## Key Features

- **Mobile-First & Zero-Crowding UI:**
  - Clean top overlay bar (`Back`, `Lock Screen`, `Audio & Subtitles`, `Settings`) with generous `44×44px` touch targets.
  - Centered transport controls (`-10s`, `Play/Pause`, `+10s`) on mobile and spacious 2-element bottom bar (`Timestamp`, `PiP / Fullscreen`).
  - Bottom-sheet menus (`Settings`, `Quality`, `Speed`, `Audio & Subtitles`) with `48px+` touch rows.
- **Full Finger / Touch Gestures:**
  - **Single Tap:** Toggle HUD visibility cleanly.
  - **Double-Tap Left / Right:** Cumulative `-10s` / `+10s` seek with animated ripple.
  - **Vertical Swipe (Left Half):** Smooth screen brightness (`30%–150%`).
  - **Vertical Swipe (Right Half):** Smooth volume control (`0%–150%` boost).
  - **Horizontal Swipe:** Live timeline scrubbing with target timestamp preview.
  - **Long-Press (350ms):** Temporary `2.0x` playback speed; release to restore.
  - **Swipe-Down (Inline mode):** Dock into Mini-Player / System PiP.
- **Quality, External Dubbing & Dual Subtitles:**
  - `Auto` + resolution tier selector, `.mp3/.m4a/.aac/.wav` external dubbing tracks with automatic drift sync, and `.srt/.ass/.vtt` dual subtitles with Turkish `Windows-1254` recovery and `±50ms` live sync.
  - Web Audio **Night Mode** (dynamics compressor + `1.8 kHz` dialogue clarity filter).
- **Android Companion App:** Embedded inside [YumekoVP](https://github.com/TunaZpxv/YumekoVP) for encrypted private vault playback.

---

## Configuration (`YumekoPlayerConfig`)

Configure the player cleanly via [`src/config/playerConfig.ts`](src/config/playerConfig.ts), `window.YUMEKO_CONFIG`, or URL query parameters:

| Option | Default | Query Override | Description |
| :--- | :--- | :--- | :--- |
| `accentColor` | `'#E50914'` | `?accent=%233B82F6` | Primary UI accent color |
| `hudAutoHideMs` | `3200` | — | HUD inactivity auto-hide timeout (ms) |
| `embedMode` | `'auto'` | `?embed=1` | Full-viewport embed mode (auto when `?src=` / `?vaultStream=` is set) |
| `autoplay` | `true` | `?autoplay=0` | Auto-start playback when media loads |
| `seekStepSec` | `10` | `?seekStep=15` | Double-tap & keyboard seek step (seconds) |
| `defaultVolume` | `100` | — | Initial volume (`0–150`) |
| `maxVolumeBoost` | `150` | — | Maximum volume boost percentage |
| `defaultSpeed` | `1.0` | — | Initial playback speed |
| `longPressSpeed` | `2.0` | — | Speed while holding finger / Space |
| `enableTouchGestures` | `true` | `?gestures=0` | Master switch for finger gestures |
| `enableSwipeBrightness` | `true` | — | Left-side vertical swipe brightness |
| `enableSwipeVolume` | `true` | — | Right-side vertical swipe volume |
| `enableSwipeSeek` | `true` | — | Horizontal swipe scrubbing |
| `showScreenLock` | `true` | `?lock=0` | Mobile screen lock button |
| `enableStatsForNerds` | `false` | `?stats=1` | Optional telemetry overlay |
| `enableVideoEq` | `false` | `?eq=1` | Optional Video EQ popover |

---

## Quick Start

```bash
npm install
npm run dev       # Start local dev server
npm run typecheck # TypeScript check
npm test          # Run Vitest unit tests
npm run build     # Build production web bundle (dist/)
```

## License

MIT
