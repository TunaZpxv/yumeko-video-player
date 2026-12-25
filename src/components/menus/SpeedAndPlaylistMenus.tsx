import React, { useState } from 'react';
import {
  Captions,
  Check,
  ChevronRight,
  Gauge,
  Keyboard,
  Link2,
  Maximize2,
  Moon,
  Play,
  Sparkles,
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
      <div className="fixed inset-0 z-30" onClick={() => setActivePopover('none')} />
      <div
        role="dialog"
        aria-label="Oynatma Hızı"
        className="yumeko-glass fixed inset-x-4 bottom-20 z-40 rounded-2xl p-3 animate-sheet-up sm:inset-x-auto sm:right-24 sm:bottom-24 sm:w-44 sm:animate-pop-in"
      >
        <div className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-white/55 uppercase">
          Oynatma Hızı
        </div>
        <div className="grid grid-cols-4 gap-1 sm:grid-cols-1">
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
                className={`tabular-nums flex min-h-[44px] items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold transition sm:min-h-[36px] sm:justify-between ${
                  active
                    ? 'bg-white/16 text-white'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{opt}x</span>
                {active && <Check className="hidden h-3.5 w-3.5 text-[#FF2633] sm:inline" />}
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
      <div className="fixed inset-0 z-30" onClick={() => setActivePopover('none')} />
      <div
        role="dialog"
        aria-label="Video Kalitesi"
        className="yumeko-glass fixed inset-x-4 bottom-20 z-40 rounded-2xl p-3 animate-sheet-up sm:inset-x-auto sm:right-36 sm:bottom-24 sm:w-56 sm:animate-pop-in"
      >
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold tracking-wider text-white/55 uppercase">
            Kalite
          </span>
          <span className="text-[10px] font-medium text-[#FF2633]">
            {effectiveQualityLabel}
          </span>
        </div>
        <div className="space-y-1">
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
                className={`flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition sm:min-h-[38px] sm:text-xs ${
                  active
                    ? 'bg-white/16 text-white'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{q.label}</span>
                {active && <Check className="h-4 w-4 text-[#FF2633]" />}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};

export const SettingsSheet: React.FC<{ onToggleNightMode: () => void }> = ({
  onToggleNightMode,
}) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const effectiveQualityLabel = usePlayerStore((s) => s.effectiveQualityLabel);
  const speed = usePlayerStore((s) => s.speed);
  const nightMode = usePlayerStore((s) => s.nightMode);
  const videoFilter = usePlayerStore((s) => s.videoFilter);
  const setVideoFilter = usePlayerStore((s) => s.setVideoFilter);

  if (activePopover !== 'settings') return null;

  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/45" onClick={() => setActivePopover('none')} />
      <div
        role="dialog"
        aria-label="Oynatıcı Ayarları"
        className="yumeko-glass fixed inset-x-0 bottom-0 z-40 rounded-t-3xl p-4 pb-[max(20px,env(safe-area-inset-bottom))] animate-sheet-up md:inset-x-auto md:right-6 md:bottom-24 md:w-80 md:rounded-2xl md:animate-pop-in"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 md:hidden" />
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="text-xs font-semibold tracking-wider text-white/60 uppercase">
            Oynatıcı Ayarları
          </span>
          <button
            type="button"
            onClick={() => setActivePopover('none')}
            aria-label="Kapat"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          {PLAYER_CONFIG.showQualitySelector && (
            <button
              type="button"
              onClick={() => setActivePopover('quality')}
              className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-white/6 px-4 py-2.5 text-left transition active:bg-white/14"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 text-[#FF2633]" />
                <span className="text-sm font-medium text-white">Kalite</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/65">
                <span>{effectiveQualityLabel}</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>
          )}

          {PLAYER_CONFIG.showSpeedSelector && (
            <button
              type="button"
              onClick={() => setActivePopover('speed')}
              className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-white/6 px-4 py-2.5 text-left transition active:bg-white/14"
            >
              <div className="flex items-center gap-3">
                <Gauge className="h-4 w-4 text-white/80" />
                <span className="text-sm font-medium text-white">Oynatma Hızı</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/65">
                <span>{speed}x</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>
          )}

          {PLAYER_CONFIG.showAudioSubtitles && (
            <button
              type="button"
              onClick={() => setActivePopover('audio-sub')}
              className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-white/6 px-4 py-2.5 text-left transition active:bg-white/14"
            >
              <div className="flex items-center gap-3">
                <Captions className="h-4 w-4 text-white/80" />
                <span className="text-sm font-medium text-white">Ses / Dublaj ve Altyazı</span>
              </div>
              <ChevronRight className="h-4 w-4 text-white/65" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleNightMode}
            className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-white/6 px-4 py-2.5 text-left transition active:bg-white/14"
          >
            <div className="flex items-center gap-3">
              <Moon className={`h-4 w-4 ${nightMode ? 'text-indigo-300' : 'text-white/80'}`} />
              <span className="text-sm font-medium text-white">Gece Modu (Diyalog)</span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                nightMode ? 'bg-indigo-400 text-black' : 'bg-white/12 text-white/65'
              }`}
            >
              {nightMode ? 'AÇIK' : 'KAPALI'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setVideoFilter({
                aspectMode: videoFilter.aspectMode === 'contain' ? 'cover' : 'contain',
              })
            }
            className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-white/6 px-4 py-2.5 text-left transition active:bg-white/14"
          >
            <div className="flex items-center gap-3">
              <Maximize2 className="h-4 w-4 text-white/80" />
              <span className="text-sm font-medium text-white">Görüntü Oranı</span>
            </div>
            <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">
              {videoFilter.aspectMode === 'cover' ? 'Doldur (Zoom)' : 'Sığdır'}
            </span>
          </button>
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
      <div className="fixed inset-0 z-30" onClick={() => setActivePopover('none')} />
      <div
        role="dialog"
        aria-label="Oynatma Listesi"
        className="yumeko-glass fixed inset-x-0 bottom-0 z-40 max-h-[70dvh] rounded-t-2xl p-4 animate-sheet-up sm:inset-x-auto sm:right-6 sm:bottom-24 sm:w-80 sm:rounded-2xl sm:animate-pop-in"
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
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                item.isCurrent
                  ? 'bg-white/16 text-white ring-1 ring-white/20'
                  : 'text-white/75 hover:bg-white/8 hover:text-white'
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
      <div className="yumeko-glass w-full max-w-md rounded-2xl p-5 animate-pop-in">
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
        className="yumeko-glass max-h-[82dvh] w-full max-w-xl overflow-hidden rounded-2xl p-5 animate-pop-in"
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
              className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2"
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
