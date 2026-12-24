import React, { useRef } from 'react';
import {
  Maximize2,
  Move,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Scaling,
  X,
} from 'lucide-react';
import { usePlayerStore } from '../../stores/playerStore';

interface MiniPlayerChromeProps {
  onDragOffset: (dx: number, dy: number) => void;
  onTogglePlay: () => void;
  onSeekRelative: (delta: number) => void;
  onSeekPercent: (ratio: number) => void;
  onExpandFull: () => void;
  onSystemPip: () => void;
  onCloseMini: () => void;
}

export const MiniPlayerChrome: React.FC<MiniPlayerChromeProps> = ({
  onDragOffset,
  onTogglePlay,
  onSeekRelative,
  onSeekPercent,
  onExpandFull,
  onSystemPip,
  onCloseMini,
}) => {
  const paused = usePlayerStore((s) => s.paused);
  const mediaTitle = usePlayerStore((s) => s.mediaTitle);
  const displayTimeSec = usePlayerStore((s) => s.displayTimeSec);
  const durationSec = usePlayerStore((s) => s.durationSec);
  const miniPlayerSize = usePlayerStore((s) => s.miniPlayerSize);
  const cycleMiniPlayerSize = usePlayerStore((s) => s.cycleMiniPlayerSize);

  const draggingRef = useRef<{ startX: number; startY: number } | null>(null);
  const progressPct =
    durationSec > 0 ? Math.max(0, Math.min(100, (displayTimeSec / durationSec) * 100)) : 0;

  return (
    <div className="group/mini absolute inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-black/75 via-transparent to-black/70 opacity-100 transition-opacity duration-200 sm:opacity-0 sm:hover:opacity-100">
      {/* Top Drag Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = { startX: e.clientX, startY: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - draggingRef.current.startX;
          const dy = e.clientY - draggingRef.current.startY;
          draggingRef.current = { startX: e.clientX, startY: e.clientY };
          onDragOffset(dx, dy);
        }}
        onPointerUp={() => {
          draggingRef.current = null;
        }}
        onPointerCancel={() => {
          draggingRef.current = null;
        }}
        className="flex cursor-grab items-center justify-between gap-2 px-2.5 pt-2 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <Move className="h-3.5 w-3.5 shrink-0 text-white/70" />
          <span className="truncate text-[11px] font-semibold text-white/95">
            {mediaTitle}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={cycleMiniPlayerSize}
            title="Boyutu Değiştir (S / M / L)"
            aria-label="Küçük ekran boyutunu değiştir"
            className="flex h-7 items-center gap-1 rounded-lg bg-black/55 px-1.5 text-[10px] font-bold text-white uppercase backdrop-blur-md hover:bg-white/20"
          >
            <Scaling className="h-3 w-3" />
            <span>{miniPlayerSize}</span>
          </button>

          <button
            type="button"
            onClick={onSystemPip}
            title="Sistem PiP Penceresi"
            aria-label="Sistem PiP"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 text-white backdrop-blur-md hover:bg-white/20"
          >
            <PictureInPicture2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onExpandFull}
            title="Tam Sahneye Büyüt"
            aria-label="Tam Sahneye Büyüt"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-black hover:bg-white"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onCloseMini}
            title="Kapat"
            aria-label="Küçük ekranı kapat"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 text-white hover:bg-[#E50914]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Center Quick Transport */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onSeekRelative(-10)}
          aria-label="10 saniye geri"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80 active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={paused ? 'Oynat' : 'Duraklat'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg transition hover:scale-105 active:scale-95"
        >
          {paused ? (
            <Play className="h-5 w-5 fill-black" />
          ) : (
            <Pause className="h-5 w-5 fill-black" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSeekRelative(10)}
          aria-label="10 saniye ileri"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80 active:scale-95"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>

      {/* Clickable Bottom Progress Strip */}
      <div
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          onSeekPercent(ratio);
        }}
        className="h-2.5 w-full cursor-pointer bg-white/15 pt-1"
      >
        <div
          className="h-full bg-gradient-to-r from-[#E50914] to-[#FF2633] transition-[width] duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
};
