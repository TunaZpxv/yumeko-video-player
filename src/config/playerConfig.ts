export interface YumekoPlayerConfig {
  // Appearance & UI
  /** Primary accent color used across progress bar, active pills, and buttons. */
  accentColor: string;
  /** Milliseconds of inactivity before the HUD auto-hides during playback. */
  hudAutoHideMs: number;
  /**
   * 'auto' enables full-viewport embed mode when ?vaultStream= or ?src= is present.
   * Set true to always start in clean embed mode without the home hub.
   */
  embedMode: 'auto' | boolean;
  /** Show top title bar on the home page. */
  showTitleBar: boolean;
  /** Show top title bar overlay inside the video frame (disabled by default for a clean frame). */
  showStageTopBar: boolean;
  /** Show quick +30s skip button in bottom control bar. */
  showQuickForward30: boolean;
  /** Seconds skipped by the quick forward button. */
  quickForwardSec: number;
  /** Show quality selector (Auto + resolution tiers). */
  showQualitySelector: boolean;
  /** Show playback speed selector. */
  showSpeedSelector: boolean;
  /** Show Audio/Dub & Subtitles menu. */
  showAudioSubtitles: boolean;
  /** Show system Picture-in-Picture button (disabled by default). */
  showPipButton: boolean;
  /** Show floating Mini-Player dock button (disabled by default). */
  showMiniPlayerButton: boolean;
  /** Show Fullscreen expand/collapse button. */
  showFullscreenButton: boolean;
  /** Show Screen Lock option in Settings. */
  showScreenLock: boolean;
  /** Optional "Stats for Nerds" telemetry overlay (disabled by default). */
  enableStatsForNerds: boolean;
  /** Optional Video EQ & aspect ratio popover (disabled by default). */
  enableVideoEq: boolean;
  /** Optional keyboard shortcuts button in header (disabled by default). */
  enableShortcutsButton: boolean;

  // Playback
  /** Automatically begin playback when media loads. */
  autoplay: boolean;
  /** Start videos muted by default. */
  startMuted: boolean;
  /** Initial volume percentage (0..150). */
  defaultVolume: number;
  /** Maximum volume boost percentage (100..150). */
  maxVolumeBoost: number;
  /** Initial playback speed (0.25..4.0). */
  defaultSpeed: number;
  /** Double-tap & keyboard seek step in seconds. */
  seekStepSec: number;
  /** Playback speed while holding finger / Space on stage. */
  longPressSpeed: number;
  /** Persist & resume watch progress in localStorage. */
  rememberWatchProgress: boolean;
  /** Default quality tier ('auto' | '1080p' | '720p' | ...). */
  defaultQuality: string;

  // Touch / Finger Gestures
  /** Master switch for mobile touch gestures. */
  enableTouchGestures: boolean;
  /** Double-tap left/right half to seek ±seekStepSec. */
  enableDoubleTapSeek: boolean;
  /** Vertical swipe on left half to adjust screen brightness. */
  enableSwipeBrightness: boolean;
  /** Vertical swipe on right half to adjust volume. */
  enableSwipeVolume: boolean;
  /** Horizontal swipe across stage to scrub timeline. */
  enableSwipeSeek: boolean;
  /** Long-press anywhere on stage for temporary 2.0x speed. */
  enableLongPress2x: boolean;
  /** Swipe down in inline mode to dock into Mini-Player (disabled by default). */
  enableSwipeDownMini: boolean;
}

export const DEFAULT_PLAYER_CONFIG: YumekoPlayerConfig = {
  accentColor: '#E50914',
  hudAutoHideMs: 3200,
  embedMode: 'auto',
  showTitleBar: true,
  showStageTopBar: false,
  showQuickForward30: true,
  quickForwardSec: 30,
  showQualitySelector: true,
  showSpeedSelector: true,
  showAudioSubtitles: true,
  showPipButton: false,
  showMiniPlayerButton: false,
  showFullscreenButton: true,
  showScreenLock: true,
  enableStatsForNerds: false,
  enableVideoEq: false,
  enableShortcutsButton: false,

  autoplay: true,
  startMuted: false,
  defaultVolume: 100,
  maxVolumeBoost: 150,
  defaultSpeed: 1.0,
  seekStepSec: 10,
  longPressSpeed: 2.0,
  rememberWatchProgress: true,
  defaultQuality: 'auto',

  enableTouchGestures: true,
  enableDoubleTapSeek: true,
  enableSwipeBrightness: true,
  enableSwipeVolume: true,
  enableSwipeSeek: true,
  enableLongPress2x: true,
  enableSwipeDownMini: false,
};

function parseBoolParam(val: string | null): boolean | undefined {
  if (val === '1' || val === 'true') return true;
  if (val === '0' || val === 'false') return false;
  return undefined;
}

export function resolvePlayerConfig(
  overrides?: Partial<YumekoPlayerConfig>,
  search?: string,
): YumekoPlayerConfig {
  const cfg: YumekoPlayerConfig = {
    ...DEFAULT_PLAYER_CONFIG,
    ...(overrides ?? {}),
  };

  if (search !== undefined) {
    const params = new URLSearchParams(search);
    const accent = params.get('accent');
    if (accent && /^#[0-9a-fA-F]{3,8}$/.test(accent)) {
      cfg.accentColor = accent;
    }
    const autoplay = parseBoolParam(params.get('autoplay'));
    if (autoplay !== undefined) cfg.autoplay = autoplay;

    const muted = parseBoolParam(params.get('muted'));
    if (muted !== undefined) cfg.startMuted = muted;

    const seekStep = Number(params.get('seekStep'));
    if (Number.isFinite(seekStep) && seekStep >= 1 && seekStep <= 120) {
      cfg.seekStepSec = Math.round(seekStep);
    }

    const topbar = parseBoolParam(params.get('topbar'));
    if (topbar !== undefined) cfg.showStageTopBar = topbar;

    const skip30 = parseBoolParam(params.get('skip30'));
    if (skip30 !== undefined) cfg.showQuickForward30 = skip30;

    const gestures = parseBoolParam(params.get('gestures'));
    if (gestures !== undefined) cfg.enableTouchGestures = gestures;

    const stats = parseBoolParam(params.get('stats'));
    if (stats !== undefined) cfg.enableStatsForNerds = stats;

    const eq = parseBoolParam(params.get('eq'));
    if (eq !== undefined) cfg.enableVideoEq = eq;

    const embed = parseBoolParam(params.get('embed'));
    if (embed !== undefined) cfg.embedMode = embed;

    const lock = parseBoolParam(params.get('lock'));
    if (lock !== undefined) cfg.showScreenLock = lock;
  }

  return cfg;
}

export function isEmbedActive(cfg: YumekoPlayerConfig, search: string): boolean {
  if (typeof cfg.embedMode === 'boolean') return cfg.embedMode;
  const params = new URLSearchParams(search);
  return Boolean(params.get('vaultStream') || params.get('src'));
}

declare global {
  interface Window {
    YUMEKO_CONFIG?: Partial<YumekoPlayerConfig>;
  }
}

export const PLAYER_CONFIG: YumekoPlayerConfig = resolvePlayerConfig(
  typeof window !== 'undefined' ? window.YUMEKO_CONFIG : undefined,
  typeof window !== 'undefined' ? window.location.search : undefined,
);
