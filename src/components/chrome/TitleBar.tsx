import React from 'react';
import {
  Activity,
  ArrowLeft,
  Captions,
  ChevronLeft,
  Keyboard,
  Settings,
} from 'lucide-react';
import { PLAYER_CONFIG } from '../../config/playerConfig';
import { usePlayerStore } from '../../stores/playerStore';

interface TitleBarProps {
  visible: boolean;
  isEmbedMode: boolean;
  isMobileLayout: boolean;
  onBackToHome: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  visible,
  isEmbedMode,
  isMobileLayout,
  onBackToHome,
}) => {
  const hasMedia = usePlayerStore((s) => s.hasMedia);
  const viewMode = usePlayerStore((s) => s.viewMode);
  const mediaTitle = usePlayerStore((s) => s.mediaTitle);
  const videoWidth = usePlayerStore((s) => s.videoWidth);
  const videoHeight = usePlayerStore((s) => s.videoHeight);
  const sid = usePlayerStore((s) => s.sid);
  const showStatsForNerds = usePlayerStore((s) => s.showStatsForNerds);
  const toggleStatsForNerds = usePlayerStore((s) => s.toggleStatsForNerds);
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);

  if (!PLAYER_CONFIG.showTitleBar) return null;

  const isOverlayPlayer = hasMedia && (viewMode === 'fullscreen' || isEmbedMode || isMobileLayout);
  const showBrandHeader = !hasMedia || (!isEmbedMode && viewMode !== 'fullscreen' && !isMobileLayout);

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
      onPointerDown={(e) => e.stopPropagation()}
      className={`${
        isOverlayPlayer
          ? 'scrim-top absolute inset-x-0 top-0 z-30 pb-10'
          : 'sticky top-0 z-30 border-b border-white/8 bg-[#050507]/85 py-2.5 backdrop-blur-xl'
      } pointer-events-auto flex items-center justify-between gap-2 px-3 pt-[max(10px,env(safe-area-inset-top))] transition-opacity sm:px-6 ${
        visible || !isOverlayPlayer
          ? 'opacity-100 duration-150'
          : 'pointer-events-none opacity-0 duration-300'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {isOverlayPlayer ? (
          <>
            <button
              type="button"
              onClick={onBackToHome}
              aria-label="Geri"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition active:scale-90 active:bg-white/15"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <div className="min-w-0 flex-1 pr-2">
              <h1 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                {mediaTitle}
              </h1>
              {resBadge && (
                <div className="truncate text-[11px] font-medium text-white/70">
                  {resBadge} • Yumeko Player
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2.5">
            {hasMedia && (
              <button
                type="button"
                onClick={onBackToHome}
                aria-label="Ana ekrana dön"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <img
              src="./logo.png"
              alt="Yumeko Logo"
              className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/20 shadow-[0_0_16px_rgba(229,9,20,0.45)]"
            />
            <span className="text-sm font-semibold tracking-tight text-white/95">
              Yumeko Video Player <span className="text-[#FF2633]">V2.0</span>
            </span>
          </div>
        )}
      </div>

      {/* Right Actions */}
      <div className="flex shrink-0 items-center gap-1">
        {/* Clean YouTube Mobile Top Icons: CC + Settings */}
        {hasMedia && isMobileLayout && (
          <>
            {PLAYER_CONFIG.showAudioSubtitles && (
              <button
                type="button"
                onClick={() =>
                  setActivePopover(activePopover === 'audio-sub' ? 'none' : 'audio-sub')
                }
                aria-label="Altyazılar ve Ses"
                className="flex h-11 w-11 items-center justify-center rounded-full text-white transition active:scale-90 active:bg-white/15"
              >
                <Captions
                  className={`h-6 w-6 ${sid !== null ? 'text-white' : 'text-white/80'}`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setActivePopover(activePopover === 'settings' ? 'none' : 'settings')
              }
              aria-label="Ayarlar"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white transition active:scale-90 active:bg-white/15"
            >
              <Settings className="h-6 w-6 text-white/95" />
            </button>
          </>
        )}

        {PLAYER_CONFIG.enableStatsForNerds && hasMedia && showBrandHeader && (
          <button
            type="button"
            onClick={toggleStatsForNerds}
            aria-label="Teknik İstatistikler"
            className={`hidden h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition sm:flex ${
              showStatsForNerds
                ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                : 'bg-white/10 text-white/85 hover:bg-white/20'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>İstatistik</span>
          </button>
        )}

        {PLAYER_CONFIG.enableShortcutsButton && !isMobileLayout && (
          <button
            type="button"
            onClick={() => setActivePopover('shortcuts')}
            aria-label="Klavye Kısayolları"
            title="Klavye Kısayolları (?)"
            className="hidden h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white/85 transition hover:bg-white/20 hover:text-white md:flex"
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>Kısayollar</span>
          </button>
        )}
      </div>
    </header>
  );
};
