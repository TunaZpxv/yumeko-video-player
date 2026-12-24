import React, { useEffect, useRef, useState } from 'react';
import type { ChapterItem, SpriteSheetConfig } from '../../engines/types';
import { formatTimestamp } from '../../utils/time';

interface TimelineProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  positionRef: React.MutableRefObject<number>;
  lastTelemetryTsRef: React.MutableRefObject<number>;
  durationSec: number;
  bufferedSec: number;
  paused: boolean;
  speed: number;
  chapters: ChapterItem[];
  spriteSheet: SpriteSheetConfig | null;
  isNativeMpv: boolean;
  onSeek: (sec: number) => void;
  onRequestThumbnail: (sec: number) => Promise<string | null>;
}

export const Timeline: React.FC<TimelineProps> = ({
  videoRef,
  positionRef,
  lastTelemetryTsRef,
  durationSec,
  bufferedSec,
  paused,
  speed,
  chapters,
  spriteSheet,
  isNativeMpv,
  onSeek,
  onRequestThumbnail,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);

  const isDraggingRef = useRef(false);
  const dragSecRef = useRef(0);
  const lastDragSeekSentRef = useRef(0);
  const lastThumbBucketRef = useRef<number>(-1);

  const [hoverInfo, setHoverInfo] = useState<{
    sec: number;
    percent: number;
    thumbUrl: string | null;
    chapterTitle: string | null;
  } | null>(null);

  // Zero-rerender 60/120fps DOM CSS transform loop with zero snap-back
  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = requestAnimationFrame(update);
      if (!fillRef.current || !thumbRef.current || durationSec <= 0) return;

      let cur: number;
      if (isDraggingRef.current) {
        cur = dragSecRef.current;
      } else if (!isNativeMpv && videoRef.current && videoRef.current.readyState >= 1) {
        cur = videoRef.current.seeking ? positionRef.current : videoRef.current.currentTime;
      } else {
        cur = positionRef.current;
        if (!paused) {
          const dt = (performance.now() - lastTelemetryTsRef.current) / 1000;
          if (dt > 0 && dt < 0.8) {
            cur = Math.min(durationSec, cur + dt * speed);
          }
        }
      }

      const ratio = Math.max(0, Math.min(1, cur / durationSec));
      fillRef.current.style.transform = `scaleX(${ratio})`;
      thumbRef.current.style.left = `${ratio * 100}%`;
    };
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [durationSec, isNativeMpv, lastTelemetryTsRef, paused, positionRef, speed, videoRef]);

  const calcPointerPosition = (clientX: number) => {
    const el = trackRef.current;
    if (!el || durationSec <= 0) return { sec: 0, percent: 0 };
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return { sec: ratio * durationSec, percent: ratio * 100 };
  };

  const updateHoverPreview = (clientX: number) => {
    const { sec, percent } = calcPointerPosition(clientX);
    const ch = chapters.find((c) => sec >= c.startSec && sec < c.endSec);

    setHoverInfo((prev) => ({
      sec,
      percent,
      thumbUrl: spriteSheet ? null : (prev?.thumbUrl ?? null),
      chapterTitle: ch?.title ?? null,
    }));

    if (!spriteSheet) {
      const bucket = Math.floor(sec / 2) * 2;
      if (bucket !== lastThumbBucketRef.current) {
        lastThumbBucketRef.current = bucket;
        void onRequestThumbnail(sec).then((url) => {
          if (!url) return;
          setHoverInfo((prev) => (prev ? { ...prev, thumbUrl: url } : null));
        });
      }
    }
  };

  const renderSpritePreview = (sec: number) => {
    if (!spriteSheet) return null;
    const maxTiles = spriteSheet.cols * spriteSheet.rows - 1;
    const idx = Math.max(
      0,
      Math.min(maxTiles, Math.floor(sec / spriteSheet.intervalSec)),
    );
    const col = idx % spriteSheet.cols;
    const row = Math.floor(idx / spriteSheet.cols);
    return (
      <div
        className="rounded-lg bg-black"
        style={{
          width: `${spriteSheet.tileW}px`,
          height: `${spriteSheet.tileH}px`,
          backgroundImage: `url(${spriteSheet.url})`,
          backgroundSize: `${spriteSheet.cols * spriteSheet.tileW}px ${spriteSheet.rows * spriteSheet.tileH}px`,
          backgroundPosition: `-${col * spriteSheet.tileW}px -${row * spriteSheet.tileH}px`,
          backgroundRepeat: 'no-repeat',
        }}
      />
    );
  };

  const bufferedPct =
    durationSec > 0 ? Math.max(0, Math.min(100, (bufferedSec / durationSec) * 100)) : 0;

  return (
    <div
      className="group relative flex h-8 w-full cursor-pointer items-center touch-none"
      role="slider"
      aria-label="Video ilerleme çubuğu"
      aria-valuemin={0}
      aria-valuemax={Math.round(durationSec)}
      aria-valuenow={Math.round(positionRef.current)}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        isDraggingRef.current = true;
        const { sec } = calcPointerPosition(e.clientX);
        dragSecRef.current = sec;
        onSeek(sec);
        lastDragSeekSentRef.current = performance.now();
        updateHoverPreview(e.clientX);
      }}
      onPointerMove={(e) => {
        updateHoverPreview(e.clientX);
        if (isDraggingRef.current) {
          const { sec } = calcPointerPosition(e.clientX);
          dragSecRef.current = sec;
          const now = performance.now();
          if (now - lastDragSeekSentRef.current > 75) {
            lastDragSeekSentRef.current = now;
            onSeek(sec);
          }
        }
      }}
      onPointerUp={(e) => {
        if (isDraggingRef.current) {
          isDraggingRef.current = false;
          const { sec } = calcPointerPosition(e.clientX);
          dragSecRef.current = sec;
          onSeek(sec);
        }
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
      onLostPointerCapture={() => {
        isDraggingRef.current = false;
      }}
      onPointerLeave={() => {
        if (!isDraggingRef.current) {
          setHoverInfo(null);
          lastThumbBucketRef.current = -1;
        }
      }}
    >
      {/* Hover Thumbnail & Chapter Preview Card */}
      {hoverInfo && durationSec > 0 && (
        <div
          className="pointer-events-none absolute bottom-10 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5"
          style={{
            left: `clamp(88px, ${hoverInfo.percent}%, calc(100% - 88px))`,
          }}
        >
          <div className="yumeko-glass overflow-hidden rounded-xl p-1 shadow-2xl">
            {spriteSheet ? (
              renderSpritePreview(hoverInfo.sec)
            ) : hoverInfo.thumbUrl ? (
              <img
                src={hoverInfo.thumbUrl}
                alt="Önizleme"
                className="h-[90px] w-[160px] rounded-lg bg-black object-cover"
              />
            ) : (
              <div className="flex h-[78px] w-[144px] items-center justify-center rounded-lg bg-black/80 text-xs text-white/50">
                {formatTimestamp(hoverInfo.sec)}
              </div>
            )}
            <div className="flex flex-col items-center px-2 py-1 text-center">
              {hoverInfo.chapterTitle && (
                <span className="max-w-[168px] truncate text-[10px] font-medium text-white/90">
                  {hoverInfo.chapterTitle}
                </span>
              )}
              <span className="tabular-nums text-xs font-bold text-white">
                {formatTimestamp(hoverInfo.sec)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bar Track */}
      <div
        ref={trackRef}
        className="relative h-1.5 w-full overflow-visible rounded-full bg-white/20 transition-[height] duration-150 group-hover:h-2"
      >
        {/* Buffered Track */}
        {bufferedPct > 0 && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-white/22"
            style={{ width: `${bufferedPct}%` }}
          />
        )}

        {/* Hover ghost highlight */}
        {hoverInfo && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-white/30"
            style={{ width: `${hoverInfo.percent}%` }}
          />
        )}

        {/* Active Crimson Progress Fill */}
        <div
          ref={fillRef}
          className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-gradient-to-r from-[#E50914] to-[#FF2633] shadow-[0_0_12px_rgba(229,9,20,0.45)]"
          style={{ transform: 'scaleX(0)' }}
        />

        {/* Chapter Notches */}
        {durationSec > 0 &&
          chapters.slice(1).map((ch) => {
            const leftPct = (ch.startSec / durationSec) * 100;
            return (
              <div
                key={ch.id}
                className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-black/80"
                style={{ left: `${leftPct}%` }}
              />
            );
          })}

        {/* Spring Thumb */}
        <div
          ref={thumbRef}
          className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-[#FF2633] shadow-[0_0_14px_rgba(229,9,20,0.9)] ring-2 ring-white transition-transform duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-100"
          style={{ left: '0%' }}
        />
      </div>
    </div>
  );
};
