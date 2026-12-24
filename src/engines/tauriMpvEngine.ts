import { Channel, invoke } from '@tauri-apps/api/core';
import { LogicalSize } from '@tauri-apps/api/dpi';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  ChapterItem,
  MediaTrack,
  PlayerCallbacks,
  PlayerEngine,
  PlaylistItem,
  QualityOption,
  WatchHistoryEntry,
} from './types';

type RustEngineEvent =
  | {
      type: 'telemetry';
      positionSec: number;
      durationSec: number;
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
    }
  | { type: 'tracksChanged'; tracks: MediaTrack[] }
  | { type: 'chaptersChanged'; chapters: ChapterItem[] }
  | { type: 'fileLoaded'; path: string; title: string; durationSec: number }
  | { type: 'endReached'; reason: string };

interface OpenMediaResult {
  fingerprint: string | null;
  resumeEntry: WatchHistoryEntry | null;
  playlist: PlaylistItem[];
}

const SUB_EXTS = new Set(['srt', 'ass', 'ssa', 'vtt', 'sub']);

export class TauriMpvEngine implements PlayerEngine {
  readonly kind = 'tauri-mpv' as const;

  private callbacks!: PlayerCallbacks;
  private currentPath = '';
  private currentTitle = '';
  private currentFingerprint: string | null = null;
  private isPaused = true;
  private lastTelemetry = {
    positionSec: 0,
    durationSec: 0,
    aid: null as number | null,
    sid: null as number | null,
    secondarySid: null as number | null,
    subDelaySec: 0,
  };
  private nightMode = false;
  private saveTimer: number | null = null;
  private unlistenDrop: (() => void) | null = null;

  async init(callbacks: PlayerCallbacks): Promise<void> {
    this.callbacks = callbacks;

    const channel = new Channel<RustEngineEvent>();
    channel.onmessage = (msg) => {
      switch (msg.type) {
        case 'telemetry':
          this.isPaused = msg.paused;
          this.lastTelemetry = {
            positionSec: msg.positionSec,
            durationSec: msg.durationSec,
            aid: msg.aid,
            sid: msg.sid,
            secondarySid: msg.secondarySid,
            subDelaySec: msg.subDelaySec,
          };
          this.callbacks.onTelemetry(msg);
          break;
        case 'tracksChanged':
          this.callbacks.onTracksChanged(msg.tracks);
          break;
        case 'chaptersChanged':
          this.callbacks.onChaptersChanged(msg.chapters);
          break;
        case 'fileLoaded':
          this.currentTitle = msg.title;
          break;
        case 'endReached':
          void this.saveProgressNow();
          this.callbacks.onEndReached();
          break;
      }
    };

    await invoke('attach_telemetry_channel', { channel });

    try {
      const webview = getCurrentWebview();
      this.unlistenDrop = await webview.onDragDropEvent((event) => {
        if (event.payload.type === 'drop' && event.payload.paths.length > 0) {
          const first = event.payload.paths[0];
          const ext = first.split('.').pop()?.toLowerCase() ?? '';
          if (SUB_EXTS.has(ext)) {
            void this.addExternalSubtitlePath(first);
          } else {
            void this.openFilePath(first);
          }
        }
      });
    } catch {
      // Non-fatal if drag-drop listener is unavailable
    }

    this.saveTimer = window.setInterval(() => {
      void this.saveProgressNow();
    }, 5000);
  }

  async openFilePath(path: string): Promise<void> {
    this.currentPath = path;
    const fileName = path.split(/[\\/]/).pop() || path;
    this.currentTitle = fileName;

    const res = await invoke<OpenMediaResult>('mpv_open_media', { path });
    this.currentFingerprint = res.fingerprint;
    this.callbacks.onPlaylistChanged(res.playlist);
    this.callbacks.onSpriteSheetChanged?.(null);

    const resumeSec =
      res.resumeEntry && res.resumeEntry.positionSec > 3 ? res.resumeEntry.positionSec : null;

    this.callbacks.onMediaOpened({
      title: fileName,
      path,
      resumeFromSec: resumeSec,
      fingerprint: res.fingerprint,
    });
  }

  async openUrl(url: string, title?: string): Promise<void> {
    this.currentPath = url;
    this.currentTitle = title || url;
    this.currentFingerprint = null;
    this.callbacks.onSpriteSheetChanged?.(null);
    await invoke<OpenMediaResult>('mpv_open_media', { path: url });
    this.callbacks.onMediaOpened({
      title: this.currentTitle,
      path: url,
      resumeFromSec: null,
      fingerprint: null,
    });
  }

  async loadDemoShowcase(): Promise<void> {
    const demoUrl = `${window.location.origin}/demo/sf.mp4`;
    this.callbacks.onSpriteSheetChanged?.({
      url: '/demo/sf-sprites.jpg',
      cols: 10,
      rows: 7,
      tileW: 160,
      tileH: 90,
      intervalSec: 5,
    });
    await this.openUrl(demoUrl, 'Sahne & Işık — SF 1080p60 Vitrin Gösterimi');
  }

