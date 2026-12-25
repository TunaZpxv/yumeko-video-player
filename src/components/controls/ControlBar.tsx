import React from 'react';
import {
  Captions,
  ChevronDown,
  ListVideo,
  Maximize2,
  Minimize2,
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

const SeekIcon: React.FC<{ dir: 'back' | 'fwd' }> = ({ dir }) => (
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
      {PLAYER_CONFIG.seekStepSec}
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
      onPointerDown={(e) => e.stopPropagation()}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') onHoverControls(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') onHoverControls(false);
      }}
      className={`scrim-bottom pointer-events-auto absolute inset-x-0 bottom-0 z-30 px-4 pt-12 pb-[max(12px,env(safe-area-inset-bottom))] transition-opacity sm:px-6 sm:pb-4 ${
        visible
          ? 'opacity-100 duration-150'
          : 'pointer-events-none opacity-0 duration-300'
      }`}
    >
      {isMobileLayout ? (
        /* YOUTUBE MOBILE LAYOUT: Timestamp pill + Fullscreen ABOVE the full-width Timeline */
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleRemainingTime}
              className="tabular-nums rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white active:bg-white/20"
            >
              <span>{formatTimestamp(displayTimeSec)}</span>
              <span className="mx-1 text-white/45">/</span>
              <span className="text-white/75">
                {showRemainingTime
                  ? formatRemaining(displayTimeSec, durationSec)
                  : formatTimestamp(durationSec)}
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              {PLAYER_CONFIG.showMiniPlayerButton && (
                <button
                  type="button"
                  onClick={onMinimizeToDock}
                  aria-label="Küçük Oynatıcı / PiP"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white active:scale-90 active:bg-white/15"
                >
                  <PictureInPicture2 className="h-5 w-5" />
                </button>
              )}
              {PLAYER_CONFIG.showFullscreenButton && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={isFullscreen ? 'Küçük Ekrana Dön' : 'Tam Ekran'}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white active:scale-90 active:bg-white/15"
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
        </div>
      ) : (
        /* DESKTOP LAYOUT */
        <>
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

          <div className="mt-1.5 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={paused ? 'Oynat' : 'Duraklat'}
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
                onClick={() => onSeekRelative(-PLAYER_CONFIG.seekStepSec)}
                aria-label={`${PLAYER_CONFIG.seekStepSec} saniye geri`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 active:scale-95"
              >
                <SeekIcon dir="back" />
              </button>

              <button
                type="button"
                onClick={() => onSeekRelative(PLAYER_CONFIG.seekStepSec)}
                aria-label={`${PLAYER_CONFIG.seekStepSec} saniye ileri`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 active:scale-95"
              >
                <SeekIcon dir="fwd" />
              </button>

              <div className="group/vol flex items-center gap-1">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Sesi aç' : 'Sessize al'}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-5 w-5 text-[#FF2633]" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>
                <div className="flex w-0 items-center gap-1.5 overflow-hidden transition-all duration-200 group-hover/vol:w-28">
                  <input
                    type="range"
                    min={0}
                    max={PLAYER_CONFIG.maxVolumeBoost}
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
                className="tabular-nums ml-1 shrink-0 rounded-md px-2 py-1 text-sm font-medium text-[#F5F5F7]/90 transition hover:bg-white/12"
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

            <div className="flex shrink-0 items-center gap-2">
              {PLAYER_CONFIG.showQualitySelector && (
                <button
                  type="button"
                  onClick={() => togglePopover('quality')}
                  aria-label="Video Kalitesi"
                  className={`flex h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition hover:bg-white/15 ${
                    activePopover === 'quality' ? 'bg-white/18 text-white' : 'text-white/90'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FF2633]" />
                  <span className="max-w-[96px] truncate">{effectiveQualityLabel}</span>
                </button>
              )}

              {PLAYER_CONFIG.enableVideoEq && (
                <button
                  type="button"
                  onClick={() => togglePopover('video-eq')}
                  aria-label="Görüntü ve İstatistikler"
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 ${
                    activePopover === 'video-eq' ? 'bg-white/18 text-white' : 'text-white/90'
                  }`}
                >
                  <SlidersHorizontal className="h-[17px] w-[17px]" />
                </button>
              )}

              {PLAYER_CONFIG.showSpeedSelector && (
                <button
                  type="button"
                  onClick={() => togglePopover('speed')}
                  aria-label="Oynatma Hızı"
                  className={`tabular-nums flex h-10 items-center justify-center rounded-full px-2.5 text-xs font-semibold transition hover:bg-white/15 ${
                    activePopover === 'speed' ? 'bg-white/18 text-white' : 'text-white/90'
                  }`}
                >
                  {speed.toFixed(speed % 1 === 0 ? 1 : 2).replace(/\.0$/, '.0')}x
                </button>
              )}

              {playlist.length > 1 && (
                <button
                  type="button"
                  onClick={() => togglePopover('playlist')}
                  aria-label="Bölümler ve Oynatma Listesi"
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 ${
                    activePopover === 'playlist' ? 'bg-white/18 text-white' : 'text-white/90'
                  }`}
                >
                  <ListVideo className="h-[18px] w-[18px]" />
                </button>
              )}

              {PLAYER_CONFIG.showAudioSubtitles && (
                <button
                  type="button"
                  onClick={() => togglePopover('audio-sub')}
                  aria-label="Ses ve Altyazılar"
                  className={`flex h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition hover:bg-white/15 ${
                    activePopover === 'audio-sub' ? 'bg-white/18 text-white' : 'text-white/90'
                  }`}
                >
                  <Captions className="h-5 w-5" />
                  <span className="hidden lg:inline">Ses ve Altyazılar</span>
                </button>
              )}

              {PLAYER_CONFIG.showMiniPlayerButton && (
                <button
                  type="button"
                  onClick={onMinimizeToDock}
                  aria-label="Küçük Ekrana Al"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 active:scale-95"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              )}

              {PLAYER_CONFIG.showPipButton && (
                <button
                  type="button"
                  onClick={onTogglePip}
                  aria-label="Resim İçinde Resim"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
                >
                  <PictureInPicture2 className="h-[18px] w-[18px]" />
                </button>
              )}

              {PLAYER_CONFIG.showFullscreenButton && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={isFullscreen ? 'Küçük Ekrana Dön' : 'Tam Ekran'}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-95"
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
        </>
      )}
    </div>
  );
};
