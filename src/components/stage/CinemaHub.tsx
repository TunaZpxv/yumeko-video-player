import React, { useRef } from 'react';
import {
  Cpu,
  Film,
  FolderOpen,
  Keyboard,
  Link2,
  Minimize2,
  Moon,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePlayerStore } from '../../stores/playerStore';
import { formatTimestamp } from '../../utils/time';

interface CinemaHubProps {
  isDragOver: boolean;
  onOpenFileDialog: () => void;
  onOpenFilesWeb: (files: FileList) => void;
  onOpenUrlModal: () => void;
  onPlayDemo: (startInMini?: boolean) => void;
  onResumeHistoryItem: (path: string) => void;
  onRemoveHistoryItem: (fingerprint: string) => void;
}

export const CinemaHub: React.FC<CinemaHubProps> = ({
  isDragOver,
  onOpenFileDialog,
  onOpenFilesWeb,
  onOpenUrlModal,
  onPlayDemo,
  onResumeHistoryItem,
  onRemoveHistoryItem,
}) => {
  const watchHistory = usePlayerStore((s) => s.watchHistory);
  const runtimeKind = usePlayerStore((s) => s.runtimeKind);
  const ambient = usePlayerStore((s) => s.ambient);
  const setAmbient = usePlayerStore((s) => s.setAmbient);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const recentItems = watchHistory.filter((h) => !h.completed).slice(0, 4);

  const triggerFilePicker = () => {
    if (runtimeKind === 'tauri-mpv') {
      onOpenFileDialog();
    } else {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="yumeko-scroll relative h-full w-full overflow-y-auto overflow-x-hidden bg-[#050507] pb-20">
      {/* Hidden Web File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,.mkv,.mp4,.avi,.mov,.webm,.srt,.vtt,.ass,.ssa"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onOpenFilesWeb(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Top Ambient Glow Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(229,9,20,0.16),rgba(59,130,246,0.06)_50%,transparent_78%)] blur-2xl"
      />

      {/* HERO SHOWCASE BANNER */}
      <section className="relative mx-auto max-w-6xl px-4 pt-16 sm:px-8 sm:pt-20">
        <div
          className={`relative overflow-hidden rounded-3xl border border-white/12 bg-[#0B0B10] shadow-[0_32px_90px_rgba(0,0,0,0.85)] transition-all duration-300 ${
            isDragOver ? 'scale-[1.01] ring-2 ring-[#E50914]' : ''
          }`}
        >
          {/* Poster Image + Cinematic Scrim */}
          <img
            src="/demo/sf-poster.jpg"
            alt="Sahne ve Işık 1080p60 Vitrin"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55 transition-transform duration-700 hover:scale-[1.02]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#050507] via-[#050507]/85 to-[#050507]/30"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#050507] via-transparent to-[#050507]/40"
          />

          <div className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:p-10 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              {/* Spec Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#E50914] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase shadow-[0_0_20px_rgba(229,9,20,0.5)]">
                  Vitrin Gösterimi
                </span>
                <span className="font-mono-badge rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-md">
                  1920×1080 • 60 FPS
                </span>
                <span className="font-mono-badge rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80 backdrop-blur-md">
                  H.264 HIGH • AAC
                </span>
                <span className="font-mono-badge rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80 backdrop-blur-md">
                  05:34
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-4xl">
                Sahne &amp; Işık <span className="text-[#FF2633]">1080p60</span>
              </h2>
              <p className="mt-2.5 max-w-xl text-xs leading-relaxed text-[#D4D4D8] sm:text-sm">
                Gerçek zamanlı 64×36 Ambiyans Işığı, 0ms kare önizlemeli zaman çubuğu,
                çift altyazı motoru ve sürüklenebilir Küçük Ekran (Mini Oynatıcı) ile
                masaüstü ve web’de sıfır takılma deneyimi.
              </p>

              {/* Hero Action Buttons */}
              <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onPlayDemo(false)}
                  className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-bold text-black shadow-xl transition hover:bg-white/90 active:scale-95 sm:text-sm"
                >
                  <Play className="h-4 w-4 fill-black" />
                  <span>Hemen Oynat</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlayDemo(true)}
                  className="yumeko-pill flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white transition hover:bg-white/18 active:scale-95 sm:text-sm"
                >
                  <Minimize2 className="h-4 w-4 text-[#FF2633]" />
                  <span>Küçük Ekranda Aç</span>
                </button>

                <button
                  type="button"
                  onClick={triggerFilePicker}
                  className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-xs font-semibold text-white/95 backdrop-blur-md transition hover:bg-white/18 active:scale-95 sm:text-sm"
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>Yerel Video Seç</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenUrlModal}
                  className="flex items-center gap-2 rounded-xl bg-white/8 px-3.5 py-3 text-xs font-medium text-white/85 backdrop-blur-md transition hover:bg-white/15 active:scale-95 sm:text-sm"
                >
                  <Link2 className="h-4 w-4" />
                  <span>URL</span>
                </button>
              </div>
            </div>

            {/* Secondary Stage Preview Thumbnail */}
            <button
              type="button"
              onClick={() => onPlayDemo(false)}
              className="group relative hidden w-60 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black/60 shadow-2xl transition hover:scale-[1.03] hover:border-white/30 lg:block"
            >
              <img
                src="/demo/sf-stage.jpg"
                alt="Sahne önizlemesi"
                className="h-34 w-full object-cover opacity-90 transition group-hover:opacity-100"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition group-hover:opacity-100">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg">
                  <Play className="h-5 w-5 fill-black" />
                </span>
              </div>
              <div className="flex items-center justify-between bg-black/75 px-3 py-1.5 text-[11px] text-white/80 backdrop-blur-md">
                <span>sf.mp4</span>
                <span className="font-mono-badge text-emerald-400">HAZIR</span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* BENTO STUDIO GRID */}
      <section className="mx-auto mt-6 grid max-w-6xl grid-cols-1 gap-4 px-4 sm:px-8 lg:grid-cols-12">
        {/* Drop Zone & Quick File Loader (7 cols) */}
        <div
          onClick={triggerFilePicker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') triggerFilePicker();
          }}
          className={`yumeko-glass group flex cursor-pointer flex-col justify-between rounded-2xl p-5 transition hover:border-white/25 lg:col-span-7 ${
            isDragOver ? 'border-[#E50914] bg-[#E50914]/10' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E50914]/30 to-indigo-500/20 ring-1 ring-white/15">
                <Film className="h-6 w-6 text-[#FF2633]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white sm:text-base">
                  Sürükle &amp; Bırak Medya Stüdyosu
                </h3>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Video veya altyazıyı pencerenin herhangi bir yerine bırakın.
                </p>
              </div>
            </div>
            <span className="hidden rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80 transition group-hover:bg-white/20 sm:inline">
              Dosya Seç →
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {['MP4', 'MKV', 'MOV', 'WebM', 'AVI', 'SRT', 'ASS', 'VTT'].map((ext) => (
              <span
                key={ext}
                className="font-mono-badge rounded-md bg-white/6 px-2 py-0.5 text-[10px] font-semibold text-white/70"
              >
                .{ext.toLowerCase()}
              </span>
            ))}
          </div>
        </div>

        {/* Engine & DSP Status Card (5 cols) */}
        <div className="yumeko-glass flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/65 uppercase">
              <Cpu className="h-4 w-4 text-emerald-400" />
              <span>Aktif Motor Mimarisi</span>
            </div>
            <span className="font-mono-badge rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              {runtimeKind === 'tauri-mpv' ? 'TAURI + LIBMPV' : 'WEB + WEB AUDIO'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setAmbient({ ...ambient, enabled: !ambient.enabled })}
              className={`flex flex-col items-start gap-1 rounded-xl p-2.5 text-left transition ${
                ambient.enabled
                  ? 'bg-amber-500/15 ring-1 ring-amber-400/35'
                  : 'bg-white/6 hover:bg-white/10'
              }`}
            >
              <Sparkles
                className={`h-4 w-4 ${ambient.enabled ? 'text-amber-300' : 'text-white/50'}`}
              />
              <span className="text-[11px] font-semibold text-white">Ambiyans</span>
              <span className="text-[10px] text-white/55">
                {ambient.enabled ? '64×36 Açık' : 'Kapalı'}
              </span>
            </button>

            <div className="flex flex-col items-start gap-1 rounded-xl bg-white/6 p-2.5">
              <Moon className="h-4 w-4 text-indigo-300" />
              <span className="text-[11px] font-semibold text-white">Gece DSP</span>
              <span className="text-[10px] text-white/55">1.8kHz Net</span>
            </div>

            <button
              type="button"
              onClick={() => setActivePopover('shortcuts')}
              className="flex flex-col items-start gap-1 rounded-xl bg-white/6 p-2.5 text-left transition hover:bg-white/12"
            >
              <Keyboard className="h-4 w-4 text-[#FF2633]" />
              <span className="text-[11px] font-semibold text-white">Kısayollar</span>
              <span className="text-[10px] text-white/55">? Tuşu</span>
            </button>
          </div>
        </div>
      </section>

      {/* CONTINUE WATCHING STRIP */}
      {recentItems.length > 0 && (
        <section className="mx-auto mt-7 max-w-6xl px-4 sm:px-8">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wider text-white/65 uppercase">
              İzlemeye Devam Et
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentItems.map((item) => {
              const pct =
                item.durationSec > 0
                  ? Math.min(100, (item.positionSec / item.durationSec) * 100)
                  : 0;
              return (
                <div
                  key={item.fingerprint}
                  className="yumeko-glass group relative overflow-hidden rounded-2xl p-3 transition hover:ring-1 hover:ring-white/25"
                >
                  <button
                    type="button"
                    onClick={() => onResumeHistoryItem(item.filePath)}
                    className="w-full text-left"
                  >
                    <div className="relative mb-2 flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-black/75">
                      {item.posterDataUrl ? (
                        <img
                          src={item.posterDataUrl}
                          alt={item.fileName}
                          className="h-full w-full object-cover opacity-85 transition group-hover:scale-105"
                        />
                      ) : (
                        <Play className="h-6 w-6 text-white/40" />
                      )}
                      <div className="absolute right-1.5 bottom-1.5 rounded bg-black/80 px-1.5 py-0.5 tabular-nums text-[10px] font-semibold text-white">
                        {formatTimestamp(item.positionSec)}
                      </div>
                    </div>
                    <div className="truncate text-xs font-semibold text-white">
                      {item.fileName}
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                      <div className="h-full bg-[#E50914]" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Geçmişten kaldır"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveHistoryItem(item.fingerprint);
                    }}
                    className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-white/70 opacity-0 transition group-hover:opacity-100 hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
