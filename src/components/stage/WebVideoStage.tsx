import React, { useRef, useState } from 'react';
import {
  Loader2,
  Lock,
  Pause,
  Play,
  Sun,
  Unlock,
  Volume2,
} from 'lucide-react';
import { PLAYER_CONFIG } from '../../config/playerConfig';
import type { PlayerViewMode } from '../../stores/playerStore';
import { usePlayerStore } from '../../stores/playerStore';
import { formatTimestamp } from '../../utils/time';

interface WebVideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  viewMode: PlayerViewMode;
  hudVisible: boolean;
  isEmbedMode: boolean;
  isMobileLayout: boolean;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
  onSwipeDownToMini: () => void;
  onSeek: (sec: number) => void;
  onSeekRelative: (deltaSec: number) => void;
  onVolumeChange: (v: number) => void;
  onBrightnessChange: (b: number) => void;
  onHold2xStart: () => void;
  onHold2xEnd: () => void;
  onWakeHud: () => void;
  onToggleHud: () => void;
}

type GestureMode = 'pending' | 'brightness' | 'volume' | 'seek' | 'swipe-down';

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('button, input, a, [role="slider"], [role="dialog"]'));
}

const CenterSeekIcon: React.FC<{ dir: 'back' | 'fwd'; seconds: number }> = ({ dir, seconds }) => (
  <svg viewBox="0 0 36 36" className="h-9 w-9 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]" fill="none">
    {dir === 'back' ? (
      <path
        d="M15 8H9l3.5-3.5M9 8l3.5 3.5M9 8h11a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7h-2"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ) : (
      <path
        d="M21 8h6l-3.5-3.5M27 8l-3.5 3.5M27 8H16a7 7 0 0 0-7 7v6a7 7 0 0 0 7 7h2"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
    <text
      x="18"
      y="24"
      textAnchor="middle"
      fill="currentColor"
      fontSize="10.5"
      fontWeight="800"
      fontFamily="system-ui, sans-serif"
    >
      {seconds}
    </text>
  </svg>
);

export const WebVideoStage: React.FC<WebVideoStageProps> = ({
  videoRef,
  viewMode,
  hudVisible,
  isEmbedMode,
  isMobileLayout,
  onTogglePlay,
  onToggleFullscreen,
  onSwipeDownToMini,
  onSeek,
  onSeekRelative,
  onVolumeChange,
  onBrightnessChange,
  onHold2xStart,
  onHold2xEnd,
  onWakeHud,
  onToggleHud,
}) => {
  const primarySubLines = usePlayerStore((s) => s.primarySubLines);
  const secondarySubLines = usePlayerStore((s) => s.secondarySubLines);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const paused = usePlayerStore((s) => s.paused);
  const durationSec = usePlayerStore((s) => s.durationSec);
  const volume = usePlayerStore((s) => s.volume);
  const videoFilter = usePlayerStore((s) => s.videoFilter);
  const hasMedia = usePlayerStore((s) => s.hasMedia);
  const isScreenLocked = usePlayerStore((s) => s.isScreenLocked);
  const setScreenLocked = usePlayerStore((s) => s.setScreenLocked);
  const isHold2x = usePlayerStore((s) => s.isHold2x);

  const [ripple, setRipple] = useState<{ side: 'left' | 'right'; totalSec: number } | null>(null);
  const [gestureHud, setGestureHud] = useState<
    | { kind: 'brightness'; value: number }
    | { kind: 'volume'; value: number }
    | { kind: 'seek'; targetSec: number; deltaSec: number }
    | null
  >(null);
  const [swipeDy, setSwipeDy] = useState(0);
  const [lockHintVisible, setLockHintVisible] = useState(false);

  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    mode: GestureMode;
    startBrightness: number;
    startVolume: number;
    startVideoSec: number;
    targetSeekSec: number;
    side: 'left' | 'right';
    width: number;
    height: number;
  } | null>(null);

  const singleTapTimerRef = useRef<number | null>(null);
  const doubleTapAccRef = useRef<{ side: 'left' | 'right'; count: number; lastAt: number }>({
    side: 'left',
    count: 0,
    lastAt: 0,
  });
  const longPressRef = useRef<number | null>(null);
  const isLongPressingRef = useRef(false);
  const rippleTimerRef = useRef<number | null>(null);
  const lockHintTimerRef = useRef<number | null>(null);

  const isMini = viewMode === 'mini';

  const clearLongPress = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMini || isInteractiveTarget(e.target)) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      gestureRef.current = null;
      clearLongPress();
      return;
    }

    if (isScreenLocked) {
      setLockHintVisible(true);
      if (lockHintTimerRef.current !== null) window.clearTimeout(lockHintTimerRef.current);
      lockHintTimerRef.current = window.setTimeout(() => setLockHintVisible(false), 2600);
      return;
    }

    if (e.pointerType !== 'touch') {
      onWakeHud();
      return;
    }

    if (!PLAYER_CONFIG.enableTouchGestures) {
      onToggleHud();
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const side: 'left' | 'right' = relX < 0.5 ? 'left' : 'right';
    const currentSec = videoRef.current?.currentTime ?? 0;

    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      mode: 'pending',
      startBrightness: videoFilter.brightness,
      startVolume: volume,
      startVideoSec: currentSec,
      targetSeekSec: currentSec,
      side,
      width: rect.width,
      height: rect.height,
    };

    if (PLAYER_CONFIG.enableLongPress2x) {
      isLongPressingRef.current = false;
      clearLongPress();
      longPressRef.current = window.setTimeout(() => {
        if (gestureRef.current?.mode === 'pending') {
          isLongPressingRef.current = true;
          onHold2xStart();
        }
      }, 350);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (isMini || isScreenLocked || !g || e.pointerId !== g.pointerId || isLongPressingRef.current) {
      return;
    }

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (g.mode === 'pending') {
      if (absDx < 16 && absDy < 16) return;
      clearLongPress();

      if (absDx > absDy * 1.25 && PLAYER_CONFIG.enableSwipeSeek && durationSec > 0) {
        g.mode = 'seek';
      } else if (absDy > absDx * 1.25) {
        if (
          dy > 0 &&
          viewMode === 'inline' &&
          !isEmbedMode &&
          PLAYER_CONFIG.enableSwipeDownMini &&
          absDx < 40
        ) {
          g.mode = 'swipe-down';
        } else if (g.side === 'left' && PLAYER_CONFIG.enableSwipeBrightness) {
          g.mode = 'brightness';
        } else if (g.side === 'right' && PLAYER_CONFIG.enableSwipeVolume) {
          g.mode = 'volume';
        }
      }
    }

    if (g.mode === 'swipe-down') {
      setSwipeDy(Math.max(0, Math.min(200, dy)));
    } else if (g.mode === 'brightness') {
      const deltaPct = (-dy / Math.max(180, g.height * 0.6)) * 110;
      const next = Math.round(Math.max(30, Math.min(150, g.startBrightness + deltaPct)));
      onBrightnessChange(next);
      setGestureHud({ kind: 'brightness', value: next });
    } else if (g.mode === 'volume') {
      const maxV = PLAYER_CONFIG.maxVolumeBoost;
      const deltaPct = (-dy / Math.max(180, g.height * 0.6)) * maxV;
      const next = Math.round(Math.max(0, Math.min(maxV, g.startVolume + deltaPct)));
      onVolumeChange(next);
      setGestureHud({ kind: 'volume', value: next });
    } else if (g.mode === 'seek') {
      const seekSpan = Math.min(120, Math.max(30, durationSec * 0.35));
      const deltaSec = (dx / Math.max(220, g.width)) * seekSpan;
      const target = Math.max(0, Math.min(durationSec, g.startVideoSec + deltaSec));
      g.targetSeekSec = target;
      setGestureHud({ kind: 'seek', targetSec: target, deltaSec: target - g.startVideoSec });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    clearLongPress();

    if (isMini || isScreenLocked || isInteractiveTarget(e.target)) {
      gestureRef.current = null;
      return;
    }

    if (isLongPressingRef.current) {
      isLongPressingRef.current = false;
      gestureRef.current = null;
      onHold2xEnd();
      return;
    }

    if (!g || e.pointerId !== g.pointerId) return;
    gestureRef.current = null;

    if (g.mode === 'swipe-down') {
      const committed = swipeDy > 70;
      setSwipeDy(0);
      if (committed) onSwipeDownToMini();
      return;
    }

    if (g.mode === 'seek') {
      onSeek(g.targetSeekSec);
      setGestureHud(null);
      return;
    }

    if (g.mode === 'brightness' || g.mode === 'volume') {
      setGestureHud(null);
      return;
    }

    // Touch Tap (mode === 'pending')
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const tapSide: 'left' | 'center' | 'right' =
      relX < 0.35 ? 'left' : relX > 0.65 ? 'right' : 'center';

    if (
      PLAYER_CONFIG.enableDoubleTapSeek &&
      tapSide !== 'center' &&
      now - doubleTapAccRef.current.lastAt < 300 &&
      doubleTapAccRef.current.side === tapSide
    ) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      const nextCount = doubleTapAccRef.current.count + 1;
      doubleTapAccRef.current = { side: tapSide, count: nextCount, lastAt: now };

      const step = PLAYER_CONFIG.seekStepSec;
      onSeekRelative(tapSide === 'left' ? -step : step);
      setRipple({ side: tapSide, totalSec: nextCount * step });
      if (rippleTimerRef.current !== null) window.clearTimeout(rippleTimerRef.current);
      rippleTimerRef.current = window.setTimeout(() => {
        setRipple(null);
        doubleTapAccRef.current.count = 0;
      }, 550);
      return;
    }

    doubleTapAccRef.current = { side: tapSide === 'center' ? 'left' : tapSide, count: 0, lastAt: now };
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = window.setTimeout(() => {
      onToggleHud();
      singleTapTimerRef.current = null;
    }, PLAYER_CONFIG.enableDoubleTapSeek && tapSide !== 'center' ? 220 : 0);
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
  const showCenterCluster = hasMedia && !isBuffering && !isMini && !isScreenLocked && (hudVisible || paused);

  return (
    <div
      data-gesture-surface="true"
      style={
        swipeDy > 0
          ? {
              transform: `translateY(${swipeDy}px) scale(${swipeScale})`,
              opacity: Math.max(0.55, 1 - swipeDy / 360),
            }
          : undefined
      }
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black touch-none transition-[transform,opacity] duration-150 ease-out"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        clearLongPress();
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        gestureRef.current = null;
        setGestureHud(null);
        setSwipeDy(0);
      }}
      onClick={(e) => {
        if (isMini || isScreenLocked || isInteractiveTarget(e.target) || isMobileLayout) return;
        if (e.detail === 1 && window.matchMedia('(pointer: fine)').matches) {
          onTogglePlay();
        }
      }}
      onDoubleClick={(e) => {
        if (isMini || isScreenLocked || isInteractiveTarget(e.target) || isMobileLayout) return;
        if (window.matchMedia('(pointer: fine)').matches) {
          e.stopPropagation();
          onToggleFullscreen();
        }
      }}
    >
      {/* Persistent HTML5 Video Element (never unmounted!) */}
      <video
        ref={videoRef}
        playsInline
        preload="auto"
        style={{ filter: cssFilter }}
        className={`h-full w-full bg-black ${aspectClass}`}
      />

      {/* Subtle Scrim when HUD is visible */}
      {hasMedia && hudVisible && !isScreenLocked && !isMini && (
        <div className="pointer-events-none absolute inset-0 z-10 bg-black/35 transition-opacity duration-150" />
      )}

      {/* Long-press 2.0x Speed Pill */}
      {isHold2x && (
        <div className="yumeko-pill pointer-events-none absolute top-4 left-1/2 z-30 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-xl">
          {PLAYER_CONFIG.longPressSpeed.toFixed(1)}x Hızlı Oynatma
        </div>
      )}

      {/* Vertical Brightness / Volume & Horizontal Seek Gesture HUD */}
      {gestureHud && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          {gestureHud.kind === 'seek' ? (
            <div className="flex flex-col items-center rounded-2xl bg-[#1F1F1F]/95 px-5 py-3 text-white shadow-2xl">
              <span className="tabular-nums text-lg font-bold">
                {formatTimestamp(gestureHud.targetSec)}
              </span>
              <span className="tabular-nums text-xs font-semibold text-[#FF2633]">
                {gestureHud.deltaSec >= 0 ? '+' : ''}
                {Math.round(gestureHud.deltaSec)} sn
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-[#1F1F1F]/95 px-5 py-4 text-white shadow-2xl">
              {gestureHud.kind === 'brightness' ? (
                <Sun className="h-6 w-6 text-amber-300" />
              ) : (
                <Volume2 className="h-6 w-6 text-[#FF2633]" />
              )}
              <div className="h-24 w-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className="w-full rounded-full bg-white transition-all duration-75"
                  style={{
                    height: `${Math.min(
                      100,
                      gestureHud.kind === 'brightness'
                        ? ((gestureHud.value - 30) / 120) * 100
                        : (gestureHud.value / PLAYER_CONFIG.maxVolumeBoost) * 100,
                    )}%`,
                    marginTop: `${Math.max(
                      0,
                      100 -
                        (gestureHud.kind === 'brightness'
                          ? ((gestureHud.value - 30) / 120) * 100
                          : (gestureHud.value / PLAYER_CONFIG.maxVolumeBoost) * 100),
                    )}%`,
                  }}
                />
              </div>
              <span className="tabular-nums text-xs font-bold">{gestureHud.value}%</span>
            </div>
          )}
        </div>
      )}

      {/* Buffering Spinner */}
      {isBuffering && hasMedia && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        </div>
      )}

      {/* Center Transport Controls: ↺ 10  |  ▶ / ⏸  |  10 ↻ */}
      {showCenterCluster && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center gap-12 sm:gap-20">
          {hudVisible && (
            <button
              type="button"
              aria-label={`${PLAYER_CONFIG.seekStepSec} saniye geri`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onWakeHud();
                onSeekRelative(-PLAYER_CONFIG.seekStepSec);
              }}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full text-white/95 transition active:scale-90 hover:bg-black/30"
            >
              <CenterSeekIcon dir="back" seconds={PLAYER_CONFIG.seekStepSec} />
            </button>
          )}

          <button
            type="button"
            aria-label={paused ? 'Oynat' : 'Duraklat'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onWakeHud();
              onTogglePlay();
            }}
            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.85)] transition active:scale-90"
          >
            {paused ? (
              <Play className="ml-1 h-11 w-11 fill-white" />
            ) : (
              <Pause className="h-11 w-11 fill-white" />
            )}
          </button>

          {hudVisible && (
            <button
              type="button"
              aria-label={`${PLAYER_CONFIG.seekStepSec} saniye ileri`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onWakeHud();
                onSeekRelative(PLAYER_CONFIG.seekStepSec);
              }}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full text-white/95 transition active:scale-90 hover:bg-black/30"
            >
              <CenterSeekIcon dir="fwd" seconds={PLAYER_CONFIG.seekStepSec} />
            </button>
          )}
        </div>
      )}

      {/* Screen Lock Unlock Pill */}
      {isScreenLocked && lockHintVisible && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 z-40 flex justify-center">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setScreenLocked(false);
              onWakeHud();
            }}
            className="pointer-events-auto flex h-12 items-center gap-2.5 rounded-full bg-[#1F1F1F] px-5 text-sm font-semibold text-white shadow-2xl ring-1 ring-white/20 active:scale-95"
          >
            <Lock className="h-4 w-4 text-[#FF2633]" />
            <span>Ekran Kilitli — Kilidi Aç</span>
            <Unlock className="h-4 w-4 text-white/75" />
          </button>
        </div>
      )}

      {/* Secondary Subtitle (Top) */}
      {!isMini && secondarySubLines.length > 0 && (
        <div className="pointer-events-none absolute inset-x-4 top-6 z-20 flex justify-center">
          <div className="max-w-3xl rounded-lg bg-black/65 px-3.5 py-1.5 text-center text-sm font-medium text-[#F5F5F7]/90 sm:text-base">
            {secondarySubLines.map((line, i) => (
              <div key={i} className="whitespace-pre-line">
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary Subtitle (Bottom) */}
      {!isMini && primarySubLines.length > 0 && (
        <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex justify-center sm:bottom-24">
          <div
            className="max-w-4xl rounded-lg bg-black/70 px-4 py-1.5 text-center font-semibold tracking-tight text-white shadow-lg"
            style={{
              fontSize: 'clamp(14px, 2vw, 28px)',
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

      {/* Touch Double-Tap ±10s Cumulative Visual Ripple */}
      {!isMini && ripple && (
        <div
          className={`pointer-events-none absolute inset-y-0 z-20 flex w-2/5 items-center justify-center bg-white/12 animate-pulse-fade ${
            ripple.side === 'left' ? 'left-0 rounded-r-full' : 'right-0 rounded-l-full'
          }`}
        >
          <span className="text-base font-bold text-white sm:text-lg">
            {ripple.side === 'left' ? `« ${ripple.totalSec} sn` : `${ripple.totalSec} sn »`}
          </span>
        </div>
      )}
    </div>
  );
};
