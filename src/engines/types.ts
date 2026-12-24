export type RuntimeKind = 'tauri-mpv' | 'web';

export interface MediaTrack {
  id: number;
  trackType: 'audio' | 'sub' | 'video';
  langCode: string | null;
  langLabel: string;
  title: string | null;
  codecBadge: string | null;
  channels: string | null;
  isDefault: boolean;
  isForced: boolean;
  isExternal: boolean;
  isSelected: boolean;
}

export interface ChapterItem {
  id: number;
  title: string;
  startSec: number;
  endSec: number;
  kind: 'intro' | 'credits' | 'content';
}

export interface PlaylistItem {
  path: string;
  fileName: string;
  episodeLabel: string | null;
  isCurrent: boolean;
  objectUrl?: string;
  file?: File;
}

export interface WatchHistoryEntry {
  fingerprint: string;
  fileName: string;
  filePath: string;
  positionSec: number;
  durationSec: number;
  aid: number | null;
  sid: number | null;
  secondarySid: number | null;
  subDelaySec: number;
  nightMode: boolean;
  updatedAt: number;
  completed: boolean;
  posterDataUrl?: string;
}

export type AspectMode = 'contain' | 'cover' | '16:9' | '21:9';

export interface VideoFilterConfig {
  brightness: number; // 50..150 (100 default)
  contrast: number; // 50..150 (100 default)
  saturation: number; // 0..200 (100 default)
  aspectMode: AspectMode;
}

export interface SpriteSheetConfig {
  url: string;
  cols: number;
  rows: number;
  tileW: number;
  tileH: number;
  intervalSec: number;
}

export interface QualityOption {
  id: string; // 'auto' | '2160p' | '1080p' | '720p' | '480p' | '360p'
  label: string;
  height: number | null;
}

export interface SubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface EngineTelemetry {
  positionSec: number;
  durationSec: number;
  bufferedSec: number;
  buffering: boolean;
  paused: boolean;
  volume: number; // 0..150
  muted: boolean;
  speed: number;
  subDelaySec: number;
  videoWidth: number;
  videoHeight: number;
  hwdecCurrent: string;
  aid: number | null;
  sid: number | null;
  secondarySid: number | null;
}

export interface PlayerCallbacks {
  onTelemetry: (t: Partial<EngineTelemetry>) => void;
  onTracksChanged: (tracks: MediaTrack[]) => void;
  onChaptersChanged: (chapters: ChapterItem[]) => void;
  onPlaylistChanged: (items: PlaylistItem[]) => void;
  onQualitiesChanged?: (
    qualities: QualityOption[],
    selectedId: string,
    effectiveLabel: string,
  ) => void;
  onSpriteSheetChanged?: (sheet: SpriteSheetConfig | null) => void;
  onMediaOpened: (info: {
    title: string;
    path: string;
    resumeFromSec: number | null;
    fingerprint: string | null;
  }) => void;
  onEndReached: () => void;
  onSubtitleCues?: (primary: string[], secondary: string[]) => void;
  onToast?: (message: string) => void;
}

export interface PlayerEngine {
  readonly kind: RuntimeKind;
  init(callbacks: PlayerCallbacks): Promise<void>;
  attachVideoElement?(video: HTMLVideoElement): void;
  openLocalFiles?(files: FileList | File[]): Promise<void>;
  openFilePath?(path: string): Promise<void>;
  openUrl(url: string, title?: string): Promise<void>;
  loadDemoShowcase(): Promise<void>;
  togglePlay(): Promise<void>;
  setPaused(paused: boolean): Promise<void>;
  seek(positionSec: number, exact?: boolean): Promise<void>;
  seekRelative(deltaSec: number): Promise<void>;
  frameStep(forward: boolean): Promise<void>;
  setVolume(volume: number): Promise<void>;
  toggleMute(): Promise<void>;
  setSpeed(speed: number): Promise<void>;
  setAudioTrack(aid: number): Promise<void>;
  addExternalAudioFile?(file: File): Promise<void>;
  addExternalAudioPath?(path: string): Promise<void>;
  setQuality?(qualityId: string): Promise<void>;
  setSubtitleTrack(sid: number | null): Promise<void>;
  setSecondarySubtitleTrack(sid: number | null): Promise<void>;
  addExternalSubtitleFile?(file: File): Promise<void>;
  addExternalSubtitlePath?(path: string): Promise<void>;
  setSubtitleDelay(delaySec: number): Promise<void>;
  setNightMode(enabled: boolean): Promise<void>;
  setVideoFilter?(filter: VideoFilterConfig): Promise<void>;
  setMiniWindowMode?(enabled: boolean): Promise<void>;
  getHoverThumbnail(timestampSec: number): Promise<string | null>;
  getWatchHistory(): Promise<WatchHistoryEntry[]>;
  removeWatchHistory(fingerprint: string): Promise<void>;
  setUiIdleState(idle: boolean): Promise<void>;
  takeScreenshot(withSubtitles: boolean): Promise<string | null>;
  destroy(): void;
}
