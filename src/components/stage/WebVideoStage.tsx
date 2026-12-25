import React, { useRef, useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import type { PlayerViewMode } from '../../stores/playerStore';
import { usePlayerStore } from '../../stores/playerStore';

interface WebVideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isNativeMpv: boolean;
  viewMode: PlayerViewMode;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
  onSwipeDownToMini: () => void;
  onSeekRelative: (deltaSec: number) => void;
  onHold2xStart: () => void;
  onHold2xEnd: () => void;
  onWakeHud: () => void;
}

export const WebVideoStage: React.FC<WebVideoStageProps> = ({
  videoRef,
  isNativeMpv,
  viewMode,
  onTogglePlay,
  onToggleFullscreen,
  onSwipeDownToMini,
  onSeekRelative,
  onHold2xStart,
  onHold2xEnd,
  onWakeHud,
}) => {
  const primarySubLines = usePlayerStore((s) => s.primarySubLines);
  const secondarySubLines = usePlayerStore((s) => s.secondarySubLines);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const paused = usePlayerStore((s) => s.paused);
  const videoFilter = usePlayerStore((s) => s.videoFilter);
  const hasMedia = usePlayerStore((s) => s.hasMedia);

  const [rippleSide, setRippleSide] = useState<'left' | 'right' | null>(null);
  const [swipeDy, setSwipeDy] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const swipeTriggeredRef = useRef(false);

  const lastTapRef = useRef<{ time: number; side: 'left' | 'center' | 'right' }>({
    time: 0,
    side: 'center',
  });
  const longPressRef = useRef<number | null>(null);
  const isLongPressingRef = useRef(false);

  const isMini = viewMode === 'mini';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMini) return;
    onWakeHud();
    swipeTriggeredRef.current = false;

    if (viewMode === 'inline') {
      swipeStartRef.current = { x: e.clientX, y: e.clientY, active: false };
    }

    if (e.pointerType === 'touch') {
      isLongPressingRef.current = false;
      longPressRef.current = window.setTimeout(() => {
        if (!swipeStartRef.current?.active) {
          isLongPressingRef.current = true;
          onHold2xStart();
        }
      }, 340);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'inline' || !swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;

    if (!swipeStartRef.current.active && dy > 18 && dy > Math.abs(dx) * 1.25) {
      swipeStartRef.current.active = true;
      if (longPressRef.current !== null) {
        window.clearTimeout(longPressRef.current);
        longPressRef.current = null;
      }
    }

    if (swipeStartRef.current.active) {
      setSwipeDy(Math.max(0, Math.min(200, dy)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMini) return;

    if (swipeStartRef.current?.active) {
      const committed = swipeDy > 70;
      swipeStartRef.current = null;
      setSwipeDy(0);
      if (committed) {
        swipeTriggeredRef.current = true;
        onSwipeDownToMini();
      }
      return;
    }
    swipeStartRef.current = null;
    setSwipeDy(0);

    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
    if (isLongPressingRef.current) {
      isLongPressingRef.current = false;
      onHold2xEnd();
      return;
    }

    if (e.pointerType === 'touch') {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const side: 'left' | 'center' | 'right' =
        relX < 0.35 ? 'left' : relX > 0.65 ? 'right' : 'center';
      const now = Date.now();
      if (
        now - lastTapRef.current.time < 280 &&
        side !== 'center' &&
        lastTapRef.current.side === side
      ) {
        onSeekRelative(side === 'left' ? -10 : 10);
        setRippleSide(side);
        window.setTimeout(() => setRippleSide(null), 450);
        lastTapRef.current.time = 0;
        return;
      }
      lastTapRef.current = { time: now, side };
    }
  };

  const cssFilter = `brightness(${videoFilter.brightness}%) contrast(${videoFilter.contrast}%) saturate(${videoFilter.saturation}%)`;
  const aspectClass =
    videoFilter.aspectMode === 'cover'
      ? 'object-cover'
      : videoFilter.aspectMode === '21:9'
        ? 'object-cover aspect-[21/9]'
        : videoFilter.aspectMode === '16:9'
          ? 'object-fill aspect-video'
          : 'object-contain';

  const swipeScale = swipeDy > 0 ? Math.max(0.84, 1 - swipeDy / 850) : 1;

  return (
    <div
      style={
        swipeDy > 0
          ? {
              transform: `translateY(${swipeDy}px) scale(${swipeScale})`,
              opacity: Math.max(0.55, 1 - swipeDy / 360),
            }
          : undefined
      }
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black transition-[transform,opacity] duration-150 ease-out"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        swipeStartRef.current = null;
        setSwipeDy(0);
      }}
      onClick={(e) => {
        if (isMini || swipeTriggeredRef.current) {
          swipeTriggeredRef.current = false;
          return;
        }
        if (e.detail === 1 && window.matchMedia('(pointer: fine)').matches) {
          onTogglePlay();
        }
      }}
      onDoubleClick={(e) => {
        if (isMini) return;
        e.stopPropagation();
        onToggleFullscreen();
      }}
    >
      {/* Persistent HTML5 Video Element (never unmounted!) */}
      {!isNativeMpv && (
        <video
          ref={videoRef}
          playsInline
          preload="auto"
          style={{ filter: cssFilter }}
          className={`h-full w-full bg-black ${aspectClass}`}
        />
      )}

      {/* Swipe-Down Hint Pill */}
      {swipeDy > 24 && (
        <div className="yumeko-pill pointer-events-none absolute top-4 left-1/2 z-30 -translate-x-1/2 rounded-full px-3 py-1 text-[11px] font-semibold text-white">
          {swipeDy > 70 ? 'Küçük Oynatıcı / PiP için bırakın' : 'Küçültmek için aşağı çekin'}
        </div>
      )}

      {/* Buffering Spinner */}
      {isBuffering && hasMedia && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="yumeko-pill flex h-12 w-12 items-center justify-center rounded-full">
            <Loader2 className="h-6 w-6 animate-spin text-[#FF2633]" />
          </div>
        </div>
      )}

      {/* Prominent Center Play Button when Paused (ensures 1-tap start on touch/WebView) */}
      {hasMedia && paused && !isBuffering && !isMini && (
        <button
          type="button"
          aria-label="Oynat"
          onClick={(e) => {
            e.stopPropagation();
            onWakeHud();
            onTogglePlay();
          }}
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/20 transition hover:bg-black/30"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E50914] text-white shadow-[0_12px_40px_rgba(229,9,20,0.65)] ring-2 ring-white/25 transition active:scale-95 sm:h-20 sm:w-20">
            <Play className="ml-1 h-8 w-8 fill-white sm:h-9 sm:w-9" />
          </span>
        </button>
      )}

      {/* Secondary Subtitle (Top) */}
      {!isNativeMpv && !isMini && secondarySubLines.length > 0 && (
        <div className="pointer-events-none absolute inset-x-4 top-14 z-20 flex justify-center">
          <div className="max-w-3xl rounded-lg bg-black/60 px-3.5 py-1.5 text-center text-sm font-medium text-[#F5F5F7]/90 backdrop-blur-md sm:text-base">
            {secondarySubLines.map((line, i) => (
              <div key={i} className="whitespace-pre-line">
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary Subtitle (Bottom) */}
      {!isNativeMpv && !isMini && primarySubLines.length > 0 && (
        <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex justify-center sm:bottom-24">
          <div
            className="max-w-4xl rounded-lg bg-black/65 px-4 py-1.5 text-center font-semibold tracking-tight text-white shadow-lg"
            style={{
              fontSize: 'clamp(14px, 2vw, 30px)',
              textShadow: '0 2px 10px rgba(0,0,0,0.9)',
            }}
          >
            {primarySubLines.map((line, i) => (
              <div key={i} className="whitespace-pre-line leading-snug">
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Touch Double-Tap ±10s Visual Ripple */}
      {!isMini && rippleSide && (
        <div
          className={`pointer-events-none absolute inset-y-0 z-20 flex w-1/3 items-center justify-center bg-white/10 backdrop-blur-sm animate-pulse-fade ${
            rippleSide === 'left' ? 'left-0 rounded-r-full' : 'right-0 rounded-l-full'
          }`}
        >
          <span className="text-lg font-bold text-white">
            {rippleSide === 'left' ? '« 10 sn' : '10 sn »'}
          </span>
        </div>
      )}
    </div>
  );
};
