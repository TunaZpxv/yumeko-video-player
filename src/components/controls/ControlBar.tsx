import React from 'react';
import {
  Captions,
  ChevronDown,
  ListVideo,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PLAYER_CONFIG } from '../../config/playerConfig';
import { usePlayerStore } from '../../stores/playerStore';
import { formatRemaining, formatTimestamp } from '../../utils/time';
import { Timeline } from './Timeline';

interface ControlBarProps {
  visible: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  positionRef: React.MutableRefObject<number>;
  lastTelemetryTsRef: React.MutableRefObject<number>;
  onHoverControls: (hovering: boolean) => void;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onSeekRelative: (delta: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onMinimizeToDock: () => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
  onRequestThumbnail: (sec: number) => Promise<string | null>;
}

const Seek10Icon: React.FC<{ dir: 'back' | 'fwd' }> = ({ dir }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
    {dir === 'back' ? (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6" />
    ) : (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6" />
    )}
    <text
      x="12"
      y="16.2"
      textAnchor="middle"
      fill="currentColor"
      stroke="none"
      fontSize="6.8"
      fontWeight="800"
      fontFamily="system-ui, sans-serif"
    >
      10
    </text>
  </svg>
);

export const ControlBar: React.FC<ControlBarProps> = ({
  visible,
  videoRef,
  positionRef,
  lastTelemetryTsRef,
  onHoverControls,
  onTogglePlay,
  onSeek,
  onSeekRelative,
  onVolumeChange,
  onToggleMute,
  onMinimizeToDock,
  onTogglePip,
  onToggleFullscreen,
  onRequestThumbnail,
}) => {
  const paused = usePlayerStore((s) => s.paused);
  const durationSec = usePlayerStore((s) => s.durationSec);
  const bufferedSec = usePlayerStore((s) => s.bufferedSec);
  const displayTimeSec = usePlayerStore((s) => s.displayTimeSec);
  const showRemainingTime = usePlayerStore((s) => s.showRemainingTime);
  const toggleRemainingTime = usePlayerStore((s) => s.toggleRemainingTime);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const speed = usePlayerStore((s) => s.speed);
  const chapters = usePlayerStore((s) => s.chapters);
  const spriteSheet = usePlayerStore((s) => s.spriteSheet);
  const runtimeKind = usePlayerStore((s) => s.runtimeKind);
  const playlist = usePlayerStore((s) => s.playlist);
  const viewMode = usePlayerStore((s) => s.viewMode);
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);

  const isFullscreen = viewMode === 'fullscreen';
  const effectiveQualityLabel = usePlayerStore((s) => s.effectiveQualityLabel);

  const togglePopover = (target: 'audio-sub' | 'speed' | 'playlist' | 'video-eq' | 'quality') => {
    setActivePopover(activePopover === target ? 'none' : target);
  };

  const activeChapter = chapters.find(
    (c) => displayTimeSec >= c.startSec && displayTimeSec < c.endSec,
  );

