import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYER_CONFIG,
  isEmbedActive,
  resolvePlayerConfig,
} from './playerConfig';

describe('playerConfig', () => {
  it('provides clean mobile-first defaults with clutter disabled', () => {
    expect(DEFAULT_PLAYER_CONFIG.enableStatsForNerds).toBe(false);
    expect(DEFAULT_PLAYER_CONFIG.enableVideoEq).toBe(false);
    expect(DEFAULT_PLAYER_CONFIG.enableShortcutsButton).toBe(false);
    expect(DEFAULT_PLAYER_CONFIG.enableTouchGestures).toBe(true);
    expect(DEFAULT_PLAYER_CONFIG.seekStepSec).toBe(10);
    expect(DEFAULT_PLAYER_CONFIG.accentColor).toBe('#E50914');
  });

  it('merges explicit overrides and URL query flags cleanly', () => {
    const cfg = resolvePlayerConfig(
      { defaultVolume: 85, showPipButton: false },
      '?accent=%233B82F6&autoplay=0&seekStep=15&gestures=0&stats=1&embed=1',
    );
    expect(cfg.defaultVolume).toBe(85);
    expect(cfg.showPipButton).toBe(false);
    expect(cfg.accentColor).toBe('#3B82F6');
    expect(cfg.autoplay).toBe(false);
    expect(cfg.seekStepSec).toBe(15);
    expect(cfg.enableTouchGestures).toBe(false);
    expect(cfg.enableStatsForNerds).toBe(true);
    expect(cfg.embedMode).toBe(true);
  });

  it('auto-detects embed mode from vaultStream or src query params', () => {
    expect(isEmbedActive(DEFAULT_PLAYER_CONFIG, '?vaultStream=http://127.0.0.1/1')).toBe(true);
    expect(isEmbedActive(DEFAULT_PLAYER_CONFIG, '?src=https://example.com/a.mp4')).toBe(true);
    expect(isEmbedActive(DEFAULT_PLAYER_CONFIG, '')).toBe(false);
  });
});
