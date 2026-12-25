import React from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PLAYER_CONFIG } from '../../config/playerConfig';
import { usePlayerStore } from '../../stores/playerStore';
import { formatRemaining, formatTimestamp } from '../../utils/time';
import { Timeline } from './Timeline';

interface ControlBarProps {
  visible: boolean;
  isMobileLayout: boolean;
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

const QuickForwardIcon: React.FC<{ seconds: number }> = ({ seconds }) => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.9">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6" />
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
      {seconds}
    </text>
  </svg>
);

const SmallSeekIcon: React.FC<{ dir: 'back' | 'fwd'; seconds: number }> = ({ dir, seconds }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
    {dir === 'back' ? (
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6l2.5-2.5M6 6l2.5 2.5M6 6h8a4.5 4.5 0 0 1 4.5 4.5v4A4.5 4.5 0 0 1 14 19h-1" />
    ) : (
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 6h4l-2.5-2.5M18 6l-2.5 2.5M18 6h-8a4.5 4.5 0 0 0-4.5 4.5v4A4.5 4.5 0 0 0 10 19h1" />
    )}
    <text
      x="12"
      y="16"
      textAnchor="middle"
      fill="currentColor"
      stroke="none"
      fontSize="6.6"
      fontWeight="800"
      fontFamily="system-ui, sans-serif"
    >
      {seconds}
    </text>
  </svg>
);

export const ControlBar: React.FC<ControlBarProps> = ({
  visible,
  isMobileLayout,
  videoRef,
  positionRef,
  lastTelemetryTsRef,
  onHoverControls,
  onTogglePlay,
  onSeek,
  onSeekRelative,
  onVolumeChange,
  onToggleMute,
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
  const viewMode = usePlayerStore((s) => s.viewMode);
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);

  const isFullscreen = viewMode === 'fullscreen';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') onHoverControls(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') onHoverControls(false);
      }}
      className={`scrim-bottom pointer-events-auto absolute inset-x-0 bottom-0 z-30 px-3 pt-10 pb-[max(8px,env(safe-area-inset-bottom))] transition-opacity sm:px-5 sm:pb-3 ${
        visible
          ? 'opacity-100 duration-150'
          : 'pointer-events-none opacity-0 duration-300'
      }`}
    >
      {/* Top of Bottom HUD: Full-width Progress Bar */}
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
        isNativeMpv={false}
        onSeek={onSeek}
        onRequestThumbnail={onRequestThumbnail}
      />

      {/* Single Clean Control Row directly below Timeline (matches Reference Images 1, 2, 4) */}
      <div className="mt-0.5 flex items-center justify-between gap-2">
        {/* Left Cluster */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          {/* Play/Pause shown in wide/landscape or desktop (hidden on narrow portrait where center button is clear) */}
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={paused ? 'Oynat' : 'Duraklat'}
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-90 sm:flex"
          >
            {paused ? (
              <Play className="h-5 w-5 fill-white" />
            ) : (
              <Pause className="h-5 w-5 fill-white" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSeekRelative(-PLAYER_CONFIG.seekStepSec)}
            aria-label={`${PLAYER_CONFIG.seekStepSec} saniye geri`}
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-90 sm:flex"
          >
            <SmallSeekIcon dir="back" seconds={PLAYER_CONFIG.seekStepSec} />
          </button>

          <button
            type="button"
            onClick={() => onSeekRelative(PLAYER_CONFIG.seekStepSec)}
            aria-label={`${PLAYER_CONFIG.seekStepSec} saniye ileri`}
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-90 sm:flex"
          >
            <SmallSeekIcon dir="fwd" seconds={PLAYER_CONFIG.seekStepSec} />
          </button>

          {/* Volume / Mute */}
          <div className="group/vol flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Sesi aç' : 'Sessize al'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-90"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-5 w-5 text-[#FF2633]" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>
            {!isMobileLayout && (
              <div className="flex w-0 items-center gap-1.5 overflow-hidden transition-all duration-200 group-hover/vol:w-24">
                <input
                  type="range"
                  min={0}
                  max={PLAYER_CONFIG.maxVolumeBoost}
                  value={muted ? 0 : Math.round(volume)}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label="Ses seviyesi"
                  className="h-1 w-20 cursor-pointer accent-[#E50914]"
                />
              </div>
            )}
          </div>

          {/* Timestamp */}
          <button
            type="button"
            onClick={toggleRemainingTime}
            className="tabular-nums shrink-0 rounded-md px-1.5 py-1.5 text-xs font-medium text-white active:bg-white/15 sm:text-[13px]"
          >
            <span>{formatTimestamp(displayTimeSec)}</span>
            <span className="mx-1 text-white/50">/</span>
            <span className="text-white/80">
              {showRemainingTime
                ? formatRemaining(displayTimeSec, durationSec)
                : formatTimestamp(durationSec)}
            </span>
          </button>
        </div>

        {/* Right Cluster: +30s | Settings | Expand/Collapse */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {PLAYER_CONFIG.showQuickForward30 && (
            <button
              type="button"
              onClick={() => onSeekRelative(PLAYER_CONFIG.quickForwardSec)}
              aria-label={`${PLAYER_CONFIG.quickForwardSec} saniye ileri`}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-90"
            >
              <QuickForwardIcon seconds={PLAYER_CONFIG.quickForwardSec} />
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setActivePopover(activePopover === 'settings' ? 'none' : 'settings')
            }
            aria-label="Ayarlar"
            className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-90 ${
              activePopover === 'settings' ? 'text-[#FF2633]' : 'text-white/95'
            }`}
          >
            <Settings className="h-[21px] w-[21px]" />
          </button>

          {PLAYER_CONFIG.showPipButton && (
            <button
              type="button"
              onClick={onTogglePip}
              aria-label="Resim İçinde Resim"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-90"
            >
              <PictureInPicture2 className="h-5 w-5" />
            </button>
          )}

          {PLAYER_CONFIG.showFullscreenButton && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Küçük Mod' : 'Büyük Mod'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-90"
            >
              {isFullscreen ? (
                <Minimize2 className="h-5 w-5" />
              ) : (
                <Maximize2 className="h-5 w-5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
