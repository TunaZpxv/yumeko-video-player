import { describe, expect, it } from 'vitest';
import {
  decodeSubtitleBytes,
  findActiveCues,
  parseSubtitleText,
} from './subtitleParser';

describe('subtitleParser', () => {
  it('parses SRT and handles positive/negative sub-delay', () => {
    const srt = `1
00:00:01,500 --> 00:00:04,000
Merhaba dünya!

2
00:00:05,000 --> 00:00:08,000
İkinci satır`;

    const cues = parseSubtitleText(srt);
    expect(cues).toHaveLength(2);
    expect(findActiveCues(cues, 2.0, 0)).toEqual(['Merhaba dünya!']);
    // +1.0s delay means cue shows at 2.5s..5.0s
    expect(findActiveCues(cues, 2.0, 1.0)).toEqual([]);
    expect(findActiveCues(cues, 4.5, 1.0)).toEqual(['Merhaba dünya!']);
  });

  it('parses ASS/SSA Dialogue lines and strips override tags', () => {
    const ass = `[Script Info]
Title: Test

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:02.00,0:00:05.50,Default,,0,0,0,,{\\i1}Harika{\\i0}\\NYumeko`;

    const cues = parseSubtitleText(ass);
    expect(cues).toHaveLength(1);
    expect(cues[0].text).toBe('Harika\nYumeko');
    expect(findActiveCues(cues, 3.0)).toEqual(['Harika\nYumeko']);
  });

  it('decodes Windows-1254 Turkish bytes without mojibake', () => {
    // "ğüşıöç" in Windows-1254: 0xF0, 0xFC, 0xFE, 0xFD, 0xF6, 0xE7
    const win1254 = new Uint8Array([0xf0, 0xfc, 0xfe, 0xfd, 0xf6, 0xe7]);
    const decoded = decodeSubtitleBytes(win1254.buffer);
    expect(decoded).toBe('ğüşıöç');
  });
});
