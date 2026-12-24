export interface PlayerFeatureConfig {
  /** Optional telemetry overlay ("Stats for Nerds") — disabled by default for a clean UI. */
  enableStatsForNerds: boolean;
  /** Optional Video EQ & aspect ratio popover — disabled by default for a clean UI. */
  enableVideoEq: boolean;
  /** Optional keyboard shortcuts button in the header — disabled by default ('?' still opens it). */
  enableShortcutsButton: boolean;
  /** Quality selector (Auto + resolution tiers). */
  enableQualitySelector: boolean;
  /** Embedded & external Audio/Dub + Subtitle menu. */
  enableAudioSubtitles: boolean;
}

export const PLAYER_CONFIG: PlayerFeatureConfig = {
  enableStatsForNerds: false,
  enableVideoEq: false,
  enableShortcutsButton: false,
  enableQualitySelector: true,
  enableAudioSubtitles: true,
};
