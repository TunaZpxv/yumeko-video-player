<div align="center">

  <img src="./logo.png" alt="Yumeko Video Player" width="132" height="132" />

  <h1>Yumeko Video Player</h1>
  <p><strong>Dark, mobile-first HTML5 Web Video Player — embed on any site in 2 lines via free global CDN.</strong></p>

  <p>
    <img src="./docs/badges/version.svg" alt="Release v2.9.7" height="28" />
    &nbsp;
    <img src="./docs/badges/cdn.svg" alt="CDN SDK 0.97 KB gzip" height="28" />
    &nbsp;
    <img src="./docs/badges/mobile.svg" alt="Mobile Touch First" height="28" />
    &nbsp;
    <img src="./docs/badges/subtitles.svg" alt="SRT ASS VTT Subtitles" height="28" />
  </p>

  <p>
    <a href="#quick-start-free-cdn"><strong>Quick Start</strong></a>
    &nbsp;•&nbsp;
    <a href="#touch--finger-gestures"><strong>Gestures</strong></a>
    &nbsp;•&nbsp;
    <a href="#configuration-api"><strong>Config API</strong></a>
    &nbsp;•&nbsp;
    <a href="https://github.com/TunaZpxv/yumeko-secret-videos"><strong>Android App</strong></a>
  </p>

</div>

---

## Preview

<p align="center">
  <img src="./docs/preview-landscape.png" alt="Yumeko Video Player Landscape Preview" width="92%" />
</p>

---

## Why Yumeko Video Player?

Built from the ground up for **speed, touch precision, and a clean dark aesthetic**—with zero npm dependencies, zero build step, and free global CDN hosting.

| Feature | Details |
| :--- | :--- |
| **Ultra-Light CDN Loader** | Only **`2.19 KB`** minified (**`0.97 KB`** gzipped) — loads instantaneously on any site or WebView. |
| **Mobile-First Controls** | Generous touch targets, full-width crimson scrubber with visible circular thumb, `+30s` quick skip, and matte `#1F1F1F` bottom-sheet settings. |
| **Full Finger Gestures** | Left vertical swipe (**Brightness**), right vertical swipe (**Volume**), horizontal swipe (**Live Scrub**), double-tap (**±10s**), long-press (**2.0x**). |
| **Dual Subtitles & Sync** | External `.srt`, `.ass`, `.ssa`, and `.vtt` support with automatic Turkish `Windows-1254` encoding recovery and live `±50ms` sync. |
| **External Dubbing** | Load separate `.mp3`, `.m4a`, `.aac`, `.wav`, or `.ogg` audio tracks with automatic drift synchronization. |
| **Quality & Speed Control** | `Auto` + resolution tiers (`1080p`, `720p`, `480p`, `360p`), `0.5x–3.0x` playback speed, aspect ratio (`Contain` / `Cover`), and Screen Lock. |
| **Multi-Source Link Support** | Plays **Pixeldrain** (`/u/{id}` → direct stream with full Yumeko UI), **Vimeo**, **Dailymotion**, **Streamable**, **HLS (`.m3u8`)** via `hls.js`, and direct `.mp4`/`.webm`/`.m4v`. |
| **Built-in Ad System** | Full Pre-roll, Mid-roll (custom frequency in seconds), and Post-roll video ads with skip delay countdown, skippable/forced mode, max duration cap, and click-through CTA. |
| **Always Start Muted** | Built-in `startMuted` option (`?muted=1`) for clean silent autoplay across modern browsers. |
| **Zero Clutter by Default** | No forced overlays, no bloat, and no invasive branding inside your video frame. |

---

## Quick Start (Free CDN)

### 1. JavaScript Mount API

Drop these lines anywhere in your HTML page:

```html
<div id="player" style="width: 100%; aspect-ratio: 16 / 9; background: #000;"></div>

<!-- GitHub Pages CDN -->
<script src="https://tunazpxv.github.io/yumeko-video-player/v2/yumeko-player.min.js"></script>
<script>
  const player = YumekoPlayer.mount('#player', {
    src: 'https://example.com/video.mp4',
    title: 'My Video',
    accentColor: '#E50914',
    startMuted: false,
    autoplay: true,
    seekStepSec: 10,
    showQuickForward30: true,
    enableTouchGestures: true
  });

  // Unmount cleanly when needed:
  // player.destroy();
</script>
```

> **jsDelivr Mirror (identical behavior):**
> ```html
> <script src="https://cdn.jsdelivr.net/gh/TunaZpxv/yumeko-video-player@v2.9.7/v2/yumeko-player.min.js"></script>
> ```

### 2. Pixeldrain & HLS (`.m3u8`) Links

Just pass the link to `src` — Yumeko resolves Pixeldrain directly into the native dark player UI:

