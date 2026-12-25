import React, { useEffect, useState } from 'react';
import {
  Camera,
  Captions,
  FastForward,
  Lock,
  Maximize,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayerStore } from '../../stores/playerStore';
import { formatTimestamp } from '../../utils/time';

interface PlayerOverlaysProps {
  onSeek: (sec: number) => void;
  onPlayNextEpisode: (path: string) => void;
}

export const PlayerOverlays: React.FC<PlayerOverlaysProps> = ({
  onSeek,
  onPlayNextEpisode,
}) => {
  const displayTimeSec = usePlayerStore((s) => s.displayTimeSec);
  const durationSec = usePlayerStore((s) => s.durationSec);
  const chapters = usePlayerStore((s) => s.chapters);
  const playlist = usePlayerStore((s) => s.playlist);
  const isHold2x = usePlayerStore((s) => s.isHold2x);
  const resumePromptSec = usePlayerStore((s) => s.resumePromptSec);
  const dismissResumePrompt = usePlayerStore((s) => s.dismissResumePrompt);
  const toastMessage = usePlayerStore((s) => s.toastMessage);
  const setToast = usePlayerStore((s) => s.setToast);
  const statusPulse = usePlayerStore((s) => s.statusPulse);
  const dismissedNextEpisode = usePlayerStore((s) => s.dismissedNextEpisode);
  const setDismissedNextEpisode = usePlayerStore((s) => s.setDismissedNextEpisode);

  const [countdown, setCountdown] = useState(10);

  // Auto-dismiss resume prompt after 5s
  useEffect(() => {
    if (resumePromptSec === null) return;
    const t = window.setTimeout(() => dismissResumePrompt(), 5000);
    return () => window.clearTimeout(t);
  }, [resumePromptSec, dismissResumePrompt]);

  // Auto-dismiss toast after 3s
  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMessage, setToast]);

  // Detect active Intro chapter
  const activeIntro = chapters.find(
    (c) =>
      c.kind === 'intro' &&
      displayTimeSec >= c.startSec &&
      displayTimeSec < c.endSec - 0.5,
  );

  // Detect Next Episode trigger (last 15s or inside credits chapter)
  const currentIdx = playlist.findIndex((p) => p.isCurrent);
  const nextEpisode = currentIdx >= 0 && currentIdx + 1 < playlist.length ? playlist[currentIdx + 1] : null;
  const inCredits = chapters.some(
    (c) => c.kind === 'credits' && displayTimeSec >= c.startSec,
  );
  const nearEnd = durationSec > 20 && durationSec - displayTimeSec <= 15;
  const showNextEpisode = Boolean(nextEpisode && !dismissedNextEpisode && (inCredits || nearEnd));

  useEffect(() => {
    if (!showNextEpisode || !nextEpisode) {
      setCountdown(10);
      return;
    }
    const iv = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          window.clearInterval(iv);
          onPlayNextEpisode(nextEpisode.path);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [showNextEpisode, nextEpisode, onPlayNextEpisode]);

  const renderPulseIcon = () => {
    if (!statusPulse) return null;
    const cls = 'h-7 w-7 text-white';
    switch (statusPulse.icon) {
      case 'play':
        return <Play className={`${cls} fill-white`} />;
      case 'pause':
        return <Pause className={`${cls} fill-white`} />;
      case 'seek-back':
        return <RotateCcw className={cls} />;
      case 'seek-fwd':
        return <RotateCw className={cls} />;
      case 'volume':
        return <Volume2 className={cls} />;
      case 'mute':
        return <VolumeX className="h-7 w-7 text-[#FF2633]" />;
      case 'night':
        return <Moon className="h-7 w-7 text-indigo-300" />;
      case 'sub':
        return <Captions className={cls} />;
      case 'speed':
        return <FastForward className={cls} />;
      case 'camera':
        return <Camera className={cls} />;
      case 'mini':
        return <Minimize2 className={cls} />;
      case 'fullscreen':
        return <Maximize className={cls} />;
      case 'lock':
        return <Lock className="h-7 w-7 text-[#FF2633]" />;
      case 'brightness':
        return <Sun className="h-7 w-7 text-amber-300" />;
    }
  };

  return (
    <>
      {/* 2.0x Hold-Space / Long-Press Top Pill */}
      {isHold2x && (
        <div className="yumeko-pill pointer-events-none absolute top-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold tracking-wide text-white animate-pop-in">
          <FastForward className="h-3.5 w-3.5 text-[#FF2633]" />
          <span>2.0x Hızlandırılıyor</span>
        </div>
      )}

      {/* Center Status Pulse */}
      {statusPulse && (
        <div
          key={statusPulse.id}
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          <div className="yumeko-pill flex flex-col items-center gap-1.5 rounded-2xl px-5 py-4 animate-pulse-fade">
            {renderPulseIcon()}
            <span className="tabular-nums text-xs font-semibold text-white/95">
              {statusPulse.label}
            </span>
          </div>
        </div>
      )}

      {/* Smart Resume Toast */}
      {resumePromptSec !== null && (
        <div className="yumeko-pill absolute bottom-24 left-4 z-40 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs text-white animate-pop-in sm:left-6">
          <span className="tabular-nums text-white/90">
            <strong>{formatTimestamp(resumePromptSec)}</strong> konumundan devam ediliyor
          </span>
          <button
            type="button"
            onClick={() => {
              onSeek(0);
              dismissResumePrompt();
            }}
            className="rounded-lg bg-white/15 px-2.5 py-1 font-semibold text-white transition hover:bg-white/25"
          >
            Baştan Başlat
          </button>
        </div>
      )}

      {/* Generic Toast */}
      {toastMessage && (
        <div className="yumeko-pill pointer-events-none absolute top-16 right-6 z-40 rounded-xl px-3.5 py-2 text-xs font-medium text-white animate-pop-in">
          {toastMessage}
        </div>
      )}

      {/* Skip Intro Button */}
      {activeIntro && !showNextEpisode && (
        <button
          type="button"
          onClick={() => onSeek(activeIntro.endSec)}
          className="yumeko-pill absolute right-4 bottom-24 z-30 flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-95 animate-pop-in sm:right-6"
        >
          <span>İntroyu Atla</span>
          <SkipForward className="h-4 w-4 text-[#FF2633]" />
        </button>
      )}

      {/* Next Episode Card */}
      {showNextEpisode && nextEpisode && (
        <div className="yumeko-glass absolute right-4 bottom-24 z-30 w-72 rounded-2xl p-4 animate-pop-in sm:right-6">
          <div className="text-[11px] font-semibold tracking-wider text-white/55 uppercase">
            Sonraki Bölüm • {countdown} sn
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-white">
            {nextEpisode.episodeLabel ? `${nextEpisode.episodeLabel} — ` : ''}
            {nextEpisode.fileName}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPlayNextEpisode(nextEpisode.path)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-black transition hover:bg-white/90"
            >
              <Play className="h-3.5 w-3.5 fill-black" />
              <span>Şimdi Oynat</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedNextEpisode(true)}
              className="rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-white/80 hover:bg-white/20"
            >
              İptal
            </button>
          </div>
        </div>
      )}
    </>
  );
};
