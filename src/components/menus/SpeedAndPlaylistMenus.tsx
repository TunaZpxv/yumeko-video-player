import React, { useRef, useState } from 'react';
import {
  AudioLines,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Keyboard,
  Link2,
  Lock,
  Maximize2,
  Minus,
  Moon,
  Play,
  Plus,
  RotateCw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { PLAYER_CONFIG } from '../../config/playerConfig';
import { usePlayerStore } from '../../stores/playerStore';

const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0];

export const SpeedPopover: React.FC<{ onSelectSpeed: (s: number) => void }> = ({
  onSelectSpeed,
}) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const speed = usePlayerStore((s) => s.speed);

  if (activePopover !== 'speed') return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/55"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setActivePopover('none')}
      />
      <div
        role="dialog"
        aria-label="Oynatma Hızı"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[82dvh] w-full max-w-md rounded-t-3xl bg-[#1F1F1F] p-4 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl ring-1 ring-white/10 animate-sheet-up sm:bottom-6 sm:rounded-3xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/30" />
        <div className="mb-2 px-2 text-xs font-semibold tracking-wider text-white/60 uppercase">
          Oynatma hızı
        </div>
        <div className="yumeko-scroll grid max-h-[58dvh] grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-1">
          {SPEED_OPTIONS.map((opt) => {
            const active = Math.abs(speed - opt) < 0.02;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onSelectSpeed(opt);
                  setActivePopover('none');
                }}
                className={`tabular-nums flex min-h-[48px] items-center justify-between rounded-xl px-4 py-2 text-sm font-medium transition ${
                  active ? 'bg-white/14 text-white' : 'text-white/80 hover:bg-white/8'
                }`}
              >
                <span>{opt === 1 ? 'Normal (1x)' : `${opt}x`}</span>
                {active && <Check className="h-4 w-4 text-white" />}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};

export const QualityPopover: React.FC<{ onSelectQuality: (id: string) => void }> = ({
  onSelectQuality,
}) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const qualities = usePlayerStore((s) => s.qualities);
  const selectedQualityId = usePlayerStore((s) => s.selectedQualityId);
  const effectiveQualityLabel = usePlayerStore((s) => s.effectiveQualityLabel);

  if (activePopover !== 'quality') return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/55"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setActivePopover('none')}
      />
      <div
        role="dialog"
        aria-label="Kalite"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[82dvh] w-full max-w-md rounded-t-3xl bg-[#1F1F1F] p-4 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl ring-1 ring-white/10 animate-sheet-up sm:bottom-6 sm:rounded-3xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/30" />
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-xs font-semibold tracking-wider text-white/60 uppercase">
            Kalite
          </span>
          <span className="text-xs font-medium text-white/75">{effectiveQualityLabel}</span>
        </div>
        <div className="yumeko-scroll max-h-[58dvh] space-y-1 overflow-y-auto">
          {qualities.map((q) => {
            const active = selectedQualityId === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  onSelectQuality(q.id);
                  setActivePopover('none');
                }}
                className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-4 py-2 text-sm font-medium transition ${
                  active ? 'bg-white/14 text-white' : 'text-white/80 hover:bg-white/8'
                }`}
              >
                <span>{q.label}</span>
                {active && <Check className="h-4 w-4 text-white" />}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};

interface SettingsSheetProps {
  onSelectQuality: (id: string) => void;
  onSelectSpeed: (s: number) => void;
  onSelectAudio: (aid: number) => void;
  onSelectSubtitle: (sid: number | null) => void;
  onSubDelayDelta: (deltaSec: number) => void;
  onResetSubDelay: () => void;
  onUploadExternalAudio: (file?: File) => void;
  onUploadExternalSubtitle: (file?: File) => void;
  onToggleNightMode: () => void;
  onLockScreen: () => void;
}

type SettingsTab = 'main' | 'quality' | 'speed' | 'subtitles' | 'audio';

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  onSelectQuality,
  onSelectSpeed,
  onSelectAudio,
  onSelectSubtitle,
  onSubDelayDelta,
  onResetSubDelay,
  onUploadExternalAudio,
  onUploadExternalSubtitle,
  onToggleNightMode,
  onLockScreen,
}) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const qualities = usePlayerStore((s) => s.qualities);
  const selectedQualityId = usePlayerStore((s) => s.selectedQualityId);
  const effectiveQualityLabel = usePlayerStore((s) => s.effectiveQualityLabel);
  const speed = usePlayerStore((s) => s.speed);
  const tracks = usePlayerStore((s) => s.tracks);
  const aid = usePlayerStore((s) => s.aid);
  const sid = usePlayerStore((s) => s.sid);
  const subDelaySec = usePlayerStore((s) => s.subDelaySec);
  const nightMode = usePlayerStore((s) => s.nightMode);
  const viewMode = usePlayerStore((s) => s.viewMode);
  const videoFilter = usePlayerStore((s) => s.videoFilter);
  const setVideoFilter = usePlayerStore((s) => s.setVideoFilter);

  const androidBridge = (
    window as unknown as { YumekoAndroid?: { toggleOrientation?: () => void } }
  ).YumekoAndroid;

  const [tab, setTab] = useState<SettingsTab>('main');
  const subInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  if (activePopover !== 'settings') return null;

  const audioTracks = tracks.filter((t) => t.trackType === 'audio');
  const subTracks = tracks.filter((t) => t.trackType === 'sub');
  const activeAudio = audioTracks.find((t) => t.id === aid) ?? audioTracks[0];
  const activeSub = subTracks.find((t) => t.id === sid);
  const delayMs = Math.round(subDelaySec * 1000);

  const closeAll = () => {
    setTab('main');
    setActivePopover('none');
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/60"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={closeAll}
      />

      <input
        ref={subInputRef}
        type="file"
        accept=".srt,.vtt,.ass,.ssa"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadExternalSubtitle(f);
          e.target.value = '';
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadExternalAudio(f);
          e.target.value = '';
        }}
      />

      {/* YouTube-Style Matte Dark #1F1F1F Rounded Modal */}
      <div
        role="dialog"
        aria-label="Ayarlar"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[84dvh] w-full max-w-md overflow-hidden rounded-t-3xl bg-[#1F1F1F] px-3 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] text-white shadow-[0_24px_80px_rgba(0,0,0,0.9)] ring-1 ring-white/10 animate-sheet-up sm:bottom-5 sm:rounded-3xl"
      >
        {/* Top Drag Handle */}
        <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/30" />

        {tab !== 'main' && (
          <button
            type="button"
            onClick={() => setTab('main')}
            className="mb-2 flex min-h-[44px] w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold text-white hover:bg-white/8"
          >
            <ChevronLeft className="h-5 w-5" />
            <span>
              {tab === 'quality'
                ? 'Kalite'
                : tab === 'speed'
                  ? 'Oynatma hızı'
                  : tab === 'subtitles'
                    ? 'Altyazılar'
                    : 'Ses Parçası'}
            </span>
          </button>
        )}

        <div className="yumeko-scroll max-h-[68dvh] overflow-y-auto">
          {tab === 'main' && (
            <div className="space-y-0.5">
              {PLAYER_CONFIG.showQualitySelector && (
                <button
                  type="button"
                  onClick={() => setTab('quality')}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
                >
                  <div className="flex items-center gap-3.5">
                    <SlidersHorizontal className="h-5 w-5 text-white/90" />
                    <span className="text-[15px] font-medium text-white">Kalite</span>
                  </div>
                  <div className="flex items-center gap-1 text-[13px] text-white/65">
                    <span>{effectiveQualityLabel}</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </button>
              )}

              {PLAYER_CONFIG.showSpeedSelector && (
                <button
                  type="button"
                  onClick={() => setTab('speed')}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
                >
                  <div className="flex items-center gap-3.5">
                    <Gauge className="h-5 w-5 text-white/90" />
                    <span className="text-[15px] font-medium text-white">Oynatma hızı</span>
                  </div>
                  <div className="flex items-center gap-1 text-[13px] text-white/65">
                    <span>{speed}x</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </button>
              )}

              {PLAYER_CONFIG.showAudioSubtitles && (
                <>
                  <button
                    type="button"
                    onClick={() => setTab('subtitles')}
                    className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
                  >
                    <div className="flex items-center gap-3.5">
                      <Captions className="h-5 w-5 text-white/90" />
                      <span className="text-[15px] font-medium text-white">Altyazılar</span>
                    </div>
                    <div className="flex items-center gap-1 text-[13px] text-white/65">
                      <span>{activeSub ? activeSub.langLabel : 'Kapalı'}</span>
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('audio')}
                    className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
                  >
                    <div className="flex items-center gap-3.5">
                      <AudioLines className="h-5 w-5 text-white/90" />
                      <span className="text-[15px] font-medium text-white">Ses Parçası</span>
                    </div>
                    <div className="flex items-center gap-1 text-[13px] text-white/65">
                      <span>{activeAudio?.langLabel ?? 'Ana Ses'}</span>
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </button>
                </>
              )}

              {viewMode === 'fullscreen' && androidBridge?.toggleOrientation && (
                <button
                  type="button"
                  onClick={() => {
                    androidBridge.toggleOrientation?.();
                    closeAll();
                  }}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
                >
                  <div className="flex items-center gap-3.5">
                    <RotateCw className="h-5 w-5 text-white/90" />
                    <span className="text-[15px] font-medium text-white">Ekran Yönünü Çevir</span>
                  </div>
                  <span className="text-[13px] text-white/65">Dikey / Yatay</span>
                </button>
              )}

              {PLAYER_CONFIG.showScreenLock && (
                <button
                  type="button"
                  onClick={() => {
                    closeAll();
                    onLockScreen();
                  }}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
                >
                  <div className="flex items-center gap-3.5">
                    <Lock className="h-5 w-5 text-white/90" />
                    <span className="text-[15px] font-medium text-white">Ekranı kilitle</span>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setVideoFilter({
                    aspectMode: videoFilter.aspectMode === 'contain' ? 'cover' : 'contain',
                  })
                }
                className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
              >
                <div className="flex items-center gap-3.5">
                  <Maximize2 className="h-5 w-5 text-white/90" />
                  <span className="text-[15px] font-medium text-white">Görüntü Oranı</span>
                </div>
                <span className="text-[13px] text-white/65">
                  {videoFilter.aspectMode === 'cover' ? 'Doldur' : 'Sığdır'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleNightMode}
                className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition active:bg-white/10"
              >
                <div className="flex items-center gap-3.5">
                  <Moon className="h-5 w-5 text-white/90" />
                  <span className="text-[15px] font-medium text-white">Gece Modu</span>
                </div>
                <span className="text-[13px] text-white/65">
                  {nightMode ? 'Açık' : 'Kapalı'}
                </span>
              </button>
            </div>
          )}

          {tab === 'quality' && (
            <div className="space-y-1">
              {qualities.map((q) => {
                const active = selectedQualityId === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      onSelectQuality(q.id);
                      closeAll();
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium ${
                      active ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8'
                    }`}
                  >
                    <span>{q.label}</span>
                    {active && <Check className="h-4 w-4 text-white" />}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'speed' && (
            <div className="space-y-1">
              {SPEED_OPTIONS.map((opt) => {
                const active = Math.abs(speed - opt) < 0.02;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      onSelectSpeed(opt);
                      closeAll();
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium ${
                      active ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8'
                    }`}
                  >
                    <span>{opt === 1 ? 'Normal (1x)' : `${opt}x`}</span>
                    {active && <Check className="h-4 w-4 text-white" />}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'subtitles' && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  onSelectSubtitle(null);
                  closeAll();
                }}
                className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium ${
                  sid === null ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8'
                }`}
              >
                <span>Kapalı</span>
                {sid === null && <Check className="h-4 w-4 text-white" />}
              </button>

              {subTracks.map((t) => {
                const active = sid === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectSubtitle(t.id);
                      closeAll();
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium ${
                      active ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8'
                    }`}
                  >
                    <span className="truncate">{t.langLabel}</span>
                    {active && <Check className="h-4 w-4 text-white" />}
                  </button>
                );
              })}

              <div className="mt-2 flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                <span className="text-xs font-medium text-white/80">Senkron</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSubDelayDelta(-0.05)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/12 text-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetSubDelay}
                    className="tabular-nums min-w-[56px] text-center text-xs font-semibold text-white"
                  >
                    {delayMs > 0 ? `+${delayMs}` : delayMs} ms
                  </button>
                  <button
                    type="button"
                    onClick={() => onSubDelayDelta(0.05)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/12 text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => subInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white/12 px-4 py-2.5 text-xs font-semibold text-white active:bg-white/20"
              >
                <Upload className="h-4 w-4" />
                <span>Harici Altyazı Ekle (.srt / .ass / .vtt)</span>
              </button>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-1.5">
              {audioTracks.map((t) => {
                const active = aid === t.id || (aid === null && t.isSelected);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectAudio(t.id);
                      closeAll();
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium ${
                      active ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8'
                    }`}
                  >
                    <span className="truncate">{t.langLabel}</span>
                    {active && <Check className="h-4 w-4 text-white" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white/12 px-4 py-2.5 text-xs font-semibold text-white active:bg-white/20"
              >
                <Upload className="h-4 w-4" />
                <span>Harici Dublaj / Ses Ekle (.mp3 / .m4a)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export const PlaylistDrawer: React.FC<{ onSelectItem: (path: string) => void }> = ({
  onSelectItem,
}) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const playlist = usePlayerStore((s) => s.playlist);

  if (activePopover !== 'playlist') return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/55"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setActivePopover('none')}
      />
      <div
        role="dialog"
        aria-label="Oynatma Listesi"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[75dvh] w-full max-w-md rounded-t-3xl bg-[#1F1F1F] p-4 shadow-2xl ring-1 ring-white/10 animate-sheet-up sm:bottom-5 sm:rounded-3xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wider text-white/60 uppercase">
            Klasördeki Bölümler ({playlist.length})
          </span>
          <button
            type="button"
            onClick={() => setActivePopover('none')}
            className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="yumeko-scroll max-h-64 space-y-1 overflow-y-auto pr-1">
          {playlist.map((item, idx) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                onSelectItem(item.path);
                setActivePopover('none');
              }}
              className={`flex min-h-[46px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                item.isCurrent ? 'bg-white/14 text-white' : 'text-white/75 hover:bg-white/8'
              }`}
            >
              <span className="tabular-nums text-xs text-white/45">{idx + 1}.</span>
              <div className="min-w-0 flex-1">
                {item.episodeLabel && (
                  <span className="font-mono-badge mr-1.5 rounded bg-[#E50914]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#FF4D58]">
                    {item.episodeLabel}
                  </span>
                )}
                <span className="truncate text-xs font-medium">{item.fileName}</span>
              </div>
              {item.isCurrent && <Play className="h-3.5 w-3.5 shrink-0 fill-[#FF2633] text-[#FF2633]" />}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

export const UrlModal: React.FC<{ onOpenUrl: (url: string) => void }> = ({ onOpenUrl }) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const [url, setUrl] = useState('');

  if (activePopover !== 'url') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-[#1F1F1F] p-5 shadow-2xl ring-1 ring-white/10 animate-pop-in">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Link2 className="h-4 w-4 text-[#FF2633]" />
            <span>Ağ Akışı / Video URL Aç</span>
          </div>
          <button
            type="button"
            onClick={() => setActivePopover('none')}
            className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim()) {
              onOpenUrl(url.trim());
              setUrl('');
              setActivePopover('none');
            }
          }}
          className="space-y-3"
        >
          <input
            type="url"
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://.../video.mp4"
            className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-white/35 outline-none focus:border-[#E50914]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActivePopover('none')}
              className="rounded-xl px-4 py-2 text-xs font-medium text-white/70 hover:bg-white/10"
            >
              İptal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#E50914] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF2633]"
            >
              Oynat
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const SHORTCUTS = [
  ['Space / K', 'Oynat / Duraklat (Basılı tut: 2.0x Hız)'],
  ['F / Çift Tık', 'Tam Ekran Aç / Kapa'],
  ['← / →', '5 saniye geri / ileri sar'],
  ['J / L', '10 saniye geri / ileri sar'],
  ['↑ / ↓', 'Ses seviyesi (%0 – %150)'],
  ['M', 'Sessize Al / Aç'],
  ['C / V', 'Altyazı Aç-Kapa / Sonraki Altyazı'],
  ['B', 'Sonraki Ses / Dublaj Kanalı'],
  ['N', 'Gece Modu (Diyalog Netleştir)'],
  ['P', 'Resim İçinde Resim (Sistem PiP)'],
  ['I', 'Küçük Ekran (Mini Oynatıcı)'],
  ['Z / X', 'Altyazı Senkronu (-50ms / +50ms)'],
  ['[ / ]', 'Oynatma Hızı Azalt / Artır'],
  [', / .', 'Kare Kare Geri / İleri'],
  ['S', 'Temiz PNG Ekran Görüntüsü'],
  ['?', 'Kısayol Rehberi'],
];

export const ShortcutsModal: React.FC = () => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);

  if (activePopover !== 'shortcuts') return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setActivePopover('none')}
    >
      <div
        className="max-h-[82dvh] w-full max-w-xl overflow-hidden rounded-3xl bg-[#1F1F1F] p-5 shadow-2xl ring-1 ring-white/10 animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Keyboard className="h-4 w-4 text-[#FF2633]" />
            <span>Yumeko Klavye Kısayolları</span>
          </div>
          <button
            type="button"
            onClick={() => setActivePopover('none')}
            className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="yumeko-scroll grid max-h-[62dvh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {SHORTCUTS.map(([keys, desc]) => (
            <div
              key={keys}
              className="flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3 py-2"
            >
              <span className="text-xs text-white/80">{desc}</span>
              <kbd className="font-mono-badge shrink-0 rounded bg-white/12 px-2 py-0.5 text-[11px] font-semibold text-white">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