```html
<script>
  // Pixeldrain (full Yumeko UI, subtitles, dubbing, ads & gestures)
  YumekoPlayer.mount('#player', {
    src: 'https://pixeldrain.com/u/AbC123xy',
    startMuted: false
  });

  // HLS Adaptive Stream (.m3u8)
  YumekoPlayer.mount('#player', {
    src: 'https://example.com/live/master.m3u8',
    startMuted: true
  });
</script>
```

### 3. Built-in Ad System (Pre-Roll / Mid-Roll / Post-Roll)

```html
<script>
  YumekoPlayer.mount('#player', {
    src: 'https://pixeldrain.com/u/AbC123xy',
    ads: {
      enabled: true,
      showPreRoll: true,        // Ad before video starts
      midRollIntervalSec: 300,  // Mid-roll every 5 minutes (0 = off)
      showPostRoll: false,      // Ad after video finishes
      skippable: true,          // Allow users to skip (false = mandatory)
      skipAfterSec: 5,          // Seconds before Skip unlocks
      maxDurationSec: 30,       // Cap ad length (0 = full clip)
      ctaLabel: 'Learn More',
      closeOnClick: true,
      items: [
        {
          src: 'https://example.com/ad1.mp4',
          title: 'Sponsor',
          clickUrl: 'https://example.com'
        }
      ]
    }
  });
</script>
```

### 2. Zero-JS Declarative HTML

```html
<div
  data-yumeko-player
  data-src="https://example.com/video.mp4"
  data-title="My Video"
  data-muted="1"
  data-accent="#E50914"
  style="width: 100%; aspect-ratio: 16 / 9; background: #000;"
></div>

<script src="https://tunazpxv.github.io/yumeko-video-player/v2/yumeko-player.min.js"></script>
```

---

## Touch & Finger Gestures

| Gesture | Action |
| :--- | :--- |
| **Single Tap** | Toggle player controls (HUD) cleanly |
| **Double-Tap Left / Right** | Cumulative `-10s` / `+10s` seek with animated ripple |
| **Vertical Swipe (Left Half)** | Adjust screen brightness (`30% – 150%`) |
| **Vertical Swipe (Right Half)** | Adjust volume (`0% – 150%`) |
| **Horizontal Swipe** | Scrub timeline live with floating timestamp preview |
| **Long-Press (350ms)** | Temporary `2.0x` playback speed; release to restore |
| **Screen Lock** | Blocks all accidental taps until explicitly unlocked |

---

## Configuration API

Pass any combination of options to `YumekoPlayer.mount(selector, options)`:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `src` | `string` | **Required** | Direct `.mp4`, `.webm`, `.m4v`, or stream URL |
| `title` | `string` | `'Video'` | Video title (displayed when `showStageTopBar: true`) |
| `accentColor` | `string` | `'#E50914'` | Primary UI accent hex color |
| `autoplay` | `boolean` | `true` | Automatically begin playback on load |
| `startMuted` | `boolean` | `false` | Always launch videos muted |
| `seekStepSec` | `number` | `10` | Double-tap & center seek step in seconds |
| `showQuickForward30` | `boolean` | `true` | Show `+30s` skip button in the control bar |
| `showStageTopBar` | `boolean` | `false` | Show optional top title overlay inside the frame |
| `enableTouchGestures` | `boolean` | `true` | Master switch for mobile finger gestures |
| `showScreenLock` | `boolean` | `true` | Show Screen Lock button inside Settings |
| `embedBaseUrl` | `string` | Auto | Custom self-hosted `embed/index.html` URL |

---

## CDN Endpoints & Live Status

| Endpoint | Purpose | Status |
| :--- | :--- | :---: |
| `https://tunazpxv.github.io/yumeko-video-player/v2/yumeko-player.min.js` | Primary SDK Loader (GitHub Pages) | **200 OK** |
| `https://cdn.jsdelivr.net/gh/TunaZpxv/yumeko-video-player@v2.9.7/v2/yumeko-player.min.js` | Global Edge Mirror (jsDelivr) | **200 OK** |
| `https://tunazpxv.github.io/yumeko-video-player/v2/embed/index.html` | Hosted Player Frame | **200 OK** |

---

## Companion Android App

Want a private, **AES-256-GCM encrypted** Android video vault powered by Yumeko Video Player?  
Check out [**Yumeko Secret Videos**](https://github.com/TunaZpxv/yumeko-secret-videos) — PIN protected, gallery-independent, and supports seamless Portrait & Landscape fullscreen.

---

<div align="center">
  <sub>Copyright © 2026 <strong>TunaZpxv</strong>. All Rights Reserved. Free to embed via the hosted CDN script.</sub>
</div>