  async togglePlay(): Promise<void> {
    await this.setPaused(!this.isPaused);
  }

  async setPaused(paused: boolean): Promise<void> {
    this.isPaused = paused;
    await invoke('mpv_set_paused', { paused });
    if (paused) void this.saveProgressNow();
  }

  async seek(positionSec: number, exact = false): Promise<void> {
    await invoke('mpv_seek', { positionSec, exact });
  }

  async seekRelative(deltaSec: number): Promise<void> {
    await invoke('mpv_seek_relative', { deltaSec });
  }

  async frameStep(forward: boolean): Promise<void> {
    await invoke('mpv_frame_step', { forward });
  }

  async setVolume(volume: number): Promise<void> {
    await invoke('mpv_set_volume', { volume });
  }

  async toggleMute(): Promise<void> {
    // Toggled via store state in App
  }

  async setSpeed(speed: number): Promise<void> {
    await invoke('mpv_set_speed', { speed });
  }

  async setAudioTrack(aid: number): Promise<void> {
    await invoke('mpv_set_audio_track', { aid });
  }

  async addExternalAudioPath(path: string): Promise<void> {
    await invoke('mpv_add_external_audio', { path });
    this.callbacks.onToast?.('Harici dublaj eklendi');
  }

  async setQuality(qualityId: string): Promise<void> {
    const qualities: QualityOption[] = [
      { id: 'auto', label: 'Otomatik', height: null },
      { id: '2160p', label: '2160p 4K', height: 2160 },
      { id: '1080p', label: '1080p', height: 1080 },
      { id: '720p', label: '720p', height: 720 },
      { id: '480p', label: '480p', height: 480 },
    ];
    this.callbacks.onQualitiesChanged?.(
      qualities,
      qualityId,
      qualityId === 'auto' ? 'Otomatik (Native)' : qualityId,
    );
  }

  async setSubtitleTrack(sid: number | null): Promise<void> {
    await invoke('mpv_set_subtitle_track', { sid });
  }

  async setSecondarySubtitleTrack(sid: number | null): Promise<void> {
    await invoke('mpv_set_secondary_subtitle_track', { sid });
  }

  async addExternalSubtitlePath(path: string): Promise<void> {
    await invoke('mpv_add_external_subtitle', { path });
    this.callbacks.onToast?.('Harici altyazı UTF-8 olarak yüklendi');
  }

  async setSubtitleDelay(delaySec: number): Promise<void> {
    await invoke('mpv_set_sub_delay', { delaySec });
  }

  async setNightMode(enabled: boolean): Promise<void> {
    this.nightMode = enabled;
    await invoke('mpv_set_night_mode', { enabled });
  }

  async setMiniWindowMode(enabled: boolean): Promise<void> {
    try {
      const win = getCurrentWindow();
      await win.setAlwaysOnTop(enabled);
      await win.setSize(
        enabled ? new LogicalSize(420, 236) : new LogicalSize(1280, 760),
      );
    } catch {
      // Ignore if window resize is restricted
    }
  }

  async getHoverThumbnail(timestampSec: number): Promise<string | null> {
    if (!this.currentPath) return null;
    return invoke<string | null>('get_hover_thumbnail', {
      path: this.currentPath,
      timestampSec,
    });
  }

  async getWatchHistory(): Promise<WatchHistoryEntry[]> {
    return invoke<WatchHistoryEntry[]>('get_watch_history');
  }

  async removeWatchHistory(fingerprint: string): Promise<void> {
    await invoke('remove_watch_history', { fingerprint });
  }

  async setUiIdleState(idle: boolean): Promise<void> {
    await invoke('set_ui_idle_state', { idle });
  }

  async takeScreenshot(withSubtitles: boolean): Promise<string | null> {
    return invoke<string>('take_screenshot', { withSubtitles });
  }

  private async saveProgressNow(): Promise<void> {
    if (!this.currentFingerprint || this.lastTelemetry.durationSec <= 1) return;
    await invoke('save_watch_progress', {
      entry: {
        fingerprint: this.currentFingerprint,
        fileName: this.currentTitle,
        filePath: this.currentPath,
        positionSec: this.lastTelemetry.positionSec,
        durationSec: this.lastTelemetry.durationSec,
        aid: this.lastTelemetry.aid,
        sid: this.lastTelemetry.sid,
        secondarySid: this.lastTelemetry.secondarySid,
        subDelaySec: this.lastTelemetry.subDelaySec,
        nightMode: this.nightMode,
        updatedAt: Math.floor(Date.now() / 1000),
        completed: false,
      },
    }).catch(() => {});
  }

  destroy(): void {
    if (this.saveTimer !== null) clearInterval(this.saveTimer);
    if (this.unlistenDrop) this.unlistenDrop();
  }
}
