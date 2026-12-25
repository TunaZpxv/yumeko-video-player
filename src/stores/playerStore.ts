import { create } from 'zustand';
import type {
  ChapterItem,
  MediaTrack,
  PlaylistItem,
  QualityOption,
  RuntimeKind,
  SpriteSheetConfig,
  VideoFilterConfig,
  WatchHistoryEntry,
} from '../engines/types';

export type ActivePopover =
  | 'none'
  | 'audio-sub'
  | 'speed'
  | 'playlist'
  | 'video-eq'
  | 'quality'
  | 'settings'
  | 'chapters'
  | 'shortcuts'
  | 'url';

export type MiniPlayerSize = 'sm' | 'md' | 'lg';
export type PlayerViewMode = 'inline' | 'fullscreen' | 'mini';

export interface StatusPulse {
  id: number;
  icon:
    | 'play'
    | 'pause'
    | 'seek-back'
    | 'seek-fwd'
    | 'volume'
    | 'mute'
    | 'night'
    | 'sub'
    | 'speed'
    | 'camera'
    | 'mini'
    | 'fullscreen'
    | 'lock'
    | 'brightness';
  label: string;
}

const DEFAULT_VIDEO_FILTER: VideoFilterConfig = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  aspectMode: 'contain',
};

interface PlayerUiState {
  runtimeKind: RuntimeKind;
  hasMedia: boolean;
  mediaTitle: string;
  mediaPath: string;
  paused: boolean;
  isBuffering: boolean;
  durationSec: number;
  bufferedSec: number;
  displayTimeSec: number; // 1Hz integer seconds for zero-rerender HUD
  volume: number;
  muted: boolean;
  speed: number;
  subDelaySec: number;
  videoWidth: number;
  videoHeight: number;
  hwdecCurrent: string;
  aid: number | null;
  sid: number | null;
  secondarySid: number | null;
  tracks: MediaTrack[];
  chapters: ChapterItem[];
  playlist: PlaylistItem[];
  qualities: QualityOption[];
  selectedQualityId: string;
  effectiveQualityLabel: string;
  watchHistory: WatchHistoryEntry[];
  videoFilter: VideoFilterConfig;
  spriteSheet: SpriteSheetConfig | null;
  nightMode: boolean;
  isFullscreen: boolean;
  isPip: boolean;
  isScreenLocked: boolean;
  viewMode: PlayerViewMode;
  miniPlayerSize: MiniPlayerSize;
  showStatsForNerds: boolean;
  showRemainingTime: boolean;
  activePopover: ActivePopover;
  isHold2x: boolean;
  primarySubLines: string[];
  secondarySubLines: string[];
  resumePromptSec: number | null;
  toastMessage: string | null;
  statusPulse: StatusPulse | null;
  dismissedNextEpisode: boolean;

  setRuntimeKind: (kind: RuntimeKind) => void;
  setMediaOpened: (title: string, path: string, resumeFromSec: number | null) => void;
  clearMedia: () => void;
  applyTelemetry: (
    partial: Partial<{
      positionSec: number;
      durationSec: number;
      bufferedSec: number;
      buffering: boolean;
      paused: boolean;
      volume: number;
      muted: boolean;
      speed: number;
      subDelaySec: number;
      videoWidth: number;
      videoHeight: number;
      hwdecCurrent: string;
      aid: number | null;
      sid: number | null;
      secondarySid: number | null;
    }>,
  ) => void;
  setTracks: (tracks: MediaTrack[]) => void;
  setChapters: (chapters: ChapterItem[]) => void;
  setPlaylist: (playlist: PlaylistItem[]) => void;
  setQualities: (
    qualities: QualityOption[],
    selectedId: string,
    effectiveLabel: string,
  ) => void;
  setWatchHistory: (entries: WatchHistoryEntry[]) => void;
  setVideoFilter: (partial: Partial<VideoFilterConfig>) => void;
  resetVideoFilter: () => void;
  setSpriteSheet: (sheet: SpriteSheetConfig | null) => void;
  setNightMode: (enabled: boolean) => void;
  setFullscreen: (fs: boolean) => void;
  setPip: (pip: boolean) => void;
  setScreenLocked: (locked: boolean) => void;
  setViewMode: (mode: PlayerViewMode) => void;
  cycleMiniPlayerSize: () => void;
  toggleStatsForNerds: () => void;
  toggleRemainingTime: () => void;
  setActivePopover: (p: ActivePopover) => void;
  setHold2x: (holding: boolean) => void;
  setSubtitleLines: (primary: string[], secondary: string[]) => void;
  dismissResumePrompt: () => void;
  setToast: (msg: string | null) => void;
  triggerPulse: (icon: StatusPulse['icon'], label: string) => void;
  setDismissedNextEpisode: (v: boolean) => void;
}

