<div align="center">

# Yumeko Video Player V2.0

**Next-Generation Cross-Platform Cinema Video Player — Desktop & Responsive Web**  
Built with **Tauri v2 • Rust • `libmpv` • React 19 • Tailwind CSS v4**

[![License: MIT](https://img.shields.io/badge/License-MIT-e50914.svg)](LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB.svg)](https://v2.tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-1.100+-orange.svg)](https://www.rust-lang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)

</div>

---

## Özellikler / Highlights

- **Dual-Runtime Mimarisi (Desktop + Web):**
  - **Masaüstü (macOS Apple Silicon/Intel, Windows, Linux):** Dinamik `libmpv` (`vo=libmpv`, `hwdec=auto-safe`: VideoToolbox / D3D11VA / VAAPI) ile 4K 60fps HDR donanım hızlandırmalı oynatma, şeffaf WebView altında GPU katmanlaması.
  - **Web & Mobil Tarayıcılar:** HTML5 `<video>` + Web Audio API DSP boru hattı ile kurulumsuz tarayıcı deneyimi; masaüstü, tablet ve mobil (`390×844`+) ekranlarda tam responsive tasarım.
- **Gerçek Zamanlı Ambiyans Modu:**
  - Masaüstünde `64×36` GPU FBO + Dual-Kawase blur + OKLab parlaklık sınırlaması + Temporal EMA; Web’de çift tamponlu `64×36` Temporal-EMA Canvas ile sıfır takılmalı sinematik ışık halesi (**Sinema Çerçevesi** & **Kenar Doldurma** modları).
- **Sürüklenebilir Küçük Ekran (Floating Mini-Player) & Sistem PiP:**
  - `I` tuşu veya tek tıkla videoyu oynatmayı kesmeden köşede boyutlandırılabilir (`S / M / L`) yüzen mini oynatıcıya küçültme; arkada Cinema Hub'da gezinme; `P` ile işletim sistemi PiP desteği.
- **0ms Sprite Kare Önizleme & Zero-Rerender Zaman Çubuğu:**
  - `scaleX` `requestAnimationFrame` döngüsüyle oynatma sırasında 0 React re-render; kümülatif `±10 sn` ileri/geri sarma; bölüm çentikleri, **"İntroyu Atla →"** ve **"Sonraki Bölüm"** kartları.
- **Gömülü Dublaj, Çift Altyazı & Türkçe Kodlama Kurtarma:**
  - Masaüstünde iki sütunlu glassmorphism, mobilde sekmeli **Bottom Sheet** **"Ses ve Altyazılar"** menüsü; `Windows-1254 → UTF-8` otomatik Türkçe karakter kurtarma; `±50ms` canlı senkron.
- **Gece Modu DSP, Görüntü EQ & Canlı Telemetri (`Stats for Nerds`):**
  - `1.8 kHz` diyalog netleştirme + dinamik aralık sıkıştırma (`lavfi=dynaudnorm` / Web Audio `DynamicsCompressorNode`), parlaklık/kontrast/doygunluk/en-boy oranı EQ ve gerçek zamanlı FPS/Buffer telemetrisi.

---

## Mimari / Architecture

```mermaid
flowchart TB
    UI["React 19 + Tailwind CSS v4 (Responsive HUD & Mini-Player)"]
    Engine["Unified PlayerEngine Interface"]
    Tauri["TauriMpvEngine (Desktop IPC + Channel)"]
    Web["WebMediaEngine (HTML5 Video + Web Audio DSP)"]
    Mpv["Rust Core + Dynamic libmpv + GPU GLSL Ambient Pipeline"]

    UI --> Engine
    Engine --> Tauri --> Mpv
    Engine --> Web
```

Detaylı mimari dokümanı için [ARCHITECTURE.md](ARCHITECTURE.md) dosyasına bakın.

---

## Hızlı Başlangıç / Quick Start

### 1. Web Modu (Tarayıcı & Mobil Responsive)
```bash
npm install
npm run dev
```

### 2. Masaüstü Modu (Tauri v2 + `libmpv`)
```bash
# macOS / Linux bağımlılıkları:
./scripts/setup-libmpv.sh

# Windows bağımlılıkları:
.\scripts\setup-libmpv.ps1

# Geliştirme modunda başlat:
npm run tauri dev
```

### 3. Test & Derleme Doğrulaması
```bash
npm run typecheck && npm test && npm run build
cd src-tauri && cargo test && cargo build
```

---

## Klavye Kısayolları / Keyboard Shortcuts

| Tuş | İşlev |
| :--- | :--- |
| `Space` / `K` | Oynat / Duraklat *(Basılı tut: `2.0x` Hız)* |
| `F` / Çift Tık | Tam Ekran Aç / Kapa |
| `I` | Küçük Ekran (Floating Mini-Player) |
| `P` | Sistem PiP (Resim İçinde Resim) |
| `←` / `→` | `±5` saniye sar |
| `J` / `L` | `±10` saniye sar |
| `↑` / `↓` | Ses Seviyesi (`%0 – %150`) |
| `M` | Sessize Al / Aç |
| `C` / `V` | Altyazı Aç-Kapa / Sonraki Altyazı |
| `B` | Sonraki Ses / Dublaj Kanalı |
| `A` | Ambiyans Modu Aç / Kapa |
| `N` | Gece Modu (Diyalog Netleştir) |
| `Z` / `X` | Altyazı Senkronu (`-50ms` / `+50ms`) |
| `[` / `]` | Oynatma Hızı (`0.25x – 4.0x`) |
| `,` / `.` | Kare Kare Geri / İleri |
| `S` | Temiz PNG Kare Yakalama |
| `?` | Kısayol Rehberi |

---

## Lisans / License

Uygulama kaynak kodu **MIT** lisansı altındadır ([LICENSE](LICENSE)). `libmpv` ve `FFmpeg` dinamik bağlama uyumluluk detayları için [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) dosyasına bakın.
