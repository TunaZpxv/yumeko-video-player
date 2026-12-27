<div align="center">
  <img src="logo.png" alt="Yumeko Video Player Logo" width="128" height="128" />
  <h1>Yumeko Video Player V2</h1>
  <p><strong>Ultra-fast, mobile-first dark HTML5 Web Video Player — embeddable on any website in 2 lines via free CDN.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/CDN%20SDK-2.4%20KB%20(1%20KB%20gzip)-E50914?style=for-the-badge" alt="CDN Size" />
    <img src="https://img.shields.io/badge/Mobile--First-Touch%20Gestures-1F1F1F?style=for-the-badge" alt="Mobile First" />
    <img src="https://img.shields.io/badge/Subtitles-SRT%20%2F%20ASS%20%2F%20VTT-10B981?style=for-the-badge" alt="Subtitles" />
  </p>
</div>

---

## Why Yumeko Video Player?

**Yumeko Video Player V2** brings a distraction-free, dark cinematic UI engineered specifically for both **mobile touch screens** and **desktop browsers**:

- **Tiny 2.4 KB CDN Loader:** Drop a single `<script>` tag on any static site, blog, CMS, or web app—zero npm setup or build tools required.
- **Full Finger / Touch Gestures:**
  - **Single Tap:** Toggle controls cleanly.
  - **Double-Tap Left / Right:** Cumulative `-10s` / `+10s` seek with animated ripple.
  - **Vertical Swipe (Left / Right):** Smooth screen brightness (`30%–150%`) and volume (`0%–150%` boost).
  - **Horizontal Swipe:** Live timeline scrubbing.
  - **Long-Press (350ms):** Temporary `2.0x` speed.
- **Rich Playback Controls:** Crisp Lucide transport & `+30s` skip icons, quality selector (`Auto` + resolution tiers), playback speed (`0.5x–3.0x`), screen lock, aspect ratio (`Contain` / `Cover`), and `startMuted` support.
- **Dual Subtitles & External Dubbing:** Load external `.srt`, `.ass`, `.ssa`, `.vtt` subtitles (with `Windows-1254` Turkish recovery and `±50ms` live sync) plus external `.mp3`, `.m4a`, `.aac`, `.wav` audio dub tracks.

---

## Quick Start (Free CDN `<script>`)

### Option 1 — JavaScript Mount API

```html
<div id="player" style="width: 100%; aspect-ratio: 16 / 9;"></div>

<script src="https://cdn.jsdelivr.net/gh/TunaZpxv/yumeko-video-player@v2.5.1/v2/yumeko-player.min.js"></script>
<script>
  const player = YumekoPlayer.mount('#player', {
    src: 'https://example.com/video.mp4',
    title: 'My Video',
    accentColor: '#E50914',
    startMuted: false,
    autoplay: true,
    seekStepSec: 10,
    showQuickForward30: true
  });
</script>
```

> **Alternative Direct CDN (GitHub Pages):**  
> `https://tunazpxv.github.io/yumeko-video-player/v2/yumeko-player.min.js`

### Option 2 — Zero-JS Declarative HTML

```html
<div
  data-yumeko-player
  data-src="https://example.com/video.mp4"
  data-title="My Video"
  data-muted="1"
  style="width: 100%; aspect-ratio: 16 / 9;"
></div>

<script src="https://cdn.jsdelivr.net/gh/TunaZpxv/yumeko-video-player@v2.5.1/v2/yumeko-player.min.js"></script>
```

---

## Configuration Options

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `src` | `string` | **Required** | Direct `.mp4` / `.webm` / `.m4v` / stream URL |
| `title` | `string` | `'Video'` | Video title (shown when `showStageTopBar: true`) |
| `accentColor` | `string` | `'#E50914'` | Primary hex accent color |
| `autoplay` | `boolean` | `true` | Auto-start playback on load |
| `startMuted` | `boolean` | `false` | Always start video muted |
| `seekStepSec` | `number` | `10` | Double-tap & center seek step in seconds |
| `showQuickForward30` | `boolean` | `true` | Show quick `+30s` skip button in control bar |
| `showStageTopBar` | `boolean` | `false` | Show optional top title overlay inside frame |
| `enableTouchGestures` | `boolean` | `true` | Enable brightness, volume, seek, and 2x gestures |
| `showScreenLock` | `boolean` | `true` | Enable Screen Lock option in Settings |
| `embedBaseUrl` | `string` | Auto-detected | Optional custom self-hosted `embed/index.html` URL |

---

## Companion Android App

Looking for an encrypted private video vault on Android powered by Yumeko Video Player?  
Check out [**Yumeko Secret Videos**](https://github.com/TunaZpxv/yumeko-secret-videos).

---

## License

Copyright © 2026 **TunaZpxv**. All Rights Reserved.  
Free to embed on any website via the hosted CDN script.
