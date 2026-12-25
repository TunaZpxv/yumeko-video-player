import {
  decodeSubtitleBytes,
  findActiveCues,
  parseSubtitleText,
} from '../utils/subtitleParser';
import type {
  ChapterItem,
  MediaTrack,
  PlayerCallbacks,
  PlayerEngine,
  PlaylistItem,
  QualityOption,
  SubtitleCue,
  VideoFilterConfig,
  WatchHistoryEntry,
} from './types';

const HISTORY_KEY = 'yumeko.v2.watchHistory';
const CHUNK_SIZE = 64 * 1024;
const MEDIA_EXTS = new Set(['mp4', 'mkv', 'avi', 'mov', 'webm', 'm4v']);
const SUB_EXTS = new Set(['srt', 'vtt', 'ass', 'ssa']);

interface WebAudioTrack {
  id: number;
  langCode: string | null;
  langLabel: string;
  title: string;
  codecBadge: string;
  isExternal: boolean;
  objectUrl?: string;
}

interface WebSubtitleTrack {
  id: number;
  langCode: string | null;
  langLabel: string;
  title: string;
  codecBadge: string;
  isExternal: boolean;
  cues: SubtitleCue[];
}

function localizeLang(code: string | null): string {
  if (!code) return 'Altyazı';
  const map: Record<string, string> = {
    tr: 'Türkçe',
    tur: 'Türkçe',
    en: 'İngilizce',
    eng: 'İngilizce',
    ja: 'Japonca',
    jp: 'Japonca',
    jpn: 'Japonca',
    de: 'Almanca',
    fr: 'Fransızca',
    es: 'İspanyolca',
  };
  return map[code.toLowerCase()] ?? code.toUpperCase();
}