  return (
    <div
      onMouseEnter={() => onHoverControls(true)}
      onMouseLeave={() => onHoverControls(false)}
      className={`scrim-bottom pointer-events-auto absolute inset-x-0 bottom-0 z-30 px-3 pt-14 pb-[max(10px,env(safe-area-inset-bottom))] transition-all sm:px-5 sm:pb-4 ${
        visible
          ? 'translate-y-0 opacity-100 duration-150 ease-[cubic-bezier(0.2,0,0,1)]'
          : 'pointer-events-none translate-y-2 opacity-0 duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)]'
      }`}
    >
      <Timeline
        videoRef={videoRef}
        positionRef={positionRef}
        lastTelemetryTsRef={lastTelemetryTsRef}
        durationSec={durationSec}
        bufferedSec={bufferedSec}
        paused={paused}
        speed={speed}
        chapters={chapters}
        spriteSheet={spriteSheet}
        isNativeMpv={runtimeKind === 'tauri-mpv'}
        onSeek={onSeek}
        onRequestThumbnail={onRequestThumbnail}
      />

      <div className="mt-1 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left Cluster */}
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={paused ? 'Oynat' : 'Duraklat'}
            title="Play / Pause (Space)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-95"
          >
            {paused ? (
              <Play className="h-5 w-5 fill-white" />
            ) : (
              <Pause className="h-5 w-5 fill-white" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSeekRelative(-10)}
            aria-label="10 saniye geri"
            title="-10s (J)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 active:scale-95"
          >
            <Seek10Icon dir="back" />
          </button>

          <button
            type="button"
            onClick={() => onSeekRelative(10)}
            aria-label="10 saniye ileri"
            title="+10s (L)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 active:scale-95"
          >
            <Seek10Icon dir="fwd" />
          </button>

          {/* Volume Cluster */}
          <div className="group/vol flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Sesi aç' : 'Sessize al'}
              title="Mute (M)"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-5 w-5 text-[#FF2633]" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>
            <div className="hidden w-0 items-center gap-1.5 overflow-hidden transition-all duration-200 group-hover/vol:w-28 sm:flex">
              <input
                type="range"
                min={0}
                max={150}
                value={muted ? 0 : Math.round(volume)}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Ses seviyesi"
                className="h-1 w-20 cursor-pointer accent-[#E50914]"
              />
              <span className="tabular-nums text-[10px] font-semibold text-white/70">
                {muted ? 0 : Math.round(volume)}%
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleRemainingTime}
            title="Toggle remaining time"
            className="tabular-nums ml-0.5 shrink-0 rounded-md px-1.5 py-1 text-xs font-medium text-[#F5F5F7]/90 transition hover:bg-white/12 sm:px-2 sm:text-sm"
          >
            <span>{formatTimestamp(displayTimeSec)}</span>
            <span className="mx-1 text-white/40">/</span>
            <span className="text-white/70">
              {showRemainingTime
                ? formatRemaining(displayTimeSec, durationSec)
                : formatTimestamp(durationSec)}
            </span>
          </button>

          {activeChapter && (
            <span className="hidden max-w-[190px] truncate rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-medium text-white/75 xl:inline">
              {activeChapter.title}
            </span>
          )}
        </div>

        {/* Right Cluster */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          {/* Quality Selector (Auto / 1080p / 720p...) */}
          {PLAYER_CONFIG.enableQualitySelector && (
            <button
              type="button"
              onClick={() => togglePopover('quality')}
              aria-label="Video Kalitesi"
              title="Kalite Seçimi"
              className={`flex h-10 items-center gap-1 rounded-full px-2 text-xs font-semibold transition hover:bg-white/15 ${
                activePopover === 'quality' ? 'bg-white/18 text-white' : 'text-white/90'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FF2633]" />
              <span className="max-w-[96px] truncate">{effectiveQualityLabel}</span>
            </button>
          )}

          {/* Optional Video EQ & Stats Trigger (off by default via PLAYER_CONFIG) */}
          {PLAYER_CONFIG.enableVideoEq && (
            <button
              type="button"
              onClick={() => togglePopover('video-eq')}
              aria-label="Görüntü ve İstatistikler"
              title="Video EQ & Stats"
              className={`hidden h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 sm:flex ${
                activePopover === 'video-eq' ? 'bg-white/18 text-white' : 'text-white/90'
              }`}
            >
              <SlidersHorizontal className="h-[17px] w-[17px]" />
            </button>
          )}

          {/* Speed Selector */}
          <button
            type="button"
            onClick={() => togglePopover('speed')}
            aria-label="Oynatma Hızı"
            title="Speed ([ / ])"
            className={`tabular-nums flex h-10 items-center justify-center rounded-full px-2 text-xs font-semibold transition hover:bg-white/15 ${
              activePopover === 'speed' ? 'bg-white/18 text-white' : 'text-white/90'
            }`}
          >
            {speed.toFixed(speed % 1 === 0 ? 1 : 2).replace(/\.0$/, '.0')}x
          </button>

          {playlist.length > 1 && (
            <button
              type="button"
              onClick={() => togglePopover('playlist')}
              aria-label="Bölümler ve Oynatma Listesi"
              title="Playlist"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 ${
                activePopover === 'playlist' ? 'bg-white/18 text-white' : 'text-white/90'
              }`}
            >
              <ListVideo className="h-[18px] w-[18px]" />
            </button>
          )}

          {/* Audio & Subtitles */}
          <button
            type="button"
            onClick={() => togglePopover('audio-sub')}
            aria-label="Ses ve Altyazılar"
            title="Audio & Subtitles (C)"
            className={`flex h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition hover:bg-white/15 ${
              activePopover === 'audio-sub' ? 'bg-white/18 text-white' : 'text-white/90'
            }`}
          >
            <Captions className="h-5 w-5" />
            <span className="hidden lg:inline">Ses ve Altyazılar</span>
          </button>

          {/* Swipe-Down / Dock Mini-Player (I) */}
          <button
            type="button"
            onClick={onMinimizeToDock}
            aria-label="Küçük Ekrana Al"
            title="Mini-Player / PiP (I)"
            className="flex h-10 items-center gap-1 rounded-full px-2 text-xs font-medium text-white/90 transition hover:bg-white/15 active:scale-95"
          >
            <ChevronDown className="h-5 w-5" />
          </button>

          {/* System PiP (P) */}
          <button
            type="button"
            onClick={onTogglePip}
            aria-label="Resim İçinde Resim"
            title="System PiP (P)"
            className="hidden h-10 w-10 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 md:flex"
          >
            <PictureInPicture2 className="h-[18px] w-[18px]" />
          </button>

          {/* YouTube-style Fullscreen <-> Small Screen Toggle (F) */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Küçük Ekrana Dön' : 'Tam Ekran'}
            title={isFullscreen ? 'Küçük Ekran (F)' : 'Tam Ekran (F)'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-95"
          >
            {isFullscreen ? (
              <Minimize className="h-5 w-5" />
            ) : (
              <Maximize className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
