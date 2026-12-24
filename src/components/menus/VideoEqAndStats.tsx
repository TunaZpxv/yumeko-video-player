import React, { useEffect, useState } from 'react';
import { Activity, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { AspectMode } from '../../engines/types';
import { usePlayerStore } from '../../stores/playerStore';
import { formatTimestamp } from '../../utils/time';

const ASPECT_OPTIONS: { id: AspectMode; label: string }[] = [
  { id: 'contain', label: 'Sığdır' },
  { id: 'cover', label: 'Doldur' },
  { id: '16:9', label: '16:9' },
  { id: '21:9', label: '21:9 Sinema' },
];

export const VideoEqPopover: React.FC = () => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const videoFilter = usePlayerStore((s) => s.videoFilter);
  const setVideoFilter = usePlayerStore((s) => s.setVideoFilter);
  const resetVideoFilter = usePlayerStore((s) => s.resetVideoFilter);
  const showStatsForNerds = usePlayerStore((s) => s.showStatsForNerds);
  const toggleStatsForNerds = usePlayerStore((s) => s.toggleStatsForNerds);

  if (activePopover !== 'video-eq') return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/30 md:bg-transparent"
        onClick={() => setActivePopover('none')}
      />
      <div
        role="dialog"
        aria-label="Görüntü Ayarları ve İstatistikler"
        className="yumeko-glass fixed inset-x-0 bottom-0 z-40 rounded-t-2xl p-4 pb-[max(16px,env(safe-area-inset-bottom))] animate-sheet-up md:absolute md:inset-x-auto md:right-24 md:bottom-24 md:w-80 md:rounded-2xl md:p-4 md:animate-pop-in"
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/75 uppercase">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF2633]" />
            <span>Görüntü EQ &amp; Oran</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={resetVideoFilter}
              title="Varsayılana Sıfırla"
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActivePopover('none')}
              aria-label="Kapat"
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="space-y-3">
          {[
            { key: 'brightness' as const, label: 'Parlaklık', min: 50, max: 150 },
            { key: 'contrast' as const, label: 'Kontrast', min: 50, max: 150 },
            { key: 'saturation' as const, label: 'Doygunluk', min: 0, max: 200 },
          ].map((item) => (
            <div key={item.key}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-white/75">{item.label}</span>
                <span className="tabular-nums font-semibold text-white">
                  %{videoFilter[item.key]}
                </span>
              </div>
              <input
                type="range"
                min={item.min}
                max={item.max}
                value={videoFilter[item.key]}
                onChange={(e) => setVideoFilter({ [item.key]: Number(e.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-[#E50914]"
              />
            </div>
          ))}
        </div>

        {/* Aspect Ratio */}
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-medium text-white/60">En-Boy Oranı</div>
          <div className="grid grid-cols-4 gap-1">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVideoFilter({ aspectMode: opt.id })}
                className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                  videoFilter.aspectMode === opt.id
                    ? 'bg-white text-black'
                    : 'bg-white/8 text-white/75 hover:bg-white/16'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stats for Nerds Toggle */}
        <button
          type="button"
          onClick={toggleStatsForNerds}
          className={`mt-4 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
            showStatsForNerds
              ? 'bg-emerald-500/20 text-white ring-1 ring-emerald-400/40'
              : 'bg-white/6 text-white/80 hover:bg-white/10'
          }`}
        >
          <div className="flex items-center gap-2">
            <Activity
              className={`h-4 w-4 ${showStatsForNerds ? 'text-emerald-300' : 'text-white/55'}`}
            />
            <span className="text-xs font-semibold">Teknik İstatistikler (Stats)</span>
          </div>
          <span className="font-mono-badge text-[10px] font-bold">
            {showStatsForNerds ? 'AÇIK' : 'KAPALI'}
          </span>
        </button>
      </div>
    </>
  );
};

export const StatsForNerdsOverlay: React.FC<{
  videoRef: React.RefObject<HTMLVideoElement | null>;
}> = ({ videoRef }) => {
  const showStats = usePlayerStore((s) => s.showStatsForNerds);
  const toggleStats = usePlayerStore((s) => s.toggleStatsForNerds);
  const videoWidth = usePlayerStore((s) => s.videoWidth);
  const videoHeight = usePlayerStore((s) => s.videoHeight);
  const displayTimeSec = usePlayerStore((s) => s.displayTimeSec);
  const bufferedSec = usePlayerStore((s) => s.bufferedSec);
  const speed = usePlayerStore((s) => s.speed);
  const ambient = usePlayerStore((s) => s.ambient);
  const nightMode = usePlayerStore((s) => s.nightMode);
  const runtimeKind = usePlayerStore((s) => s.runtimeKind);
  const hwdecCurrent = usePlayerStore((s) => s.hwdecCurrent);

  const [fps, setFps] = useState(0);

  useEffect(() => {
    if (!showStats) return;
    const v = videoRef.current as (HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    }) | null;
    if (!v) return;

    let count = 0;
    let lastTime = performance.now();
    let handle = 0;
    let active = true;

    const onFrame = () => {
      if (!active) return;
      count++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        setFps(Math.round((count * 1000) / (now - lastTime)));
        count = 0;
        lastTime = now;
      }
      if (v.requestVideoFrameCallback) {
        handle = v.requestVideoFrameCallback(onFrame);
      } else {
        handle = requestAnimationFrame(onFrame);
      }
    };

    if (v.requestVideoFrameCallback) {
      handle = v.requestVideoFrameCallback(onFrame);
    } else {
      handle = requestAnimationFrame(onFrame);
    }

    return () => {
      active = false;
      if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
    };
  }, [showStats, videoRef]);

  if (!showStats) return null;

  const bufferAhead = Math.max(0, bufferedSec - displayTimeSec).toFixed(1);

  return (
    <div className="yumeko-glass font-mono-badge absolute top-16 left-4 z-30 w-72 rounded-xl p-3 text-[11px] text-white/90 animate-pop-in sm:left-6">
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
        <span className="font-bold text-emerald-400">YUMEKO TELEMETRİ</span>
        <button
          type="button"
          onClick={toggleStats}
          className="text-white/50 hover:text-white"
          aria-label="İstatistikleri kapat"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between">
          <span className="text-white/50">Motor:</span>
          <span>{runtimeKind === 'tauri-mpv' ? `libmpv (${hwdecCurrent || 'gpu'})` : 'Web Media + DSP'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/50">Çözünürlük:</span>
          <span>{videoWidth > 0 ? `${videoWidth}×${videoHeight}` : 'Algılanıyor...'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/50">Canlı Kare Hızı:</span>
          <span className="text-emerald-300">{fps > 0 ? `${fps} FPS` : '—'} ({speed}x)</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/50">Tampon (Buffer):</span>
          <span>+{bufferAhead}s ({formatTimestamp(bufferedSec)})</span>
        </div>
        <div className="flex justify-between">
          <span className="text-white/50">Ambiyans / Gece:</span>
          <span>
            {ambient.enabled ? '64×36 EMA' : 'Kapalı'} • {nightMode ? 'DSP Açık' : 'Normal'}
          </span>
        </div>
      </div>
    </div>
  );
};
