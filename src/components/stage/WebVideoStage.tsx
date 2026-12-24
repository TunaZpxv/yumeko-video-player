import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { AmbientConfig } from '../../engines/types';
import { usePlayerStore } from '../../stores/playerStore';

interface WebVideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  ambient: AmbientConfig;
  isNativeMpv: boolean;
  isMiniPlayer: boolean;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
  onSeekRelative: (deltaSec: number) => void;
  onHold2xStart: () => void;
  onHold2xEnd: () => void;
  onWakeHud: () => void;
}

export const WebVideoStage: React.FC<WebVideoStageProps> = ({
  videoRef,
  ambient,
  isNativeMpv,
  isMiniPlayer,
  onTogglePlay,
  onToggleFullscreen,
  onSeekRelative,
  onHold2xStart,
  onHold2xEnd,
  onWakeHud,
}) => {
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const primarySubLines = usePlayerStore((s) => s.primarySubLines);
  const secondarySubLines = usePlayerStore((s) => s.secondarySubLines);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const videoFilter = usePlayerStore((s) => s.videoFilter);
  const hasMedia = usePlayerStore((s) => s.hasMedia);

  const [rippleSide, setRippleSide] = useState<'left' | 'right' | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'center' | 'right' }>({
    time: 0,
    side: 'center',
  });
  const longPressRef = useRef<number | null>(null);
  const isLongPressingRef = useRef(false);

  // Web Ambient Mode: 64x36 offscreen sampling @ ~18Hz + Temporal EMA + Luminance Clamp
  useEffect(() => {
    if (isNativeMpv || !ambient.enabled || !hasMedia) return;
    const displayCanvas = ambientCanvasRef.current;
    const video = videoRef.current;
    if (!displayCanvas || !video) return;

    if (!sampleCanvasRef.current) {
      const sc = document.createElement('canvas');
      sc.width = 64;
      sc.height = 36;
      sampleCanvasRef.current = sc;
    }

    const sampleCtx = sampleCanvasRef.current.getContext('2d', { willReadFrequently: true });
    const displayCtx = displayCanvas.getContext('2d');
    if (!sampleCtx || !displayCtx) return;

    const emaBuffer = new Float32Array(64 * 36 * 3);
    let initialized = false;
    let rafId = 0;
    let lastSample = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastSample < 55) return;
      lastSample = now;

      if (video.readyState < 2 || video.videoWidth === 0) return;

      try {
        sampleCtx.drawImage(video, 0, 0, 64, 36);
        const frame = sampleCtx.getImageData(0, 0, 64, 36);
        const data = frame.data;
        const maxLuminance = 255 * 0.34 * Math.max(0.3, Math.min(1.3, ambient.intensity));

        for (let i = 0, p = 0; i < data.length; i += 4, p += 3) {
          let r = data[i];
          let g = data[i + 1];
          let b = data[i + 2];

          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = luma + (r - luma) * 1.22;
          g = luma + (g - luma) * 1.22;
          b = luma + (b - luma) * 1.22;
          if (luma > maxLuminance && luma > 1) {
            const scale = maxLuminance / luma;
            r *= scale;
            g *= scale;
            b *= scale;
          }

          if (!initialized) {
            emaBuffer[p] = r;
            emaBuffer[p + 1] = g;
            emaBuffer[p + 2] = b;
          } else {
            const prevLuma =
              0.2126 * emaBuffer[p] + 0.7152 * emaBuffer[p + 1] + 0.0722 * emaBuffer[p + 2];
            const alpha = luma < prevLuma ? 0.22 : 0.14;
            emaBuffer[p] += (r - emaBuffer[p]) * alpha;
            emaBuffer[p + 1] += (g - emaBuffer[p + 1]) * alpha;
            emaBuffer[p + 2] += (b - emaBuffer[p + 2]) * alpha;
          }

          data[i] = Math.max(0, Math.min(255, emaBuffer[p]));
          data[i + 1] = Math.max(0, Math.min(255, emaBuffer[p + 1]));
          data[i + 2] = Math.max(0, Math.min(255, emaBuffer[p + 2]));
          data[i + 3] = 255;
        }
        initialized = true;
        sampleCtx.putImageData(frame, 0, 0);
        displayCtx.drawImage(
          sampleCanvasRef.current!,
          0,
          0,
          displayCanvas.width,
          displayCanvas.height,
        );
      } catch {
        // Ignore CORS-tainted external streams
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [ambient.enabled, ambient.intensity, hasMedia, isNativeMpv, videoRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMiniPlayer) return;
    onWakeHud();
    if (e.pointerType === 'touch') {
      isLongPressingRef.current = false;
      longPressRef.current = window.setTimeout(() => {
        isLongPressingRef.current = true;
        onHold2xStart();
      }, 320);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMiniPlayer) return;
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

  const isCinemaFrame = !isMiniPlayer && ambient.enabled && ambient.style === 'cinema';
  const cssFilter = `brightness(${videoFilter.brightness}%) contrast(${videoFilter.contrast}%) saturate(${videoFilter.saturation}%)`;
  const aspectClass =
    videoFilter.aspectMode === 'cover'
      ? 'object-cover'
      : videoFilter.aspectMode === '21:9'
        ? 'object-cover aspect-[21/9]'
        : videoFilter.aspectMode === '16:9'
          ? 'object-fill aspect-video'
          : 'object-contain';

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={(e) => {
        if (isMiniPlayer) return;
        if (e.detail === 1 && window.matchMedia('(pointer: fine)').matches) {
          onTogglePlay();
        }
      }}
      onDoubleClick={(e) => {
        if (isMiniPlayer) return;
        e.stopPropagation();
        onToggleFullscreen();
      }}
    >
      {/* Web Ambient Glow Layer */}
      {!isNativeMpv && !isMiniPlayer && (
        <canvas
          ref={ambientCanvasRef}
          width={64}
          height={36}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 transition-opacity duration-500"
          style={{
            opacity: ambient.enabled ? 0.95 : 0,
            filter: 'blur(68px) saturate(165%)',
          }}
        />
      )}

      {/* Persistent HTML5 Video Element (never unmounted!) */}
      {!isNativeMpv && (
        <div
          className={`relative z-10 flex items-center justify-center transition-all duration-500 ease-out ${
            isCinemaFrame
              ? 'h-[88%] w-[90%] max-w-[92vw] overflow-hidden rounded-2xl shadow-[0_32px_90px_rgba(0,0,0,0.85)] ring-1 ring-white/12'
              : 'h-full w-full'
          }`}
        >
          <video
            ref={videoRef}
            playsInline
            preload="auto"
            style={{ filter: cssFilter }}
            className={`h-full w-full bg-black ${aspectClass}`}
          />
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

      {/* Secondary Subtitle (Top) */}
      {!isNativeMpv && !isMiniPlayer && secondarySubLines.length > 0 && (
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
      {!isNativeMpv && !isMiniPlayer && primarySubLines.length > 0 && (
        <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex justify-center sm:bottom-24">
          <div
            className="max-w-4xl rounded-lg bg-black/65 px-4 py-1.5 text-center font-semibold tracking-tight text-white shadow-lg"
            style={{
              fontSize: 'clamp(15px, 2.1vw, 32px)',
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
      {!isMiniPlayer && rippleSide && (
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
