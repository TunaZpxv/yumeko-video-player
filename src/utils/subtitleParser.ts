import type { SubtitleCue } from '../engines/types';

/**
 * Decodes subtitle bytes with strict UTF-8 first, automatically falling back
 * to Windows-1254 (Turkish) so legacy Turkish .srt/.ass files never render mojibake.
 */
export function decodeSubtitleBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return utf8.replace(/^\uFEFF/, '');
  } catch {
    try {
      return new TextDecoder('windows-1254').decode(bytes);
    } catch {
      return new TextDecoder('utf-8').decode(bytes);
    }
  }
}

export function parseTimecode(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]) || 0;
    const m = Number(parts[1]) || 0;
    const s = Number(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]) || 0;
    const s = Number(parts[1]) || 0;
    return m * 60 + s;
  }
  return 0;
}

function stripTags(text: string): string {
  return text
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\N/g, '\n')
    .replace(/\\n/g, '\n')
    .trim();
}

export function parseSubtitleText(rawText: string): SubtitleCue[] {
  const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return [];

  // Detect ASS/SSA
  if (text.includes('[Events]') && text.includes('Dialogue:')) {
    return parseAss(text);
  }

  // VTT / SRT block parser
  const blocks = text.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trimEnd());
    if (lines.length === 0) continue;
    if (lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;

    const arrowIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowIdx === -1) continue;

    const timeLine = lines[arrowIdx];
    const [startRaw, endAndSettings] = timeLine.split('-->');
    if (!startRaw || !endAndSettings) continue;

    const endRaw = endAndSettings.trim().split(/\s+/)[0];
    const startSec = parseTimecode(startRaw);
    const endSec = parseTimecode(endRaw);
    const body = stripTags(lines.slice(arrowIdx + 1).join('\n'));
    if (body) {
      cues.push({ startSec, endSec, text: body });
    }
  }

  cues.sort((a, b) => a.startSec - b.startSec);
  return cues;
}

function parseAss(text: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const lines = text.split('\n');
  let formatCols = ['Layer', 'Start', 'End', 'Style', 'Name', 'MarginL', 'MarginR', 'MarginV', 'Effect', 'Text'];

  for (const line of lines) {
    if (line.startsWith('Format:')) {
      formatCols = line
        .slice('Format:'.length)
        .split(',')
        .map((c) => c.trim());
    } else if (line.startsWith('Dialogue:')) {
      const rest = line.slice('Dialogue:'.length).trim();
      const parts: string[] = [];
      let current = '';
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === ',' && parts.length < formatCols.length - 1) {
          parts.push(current.trim());
          current = '';
        } else {
          current += rest[i];
        }
      }
      parts.push(current);

      const startIdx = formatCols.indexOf('Start');
      const endIdx = formatCols.indexOf('End');
      const textIdx = formatCols.indexOf('Text');
      if (startIdx >= 0 && endIdx >= 0 && textIdx >= 0 && parts[textIdx]) {
        const startSec = parseTimecode(parts[startIdx]);
        const endSec = parseTimecode(parts[endIdx]);
        const body = stripTags(parts[textIdx]);
        if (body) {
          cues.push({ startSec, endSec, text: body });
        }
      }
    }
  }

  cues.sort((a, b) => a.startSec - b.startSec);
  return cues;
}

export function findActiveCues(
  cues: SubtitleCue[],
  playbackSec: number,
  subDelaySec = 0,
): string[] {
  if (cues.length === 0) return [];
  const target = playbackSec - subDelaySec;
  const active: string[] = [];

  // Binary search for lower bound
  let lo = 0;
  let hi = cues.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].endSec < target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  // Scan nearby cues (supports overlapping cues)
  const startScan = Math.max(0, lo - 4);
  for (let i = startScan; i < cues.length; i++) {
    const cue = cues[i];
    if (cue.startSec > target) break;
    if (target >= cue.startSec && target <= cue.endSec) {
      active.push(cue.text);
    }
  }
  return active;
}
