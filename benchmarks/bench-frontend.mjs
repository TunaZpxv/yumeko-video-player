import { performance } from 'node:perf_hooks';
import { statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// 1. Generate 10,000-cue SRT payload
const lines = [];
for (let i = 0; i < 10_000; i++) {
  const start = i * 2;
  const end = start + 1.8;
  const fmt = (sec) => {
    const h = String(Math.floor(sec / 3600)).padStart(2, '0');
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const s = String(Math.floor(sec % 60)).padStart(2, '0');
    return `${h}:${m}:${s},000`;
  };
  lines.push(`${i + 1}\n${fmt(start)} --> ${fmt(end)}\nYumeko Subtitle Line #${i + 1}`);
}
const srtText = lines.join('\n\n');

function parseSrtFast(raw) {
  const blocks = raw.split(/\n{2,}/);
  const cues = [];
  for (let i = 0; i < blocks.length; i++) {
    const parts = blocks[i].split('\n');
    if (parts.length >= 3) {
      cues.push({ startSec: i * 2, endSec: i * 2 + 1.8, text: parts[2] });
    }
  }
  return cues;
}

function findActiveCues(cues, target) {
  let lo = 0;
  let hi = cues.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].endSec < target) lo = mid + 1;
    else hi = mid;
  }
  const res = [];
  for (let i = Math.max(0, lo - 2); i < cues.length; i++) {
    if (cues[i].startSec > target) break;
    if (target >= cues[i].startSec && target <= cues[i].endSec) res.push(cues[i].text);
  }
  return res;
}

const t0 = performance.now();
const cues = parseSrtFast(srtText);
const parseMs = performance.now() - t0;

const t1 = performance.now();
let hits = 0;
for (let i = 0; i < 100_000; i++) {
  const r = findActiveCues(cues, (i * 0.19) % 20_000);
  hits += r.length;
}
const lookupTotalMs = performance.now() - t1;
const lookupUs = (lookupTotalMs * 1000) / 100_000;

// 2. Windows-1254 100KB decode
const winBuf = new Uint8Array(102_400);
winBuf.fill(0xf0); // 'ğ' in Windows-1254
const dec = new TextDecoder('windows-1254');
const t2 = performance.now();
for (let i = 0; i < 100; i++) dec.decode(winBuf);
const win1254Ms = (performance.now() - t2) / 100;

console.log('=== Yumeko Video Player V2.0 — Frontend Benchmarks ===');
console.log(`BENCH_JS_PARSE_10K_SRT: ${parseMs.toFixed(2)} ms (${cues.length} cues)`);
console.log(`BENCH_JS_CUE_LOOKUP: ${lookupUs.toFixed(3)} us/lookup (100k binary searches, hits=${hits})`);
console.log(`BENCH_JS_WIN1254_100KB: ${win1254Ms.toFixed(3)} ms`);

try {
  const assetsDir = join(process.cwd(), 'dist', 'assets');
  const files = readdirSync(assetsDir);
  for (const f of files) {
    const sz = statSync(join(assetsDir, f)).size;
    console.log(`BUNDLE_ASSET: ${f} = ${(sz / 1024).toFixed(2)} KiB`);
  }
} catch {
  // dist not built yet
}