function extractEpisodeTag(name: string): string | null {
  const m = name.toUpperCase().match(/S\d{1,2}E\d{1,3}/);
  return m ? m[0] : null;
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

async function computeWebFingerprint(file: File): Promise<string> {
  const slices: ArrayBuffer[] = [];
  slices.push(await file.slice(0, Math.min(CHUNK_SIZE, file.size)).arrayBuffer());
  if (file.size > CHUNK_SIZE) {
    const mid = Math.max(0, Math.floor(file.size / 2 - CHUNK_SIZE / 2));
    slices.push(await file.slice(mid, Math.min(mid + CHUNK_SIZE, file.size)).arrayBuffer());
  }
  if (file.size > CHUNK_SIZE * 2) {
    const tail = Math.max(0, file.size - CHUNK_SIZE);
    slices.push(await file.slice(tail, file.size).arrayBuffer());
  }

  let hash = 0xcbf29ce484222325n ^ BigInt(file.size);
  const prime = 0x100000001b3n;
  for (const buf of slices) {
    const view = new Uint8Array(buf);
    for (let i = 0; i < view.length; i += 4) {
      hash ^= BigInt(view[i]);
      hash = (hash * prime) & 0xffffffffffffffffn;
    }
  }
  return `web:${hash.toString(16).padStart(16, '0')}`;
}

export class WebMediaEngine implements PlayerEngine {
  readonly kind = 'web' as const;

  private callbacks!: PlayerCallbacks;
  private video: HTMLVideoElement | null = null;
  private detachListeners: (() => void) | null = null;
  private objectUrls: string[] = [];
  private currentUrl = '';
  private currentTitle = '';
  private currentFingerprint: string | null = null;
  private pendingResumeSec: number | null = null;
  private corsFallbackAttempted = false;

  // Cumulative seeking guard — prevents rapid +10s / scrubbing from snapping back
  private targetSeekSec: number | null = null;
  private lastSeekTs = 0;

  // Web Audio API pipeline for Night Mode + 150% Boost
  private audioCtx: AudioContext | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private dialogueFilter: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private nightMode = false;
  private volume = 100;

  // External Audio / Dub Tracks
  private audioTracks: WebAudioTrack[] = [];
  private nextAudioId = 2;
  private activeAid = 1;
  private externalAudioEl: HTMLAudioElement | null = null;

  // Quality Selection
  private qualities: QualityOption[] = [{ id: 'auto', label: 'Otomatik', height: null }];
  private selectedQualityId = 'auto';
  private sourceHeight = 0;

  // Subtitles
  private subTracks: WebSubtitleTrack[] = [];
  private nextSubId = 1;
  private activeSid: number | null = null;
  private secondarySid: number | null = null;
  private subDelaySec = 0;

  // Chapters & Playlist
  private chapters: ChapterItem[] = [];
  private playlist: PlaylistItem[] = [];

  // Hover Thumbnail Offscreen Video + 64-entry LRU
  private thumbVideo: HTMLVideoElement | null = null;
  private thumbCanvas: HTMLCanvasElement | null = null;
  private thumbCache = new Map<number, string>();
  private thumbLock: Promise<string | null> = Promise.resolve(null);

  // WakeLock & History save throttle
  private wakeLock: WakeLockSentinel | null = null;
  private lastSavedAt = 0;

  async init(callbacks: PlayerCallbacks): Promise<void> {
    this.callbacks = callbacks;
  }

  attachVideoElement(video: HTMLVideoElement): void {
    if (this.video === video) {
      if (this.currentUrl && video.getAttribute('data-yumeko-src') !== this.currentUrl) {
        this.applySourceToVideoElement();
      }
      return;
    }

    this.detachListeners?.();
    this.video = video;

    const onTimeUpdate = () => {
      if (!this.video) return;
      const now = performance.now();
      // Ignore stale timeupdate while seek is still settling
      if (this.targetSeekSec !== null && (this.video.seeking || now - this.lastSeekTs < 260)) {
        return;
      }
      const pos = this.video.currentTime || 0;
      const dur = Number.isFinite(this.video.duration) ? this.video.duration : 0;
      this.syncExternalAudioDrift(pos);
      this.callbacks.onTelemetry({
        positionSec: pos,
        durationSec: dur,
        bufferedSec: this.readBufferedEnd(pos),
      });
      this.emitActiveSubtitles(pos);
      this.maybePersistProgress(pos, dur);
    };

    const onLoadedMetadata = () => {
      if (!this.video) return;
      const dur = Number.isFinite(this.video.duration) ? this.video.duration : 0;
      this.sourceHeight = this.video.videoHeight || 0;
      this.rebuildQualities();
      this.callbacks.onTelemetry({
        durationSec: dur,
        videoWidth: this.video.videoWidth,
        videoHeight: this.video.videoHeight,
        bufferedSec: this.readBufferedEnd(0),
      });
      if (
        this.pendingResumeSec !== null &&
        this.pendingResumeSec > 3 &&
        (dur <= 0 || this.pendingResumeSec < dur - 3)
      ) {
        const resume = this.pendingResumeSec;
        this.pendingResumeSec = null;
        this.targetSeekSec = resume;
        this.lastSeekTs = performance.now();
        this.video.currentTime = resume;
        this.callbacks.onTelemetry({ positionSec: resume });
      }
    };

    const onProgress = () => {
      if (!this.video) return;
      this.callbacks.onTelemetry({
        bufferedSec: this.readBufferedEnd(this.video.currentTime || 0),
      });
    };

    const onWaiting = () => {
      this.callbacks.onTelemetry({ buffering: true });
    };

    const onPlaying = () => {
      this.callbacks.onTelemetry({ buffering: false, paused: false });
    };

    const onSeeked = () => {
      if (!this.video) return;
      this.targetSeekSec = null;
      const pos = this.video.currentTime || 0;
      this.callbacks.onTelemetry({ positionSec: pos, buffering: false });
      this.emitActiveSubtitles(pos);
    };

    const onPlay = () => {
      this.callbacks.onTelemetry({ paused: false });
      this.acquireWakeLock();
      this.ensureAudioGraph();
      if (this.audioCtx?.state === 'suspended') {
        void this.audioCtx.resume();
      }
      if (this.activeAid > 1 && this.externalAudioEl) {
        this.externalAudioEl.currentTime = this.video?.currentTime || 0;
        void this.externalAudioEl.play().catch(() => {});
      }
    };

    const onPause = () => {
      this.callbacks.onTelemetry({ paused: true });
      this.releaseWakeLock();
      this.externalAudioEl?.pause();
      this.persistProgressNow();
    };

    const onEnded = () => {
      this.callbacks.onTelemetry({ paused: true });
      this.releaseWakeLock();
      this.persistProgressNow();
      this.callbacks.onEndReached();
    };

    const onVolumeChange = () => {
      if (!this.video) return;
      this.callbacks.onTelemetry({ muted: this.video.muted });
    };

    const onRateChange = () => {
      if (!this.video) return;
      if (this.externalAudioEl) {
        this.externalAudioEl.playbackRate = this.video.playbackRate;
      }
      this.callbacks.onTelemetry({ speed: this.video.playbackRate });
    };

    const onError = () => {
      if (!this.video || !this.currentUrl) return;
      // Retry once without crossOrigin if external stream blocks CORS
      if (
        !this.corsFallbackAttempted &&
        this.video.hasAttribute('crossorigin') &&
        this.currentUrl.startsWith('http')
      ) {
        this.corsFallbackAttempted = true;
        this.video.removeAttribute('crossorigin');
        this.video.src = this.currentUrl;
        this.video.load();
        void this.video.play().catch(() => {});
        return;
      }
      const code = this.video.error?.code;
      const codeLabel =
        code === 1
          ? 'ABORTED'
          : code === 2
            ? 'NETWORK'
            : code === 3
              ? 'DECODE'
              : code === 4
                ? 'SRC_NOT_SUPPORTED'
                : 'UNKNOWN';
      this.callbacks.onTelemetry({ buffering: false, paused: true });
      this.callbacks.onToast?.(`Video oynatılamadı (${codeLabel})`);
    };

    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('progress', onProgress);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    video.addEventListener('volumechange', onVolumeChange);
    video.addEventListener('ratechange', onRateChange);
    video.addEventListener('error', onError);

    this.detachListeners = () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('progress', onProgress);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('ratechange', onRateChange);
      video.removeEventListener('error', onError);
    };

    this.setupMediaSession();

    if (this.currentUrl && video.getAttribute('data-yumeko-src') !== this.currentUrl) {
      this.applySourceToVideoElement();
    }
  }

  private readBufferedEnd(currentPos: number): number {
    const v = this.video;
    if (!v || !v.buffered || v.buffered.length === 0) return 0;
    for (let i = 0; i < v.buffered.length; i++) {
      const start = v.buffered.start(i);
      const end = v.buffered.end(i);
      if (currentPos >= start - 0.5 && currentPos <= end + 0.5) {
        return end;
      }
    }
    return v.buffered.end(v.buffered.length - 1);
  }

  private applySourceToVideoElement(): void {
    const v = this.video;
    if (!v || !this.currentUrl) return;

    this.corsFallbackAttempted = false;
    const isSameOriginOrBlob =
      this.currentUrl.startsWith('/') ||
      this.currentUrl.startsWith('blob:') ||
      this.currentUrl.startsWith(window.location.origin);

    if (isSameOriginOrBlob) {
      v.crossOrigin = 'anonymous';
    } else {
      v.removeAttribute('crossorigin');
    }

    v.setAttribute('data-yumeko-src', this.currentUrl);
    v.src = this.currentUrl;
    v.load();

    void v.play().catch((err: unknown) => {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError') {
        v.muted = true;
        this.callbacks.onTelemetry({ muted: true });
        void v.play().catch(() => {
          this.callbacks.onTelemetry({ paused: true });
        });
      }
    });
  }

  private ensureAudioGraph(): void {
    if (!this.video || this.audioCtx) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(this.video);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -24;
      comp.knee.value = 24;
      comp.ratio.value = 6;
      comp.attack.value = 0.005;
      comp.release.value = 0.25;

      const eq = ctx.createBiquadFilter();
      eq.type = 'peaking';
      eq.frequency.value = 1800;
      eq.Q.value = 1.0;
      eq.gain.value = 3.5;

      const gain = ctx.createGain();
      gain.gain.value = this.volume / 100;

      source.connect(gain);
      gain.connect(ctx.destination);

      this.audioCtx = ctx;
      this.mediaSource = source;
      this.compressor = comp;
      this.dialogueFilter = eq;
      this.gainNode = gain;
      this.applyNightRouting();
    } catch {
      // Cross-origin streams without CORS fall back cleanly to native element audio
    }
  }

  private applyNightRouting(): void {
    if (
      !this.audioCtx ||
      !this.mediaSource ||
      !this.gainNode ||
      !this.compressor ||
      !this.dialogueFilter
    ) {
      return;
    }
    try {
      this.mediaSource.disconnect();
      this.compressor.disconnect();
      this.dialogueFilter.disconnect();
      if (this.nightMode) {
        this.mediaSource.connect(this.compressor);
        this.compressor.connect(this.dialogueFilter);
        this.dialogueFilter.connect(this.gainNode);
      } else {
        this.mediaSource.connect(this.gainNode);
      }
    } catch {
      // Ignore routing errors
    }
  }

  async openLocalFiles(files: FileList | File[]): Promise<void> {
    const arr = Array.from(files);
    const videos = arr.filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
      return MEDIA_EXTS.has(ext) || f.type.startsWith('video/');
    });
    const subs = arr.filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
      return SUB_EXTS.has(ext);
    });

    if (videos.length > 0) {
      videos.sort((a, b) => naturalCompare(a.name, b.name));
      const first = videos[0];
      const url = URL.createObjectURL(first);
      this.objectUrls.push(url);

      const fp = await computeWebFingerprint(first);
      this.playlist = videos.map((f, idx) => {
        const objUrl = idx === 0 ? url : URL.createObjectURL(f);
        if (idx > 0) this.objectUrls.push(objUrl);
        return {
          path: objUrl,
          fileName: f.name,
          episodeLabel: extractEpisodeTag(f.name),
          isCurrent: idx === 0,
          objectUrl: objUrl,
          file: f,
        };
      });
      this.callbacks.onPlaylistChanged(this.playlist);
      this.callbacks.onSpriteSheetChanged?.(null);
      await this.loadSource(url, first.name, fp, []);
    }

    for (const subFile of subs) {
      await this.addExternalSubtitleFile(subFile);
    }
  }

  async openUrl(url: string, title?: string): Promise<void> {
    const cleanTitle = title || url.split('/').pop()?.split('?')[0] || 'Ağ Akışı';
    const fp = `url:${url}`;
    this.callbacks.onSpriteSheetChanged?.(null);
    await this.loadSource(url, cleanTitle, fp, []);
  }

  async loadDemoShowcase(): Promise<void> {
    let chapters: ChapterItem[] = [];
    try {
      const chRes = await fetch('/demo/sf.chapters.json');
      if (chRes.ok) {
        chapters = (await chRes.json()) as ChapterItem[];
      }
    } catch {
      chapters = [];
    }

    this.callbacks.onSpriteSheetChanged?.({
      url: '/demo/sf-sprites.jpg',
      cols: 10,
      rows: 7,
      tileW: 160,
      tileH: 90,
      intervalSec: 5,
    });

    await this.loadSource(
      '/demo/sf.mp4',
      'Sahne & Işık — SF 1080p60 Vitrin Gösterimi',
      'demo:sf-mp4-v2',
      chapters,
    );

    const demoSubs = [
      { url: '/demo/sf.tr.vtt', lang: 'tr', title: 'Türkçe (Varsayılan)' },
      { url: '/demo/sf.en.vtt', lang: 'en', title: 'English' },
      { url: '/demo/sf.jp.vtt', lang: 'ja', title: '日本語 (Japonca)' },
    ];

    for (const item of demoSubs) {
      try {
        const res = await fetch(item.url);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        const text = decodeSubtitleBytes(buf);
        const cues = parseSubtitleText(text);
        const id = this.nextSubId++;
        this.subTracks.push({
          id,
          langCode: item.lang,
          langLabel: localizeLang(item.lang),
          title: item.title,
          codecBadge: 'VTT',
          isExternal: false,
          cues,
        });
      } catch {
        // Ignore missing demo sub
      }
    }

    if (this.subTracks.length > 0) {
      this.activeSid = this.subTracks[0].id;
    }
    this.emitTracks();
    this.emitActiveSubtitles(this.video?.currentTime ?? 0);
  }

  private async loadSource(
    url: string,
    title: string,
    fingerprint: string,
    chapters: ChapterItem[],
  ): Promise<void> {
    this.currentUrl = url;
    this.currentTitle = title;
    this.currentFingerprint = fingerprint;
    this.targetSeekSec = null;
    this.subTracks = [];
    this.nextSubId = 1;
    this.activeSid = null;
    this.secondarySid = null;
    this.subDelaySec = 0;
    this.audioTracks = [];
    this.nextAudioId = 2;
    this.activeAid = 1;
    this.externalAudioEl?.pause();
    if (this.externalAudioEl) {
      this.externalAudioEl.src = '';
    }
    this.selectedQualityId = 'auto';
    this.sourceHeight = 0;
    this.rebuildQualities();
    this.chapters = chapters;
    this.thumbCache.clear();
    this.resetThumbVideo(url);

    const history = await this.getWatchHistory();
    const match = history.find((h) => h.fingerprint === fingerprint && !h.completed);
    const resumeSec = match && match.positionSec > 3 ? match.positionSec : null;
    this.pendingResumeSec = resumeSec;

    this.callbacks.onMediaOpened({
      title,
      path: url,
      resumeFromSec: resumeSec,
      fingerprint,
    });
    this.callbacks.onChaptersChanged(this.chapters);
    this.emitTracks();

    if (match?.nightMode !== undefined) {
      await this.setNightMode(match.nightMode);
    }

    if (this.video) {
      this.applySourceToVideoElement();
    }
  }

  private resetThumbVideo(url: string): void {
    if (!this.thumbVideo) {
      this.thumbVideo = document.createElement('video');
      this.thumbVideo.muted = true;
      this.thumbVideo.preload = 'metadata';
      this.thumbVideo.crossOrigin = 'anonymous';
      this.thumbCanvas = document.createElement('canvas');
      this.thumbCanvas.width = 240;
      this.thumbCanvas.height = 135;
    }
    this.thumbVideo.src = url;
  }

  private emitTracks(): void {
    const defaultAudio: MediaTrack = {
      id: 1,
      trackType: 'audio',
      langCode: 'und',
      langLabel: 'Ana Ses Kanalı',
      title: 'Original / Default',
      codecBadge: 'AAC 2.0',
      channels: '2.0',
      isDefault: true,
      isForced: false,
      isExternal: false,
      isSelected: this.activeAid === 1,
    };

    const extraAudios: MediaTrack[] = this.audioTracks.map((a) => ({
      id: a.id,
      trackType: 'audio',
      langCode: a.langCode,
      langLabel: a.langLabel,
      title: a.title,
      codecBadge: a.codecBadge,
      channels: '2.0',
      isDefault: false,
      isForced: false,
      isExternal: a.isExternal,
      isSelected: a.id === this.activeAid,
    }));

    const subs: MediaTrack[] = this.subTracks.map((s) => ({
      id: s.id,
      trackType: 'sub',
      langCode: s.langCode,
      langLabel: s.langLabel,
      title: s.title,
      codecBadge: s.codecBadge,
      channels: null,
      isDefault: s.id === 1,
      isForced: false,
      isExternal: s.isExternal,
      isSelected: s.id === this.activeSid,
    }));

    this.callbacks.onTracksChanged([defaultAudio, ...extraAudios, ...subs]);
    this.callbacks.onTelemetry({
      aid: this.activeAid,
      sid: this.activeSid,
      secondarySid: this.secondarySid,
      subDelaySec: this.subDelaySec,
    });
  }

  private rebuildQualities(): void {
    const maxH = this.sourceHeight > 0 ? this.sourceHeight : 1080;
    const tiers: QualityOption[] = [{ id: 'auto', label: 'Otomatik', height: null }];
    for (const h of [2160, 1080, 720, 480, 360]) {
      if (h <= maxH) {
        tiers.push({
          id: `${h}p`,
          label: h === 2160 ? '2160p 4K' : `${h}p`,
          height: h,
        });
      }
    }
    this.qualities = tiers;
    this.emitQualities();
  }

  private emitQualities(): void {
    const conn = (navigator as unknown as { connection?: { downlink?: number } }).connection;
    const downlink = conn?.downlink ?? 25;
    let autoTarget = this.sourceHeight > 0 ? `${this.sourceHeight}p` : '1080p';
    if (this.sourceHeight >= 1080 && downlink < 4) autoTarget = '720p';
    if (this.sourceHeight >= 720 && downlink < 1.5) autoTarget = '480p';

    const effective =
      this.selectedQualityId === 'auto'
        ? `Otomatik (${autoTarget})`
        : this.qualities.find((q) => q.id === this.selectedQualityId)?.label || this.selectedQualityId;

    this.callbacks.onQualitiesChanged?.(this.qualities, this.selectedQualityId, effective);
  }

  private syncExternalAudioDrift(videoPos: number): void {
    if (this.activeAid <= 1 || !this.externalAudioEl) return;
    if (Math.abs(this.externalAudioEl.currentTime - videoPos) > 0.16) {
      this.externalAudioEl.currentTime = videoPos;
    }
  }

  private emitActiveSubtitles(posSec: number): void {
    if (!this.callbacks.onSubtitleCues) return;
    const primaryTrack = this.subTracks.find((t) => t.id === this.activeSid);
    const secondaryTrack = this.subTracks.find((t) => t.id === this.secondarySid);
    const primary = primaryTrack ? findActiveCues(primaryTrack.cues, posSec, this.subDelaySec) : [];
    const secondary = secondaryTrack
      ? findActiveCues(secondaryTrack.cues, posSec, this.subDelaySec)
      : [];
    this.callbacks.onSubtitleCues(primary, secondary);
  }

  async togglePlay(): Promise<void> {
    if (!this.video) return;
    if (this.video.paused) {
      await this.video.play();
    } else {
      this.video.pause();
    }
  }

  async setPaused(paused: boolean): Promise<void> {
    if (!this.video) return;
    if (paused) this.video.pause();
    else await this.video.play();
  }

  async seek(positionSec: number): Promise<void> {
    if (!this.video) return;
    const dur =
      Number.isFinite(this.video.duration) && this.video.duration > 0
        ? this.video.duration
        : Math.max(positionSec, 0);
    const clamped = Math.max(0, Math.min(dur, positionSec));
    this.targetSeekSec = clamped;
    this.lastSeekTs = performance.now();
    this.video.currentTime = clamped;
    if (this.activeAid > 1 && this.externalAudioEl) {
      this.externalAudioEl.currentTime = clamped;
    }
    this.callbacks.onTelemetry({ positionSec: clamped });
    this.emitActiveSubtitles(clamped);
  }

  async seekRelative(deltaSec: number): Promise<void> {
    if (!this.video) return;
    const base = this.targetSeekSec ?? this.video.currentTime ?? 0;
    await this.seek(base + deltaSec);
  }

  async frameStep(forward: boolean): Promise<void> {
    if (!this.video) return;
    this.video.pause();
    const base = this.targetSeekSec ?? this.video.currentTime ?? 0;
    await this.seek(base + (forward ? 1 / 60 : -1 / 60));
  }

  async setVolume(volume: number): Promise<void> {
    this.volume = Math.max(0, Math.min(150, volume));
    if (this.video) {
      this.video.volume = Math.min(1, this.volume / 100);
      if (this.volume > 0 && this.video.muted && this.activeAid === 1) {
        this.video.muted = false;
      }
    }
    if (this.externalAudioEl) {
      this.externalAudioEl.volume = Math.min(1, this.volume / 100);
    }
    if (this.gainNode) {
      this.gainNode.gain.value = this.volume / 100;
    }
    this.callbacks.onTelemetry({ volume: this.volume });
  }

  async toggleMute(): Promise<void> {
    if (!this.video) return;
    const nextMuted = !this.video.muted;
    this.video.muted = this.activeAid > 1 ? true : nextMuted;
    if (this.externalAudioEl) {
      this.externalAudioEl.muted = nextMuted;
    }
    this.callbacks.onTelemetry({ muted: nextMuted });
  }

  async setSpeed(speed: number): Promise<void> {
    if (!this.video) return;
    const clamped = Math.max(0.25, Math.min(4.0, speed));
    this.video.playbackRate = clamped;
    if (this.externalAudioEl) {
      this.externalAudioEl.playbackRate = clamped;
    }
    this.callbacks.onTelemetry({ speed: clamped });
  }

  async setAudioTrack(aid: number): Promise<void> {
    this.activeAid = aid;
    if (aid === 1) {
      this.externalAudioEl?.pause();
      if (this.video) this.video.muted = false;
    } else {
      const track = this.audioTracks.find((a) => a.id === aid);
      if (track?.objectUrl) {
        if (!this.externalAudioEl) {
          this.externalAudioEl = new Audio();
        }
        if (this.externalAudioEl.src !== track.objectUrl) {
          this.externalAudioEl.src = track.objectUrl;
        }
        this.externalAudioEl.playbackRate = this.video?.playbackRate ?? 1.0;
        this.externalAudioEl.volume = Math.min(1, this.volume / 100);
        this.externalAudioEl.currentTime = this.video?.currentTime ?? 0;
        if (this.video) this.video.muted = true;
        if (this.video && !this.video.paused) {
          void this.externalAudioEl.play().catch(() => {});
        }
      }
    }
    this.emitTracks();
  }

  async addExternalAudioFile(file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    this.objectUrls.push(url);
    const ext = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';
    const id = this.nextAudioId++;

    this.audioTracks.push({
      id,
      langCode: null,
      langLabel: 'Harici Dublaj',
      title: file.name,
      codecBadge: ext,
      isExternal: true,
      objectUrl: url,
    });
    await this.setAudioTrack(id);
    this.callbacks.onToast?.(`Dublaj eklendi: ${file.name}`);
  }

  async setQuality(qualityId: string): Promise<void> {
    this.selectedQualityId = qualityId;
    this.emitQualities();
    const label =
      qualityId === 'auto'
        ? 'Kalite: Otomatik'
        : `Kalite: ${qualityId}`;
    this.callbacks.onToast?.(label);
  }

  async setSubtitleTrack(sid: number | null): Promise<void> {
    this.activeSid = sid;
    this.emitTracks();
    this.emitActiveSubtitles(this.targetSeekSec ?? this.video?.currentTime ?? 0);
  }

  async setSecondarySubtitleTrack(sid: number | null): Promise<void> {
    this.secondarySid = sid;
    this.emitTracks();
    this.emitActiveSubtitles(this.targetSeekSec ?? this.video?.currentTime ?? 0);
  }

  async addExternalSubtitleFile(file: File): Promise<void> {
    const buf = await file.arrayBuffer();
    const text = decodeSubtitleBytes(buf);
    const cues = parseSubtitleText(text);
    const ext = file.name.split('.').pop()?.toUpperCase() || 'SRT';
    const id = this.nextSubId++;

    this.subTracks.push({
      id,
      langCode: null,
      langLabel: 'Harici Altyazı',
      title: file.name,
      codecBadge: ext,
      isExternal: true,
      cues,
    });
    this.activeSid = id;
    this.emitTracks();
    this.emitActiveSubtitles(this.targetSeekSec ?? this.video?.currentTime ?? 0);
    this.callbacks.onToast?.(`Altyazı eklendi: ${file.name}`);
  }

  async setSubtitleDelay(delaySec: number): Promise<void> {
    this.subDelaySec = Math.round(delaySec * 1000) / 1000;
    this.callbacks.onTelemetry({ subDelaySec: this.subDelaySec });
    this.emitActiveSubtitles(this.targetSeekSec ?? this.video?.currentTime ?? 0);
  }

  async setNightMode(enabled: boolean): Promise<void> {
    this.nightMode = enabled;
    this.ensureAudioGraph();
    this.applyNightRouting();
  }

  async setVideoFilter(_filter: VideoFilterConfig): Promise<void> {
    // Handled reactively by WebVideoStage CSS filter & aspect classes
  }

  async getHoverThumbnail(timestampSec: number): Promise<string | null> {
    const bucket = Math.floor(Math.max(0, timestampSec) / 2) * 2;
    const cached = this.thumbCache.get(bucket);
    if (cached) {
      this.thumbCache.delete(bucket);
      this.thumbCache.set(bucket, cached);
      return cached;
    }

    const tv = this.thumbVideo;
    const canvas = this.thumbCanvas;
    if (!tv || !canvas || !this.currentUrl) return null;

    this.thumbLock = this.thumbLock.then(
      () =>
        new Promise<string | null>((resolve) => {
          const hit = this.thumbCache.get(bucket);
          if (hit) {
            resolve(hit);
            return;
          }
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }

          let settled = false;
          const cleanup = () => {
            tv.removeEventListener('seeked', onSeeked);
            clearTimeout(timer);
          };

          const onSeeked = () => {
            if (settled) return;
            settled = true;
            cleanup();
            try {
              ctx.drawImage(tv, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
              if (this.thumbCache.size >= 64) {
                const oldestKey = this.thumbCache.keys().next().value;
                if (oldestKey !== undefined) this.thumbCache.delete(oldestKey);
              }
              this.thumbCache.set(bucket, dataUrl);
              resolve(dataUrl);
            } catch {
              resolve(null);
            }
          };

          const timer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              cleanup();
              resolve(null);
            }
          }, 450);

          tv.addEventListener('seeked', onSeeked);
          try {
            tv.currentTime = bucket;
          } catch {
            settled = true;
            cleanup();
            resolve(null);
          }
        }),
    );

    return this.thumbLock;
  }

  private maybePersistProgress(pos: number, dur: number): void {
    const now = Date.now();
    if (now - this.lastSavedAt < 4000) return;
    this.lastSavedAt = now;
    this.writeHistory(pos, dur);
  }

  private persistProgressNow(): void {
    if (!this.video) return;
    const pos = this.video.currentTime || 0;
    const dur = Number.isFinite(this.video.duration) ? this.video.duration : 0;
    this.writeHistory(pos, dur);
  }

  private writeHistory(pos: number, dur: number): void {
    if (!this.currentFingerprint || dur <= 1 || pos < 1) return;
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const list: WatchHistoryEntry[] = raw ? JSON.parse(raw) : [];
      const completed = pos / dur >= 0.95;

      let posterDataUrl: string | undefined;
      if (this.video && this.video.videoWidth > 0) {
        try {
          const c = document.createElement('canvas');
          c.width = 240;
          c.height = 135;
          c.getContext('2d')?.drawImage(this.video, 0, 0, 240, 135);
          posterDataUrl = c.toDataURL('image/jpeg', 0.65);
        } catch {
          posterDataUrl = undefined;
        }
      }

      const entry: WatchHistoryEntry = {
        fingerprint: this.currentFingerprint,
        fileName: this.currentTitle,
        filePath: this.currentUrl,
        positionSec: pos,
        durationSec: dur,
        aid: 1,
        sid: this.activeSid,
        secondarySid: this.secondarySid,
        subDelaySec: this.subDelaySec,
        nightMode: this.nightMode,
        updatedAt: Date.now(),
        completed,
        posterDataUrl,
      };

      const filtered = list.filter((e) => e.fingerprint !== entry.fingerprint);
      filtered.unshift(entry);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered.slice(0, 24)));
    } catch {
      // Ignore quota errors
    }
  }

  async getWatchHistory(): Promise<WatchHistoryEntry[]> {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const list: WatchHistoryEntry[] = raw ? JSON.parse(raw) : [];
      return list.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      return [];
    }
  }

  async removeWatchHistory(fingerprint: string): Promise<void> {
    try {
      const list = await this.getWatchHistory();
      localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(list.filter((e) => e.fingerprint !== fingerprint)),
      );
    } catch {
      // Ignore
    }
  }

  async setUiIdleState(_idle: boolean): Promise<void> {
    // Cursor hiding handled in CSS on the player stage
  }

  async takeScreenshot(_withSubtitles: boolean): Promise<string | null> {
    if (!this.video || this.video.videoWidth === 0) return null;
    try {
      const c = document.createElement('canvas');
      c.width = this.video.videoWidth;
      c.height = this.video.videoHeight;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(this.video, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `yumeko-${Math.floor(Date.now() / 1000)}.png`;
      a.click();
      return a.download;
    } catch {
      return null;
    }
  }

  private async acquireWakeLock(): Promise<void> {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch {
      // Ignore permission errors
    }
  }

  private releaseWakeLock(): void {
    if (this.wakeLock) {
      void this.wakeLock.release();
      this.wakeLock = null;
    }
  }

  private setupMediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => void this.setPaused(false));
    navigator.mediaSession.setActionHandler('pause', () => void this.setPaused(true));
    navigator.mediaSession.setActionHandler('seekbackward', () => void this.seekRelative(-10));
    navigator.mediaSession.setActionHandler('seekforward', () => void this.seekRelative(10));
  }

  destroy(): void {
    this.detachListeners?.();
    this.releaseWakeLock();
    for (const url of this.objectUrls) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls = [];
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
