import React from 'react';
import { Activity, ArrowLeft, Keyboard, Minimize2 } from 'lucide-react';
import { usePlayerStore } from '../../stores/playerStore';

interface TitleBarProps {
  visible: boolean;
  onBackToHome: () => void;
  onToggleMiniPlayer: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  visible,
  onBackToHome,
  onToggleMiniPlayer,
}) => {
  const hasMedia = usePlayerStore((s) => s.hasMedia);
  const isMiniPlayer = usePlayerStore((s) => s.isMiniPlayer);
  const mediaTitle = usePlayerStore((s) => s.mediaTitle);
  const videoWidth = usePlayerStore((s) => s.videoWidth);
  const videoHeight = usePlayerStore((s) => s.videoHeight);
  const hwdecCurrent = usePlayerStore((s) => s.hwdecCurrent);
  const runtimeKind = usePlayerStore((s) => s.runtimeKind);
  const showStatsForNerds = usePlayerStore((s) => s.showStatsForNerds);
  const toggleStatsForNerds = usePlayerStore((s) => s.toggleStatsForNerds);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);

  const showFullBar = !hasMedia || isMiniPlayer;

  const resBadge =
    videoHeight >= 2160
      ? '4K UHD'
      : videoHeight >= 1080
        ? '1080p'
        : videoHeight > 0
          ? `${videoWidth}×${videoHeight}`
          : null;

  return (
    <header
      data-tauri-drag-region
      className={`scrim-top pointer-events-auto absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-10 transition-all sm:px-6 ${
        visible || showFullBar
          ? 'translate-y-0 opacity-100 duration-150 ease-[cubic-bezier(0.2,0,0,1)]'
          : 'pointer-events-none -translate-y-2 opacity-0 duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)]'
      }`}
    >
      {/* Left: macOS Traffic Light safe margin in Tauri + Back + Title */}
      <div
        data-tauri-drag-region
        className={`flex min-w-0 items-center gap-3 ${
          runtimeKind === 'tauri-mpv' ? 'pl-16' : ''
        }`}
      >
        {!showFullBar ? (
          <>
            <button
              type="button"
              onClick={onBackToHome}
              aria-label="Ana ekrana dön"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/22"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                {mediaTitle}
              </h1>
              <div className="flex items-center gap-1.5">
                {resBadge && (
                  <span className="font-mono-badge rounded bg-white/12 px-1.5 py-0.5 text-[10px] font-semibold text-white/85">
                    {resBadge}
                  </span>
                )}
                {hwdecCurrent && (
                  <span className="font-mono-badge rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    HW:{hwdecCurrent.toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#E50914] to-[#9B060E] text-xs font-black text-white shadow-[0_0_18px_rgba(229,9,20,0.55)]">
              Y
            </span>
            <span className="text-sm font-semibold tracking-tight text-white/95">
              Yumeko Video Player <span className="text-[#FF2633]">V2.0</span>
            </span>
          </div>
        )}
      </div>

      {/* Right: Mini-Player + Stats + Shortcuts */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {!showFullBar && (
          <>
            <button
              type="button"
              onClick={toggleStatsForNerds}
              aria-label="Teknik İstatistikler"
              title="Teknik İstatistikler"
              className={`hidden h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition sm:flex ${
                showStatsForNerds
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                  : 'bg-white/10 text-white/85 hover:bg-white/20'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span className="hidden md:inline">İstatistik</span>
            </button>

            <button
              type="button"
              onClick={onToggleMiniPlayer}
              aria-label="Küçük Ekrana Al"
              title="Küçük Ekrana Al (I)"
              className="flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-3 text-xs font-semibold text-white transition hover:bg-white/22"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Küçük Ekran</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setActivePopover('shortcuts')}
          aria-label="Klavye Kısayolları"
          title="Klavye Kısayolları (?)"
          className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white/85 transition hover:bg-white/20 hover:text-white"
        >
          <Keyboard className="h-4 w-4" />
          <span className="hidden sm:inline">Kısayollar</span>
        </button>
      </div>
    </header>
  );
};