let pulseSeq = 1;

export const usePlayerStore = create<PlayerUiState>((set) => ({
  runtimeKind: 'web',
  hasMedia: false,
  mediaTitle: '',
  mediaPath: '',
  paused: true,
  isBuffering: false,
  durationSec: 0,
  bufferedSec: 0,
  displayTimeSec: 0,
  volume: 100,
  muted: false,
  speed: 1.0,
  subDelaySec: 0,
  videoWidth: 0,
  videoHeight: 0,
  hwdecCurrent: '',
  aid: null,
  sid: null,
  secondarySid: null,
  tracks: [],
  chapters: [],
  playlist: [],
  qualities: [{ id: 'auto', label: 'Otomatik', height: null }],
  selectedQualityId: 'auto',
  effectiveQualityLabel: 'Otomatik',
  watchHistory: [],
  videoFilter: DEFAULT_VIDEO_FILTER,
  spriteSheet: null,
  nightMode: false,
  isFullscreen: false,
  isPip: false,
  isScreenLocked: false,
  viewMode: 'inline',
  miniPlayerSize: 'md',
  showStatsForNerds: false,
  showRemainingTime: false,
  activePopover: 'none',
  isHold2x: false,
  primarySubLines: [],
  secondarySubLines: [],
  resumePromptSec: null,
  toastMessage: null,
  statusPulse: null,
  dismissedNextEpisode: false,

  setRuntimeKind: (runtimeKind) => set({ runtimeKind }),
  setMediaOpened: (mediaTitle, mediaPath, resumePromptSec) =>
    set({
      hasMedia: true,
      mediaTitle,
      mediaPath,
      paused: false,
      isBuffering: false,
      bufferedSec: 0,
      displayTimeSec: Math.floor(resumePromptSec ?? 0),
      resumePromptSec,
      dismissedNextEpisode: false,
      viewMode: 'inline',
      activePopover: 'none',
    }),
  clearMedia: () =>
    set({
      hasMedia: false,
      mediaTitle: '',
      mediaPath: '',
      paused: true,
      isBuffering: false,
      durationSec: 0,
      bufferedSec: 0,
      displayTimeSec: 0,
      tracks: [],
      chapters: [],
      spriteSheet: null,
      primarySubLines: [],
      secondarySubLines: [],
      viewMode: 'inline',
      isFullscreen: false,
      activePopover: 'none',
    }),
  applyTelemetry: (partial) =>
    set((state) => {
      const next: Partial<PlayerUiState> = {};
      if (
        partial.durationSec !== undefined &&
        Math.abs(partial.durationSec - state.durationSec) > 0.05
      ) {
        next.durationSec = partial.durationSec;
      }
      if (
        partial.bufferedSec !== undefined &&
        Math.abs(partial.bufferedSec - state.bufferedSec) > 0.25
      ) {
        next.bufferedSec = partial.bufferedSec;
      }
      if (partial.buffering !== undefined && partial.buffering !== state.isBuffering) {
        next.isBuffering = partial.buffering;
      }
      if (partial.positionSec !== undefined) {
        const floored = Math.floor(partial.positionSec);
        if (floored !== state.displayTimeSec) {
          next.displayTimeSec = floored;
        }
      }
      if (partial.paused !== undefined && partial.paused !== state.paused) {
        next.paused = partial.paused;
      }
      if (
        partial.volume !== undefined &&
        Math.round(partial.volume) !== Math.round(state.volume)
      ) {
        next.volume = partial.volume;
      }
      if (partial.muted !== undefined && partial.muted !== state.muted) {
        next.muted = partial.muted;
      }
      if (partial.speed !== undefined && Math.abs(partial.speed - state.speed) > 0.01) {
        next.speed = partial.speed;
      }
      if (
        partial.subDelaySec !== undefined &&
        Math.abs(partial.subDelaySec - state.subDelaySec) > 0.005
      ) {
        next.subDelaySec = partial.subDelaySec;
      }
      if (partial.videoWidth !== undefined && partial.videoWidth !== state.videoWidth) {
        next.videoWidth = partial.videoWidth;
      }
      if (partial.videoHeight !== undefined && partial.videoHeight !== state.videoHeight) {
        next.videoHeight = partial.videoHeight;
      }
      if (partial.hwdecCurrent !== undefined && partial.hwdecCurrent !== state.hwdecCurrent) {
        next.hwdecCurrent = partial.hwdecCurrent;
      }
      if (partial.aid !== undefined && partial.aid !== state.aid) next.aid = partial.aid;
      if (partial.sid !== undefined && partial.sid !== state.sid) next.sid = partial.sid;
      if (
        partial.secondarySid !== undefined &&
        partial.secondarySid !== state.secondarySid
      ) {
        next.secondarySid = partial.secondarySid;
      }
      return Object.keys(next).length > 0 ? next : state;
    }),
  setTracks: (tracks) => set({ tracks }),
  setChapters: (chapters) => set({ chapters }),
  setPlaylist: (playlist) => set({ playlist }),
  setQualities: (qualities, selectedQualityId, effectiveQualityLabel) =>
    set({ qualities, selectedQualityId, effectiveQualityLabel }),
  setWatchHistory: (watchHistory) => set({ watchHistory }),
  setVideoFilter: (partial) =>
    set((s) => ({ videoFilter: { ...s.videoFilter, ...partial } })),
  resetVideoFilter: () => set({ videoFilter: DEFAULT_VIDEO_FILTER }),
  setSpriteSheet: (spriteSheet) => set({ spriteSheet }),
  setNightMode: (nightMode) => set({ nightMode }),
  setFullscreen: (isFullscreen) => set({ isFullscreen }),
  setPip: (isPip) => set({ isPip }),
  setScreenLocked: (isScreenLocked) =>
    set((s) => ({
      isScreenLocked,
      activePopover: isScreenLocked ? 'none' : s.activePopover,
    })),
  setViewMode: (viewMode) =>
    set((s) => ({
      viewMode,
      isFullscreen: viewMode === 'fullscreen',
      activePopover: viewMode === 'mini' ? 'none' : s.activePopover,
    })),
  cycleMiniPlayerSize: () =>
    set((s) => ({
      miniPlayerSize:
        s.miniPlayerSize === 'sm' ? 'md' : s.miniPlayerSize === 'md' ? 'lg' : 'sm',
    })),
  toggleStatsForNerds: () => set((s) => ({ showStatsForNerds: !s.showStatsForNerds })),
  toggleRemainingTime: () => set((s) => ({ showRemainingTime: !s.showRemainingTime })),
  setActivePopover: (activePopover) => set({ activePopover }),
  setHold2x: (isHold2x) => set({ isHold2x }),
  setSubtitleLines: (primarySubLines, secondarySubLines) =>
    set({ primarySubLines, secondarySubLines }),
  dismissResumePrompt: () => set({ resumePromptSec: null }),
  setToast: (toastMessage) => set({ toastMessage }),
  triggerPulse: (icon, label) => set({ statusPulse: { id: ++pulseSeq, icon, label } }),
  setDismissedNextEpisode: (dismissedNextEpisode) => set({ dismissedNextEpisode }),
}));
