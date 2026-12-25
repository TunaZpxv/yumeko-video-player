import React, { useRef } from 'react';
import {
  FolderOpen,
  Link2,
  Minimize2,
  Play,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { usePlayerStore } from '../../stores/playerStore';
import { formatTimestamp } from '../../utils/time';

interface CinemaHubProps {
  isDragOver: boolean;
  onOpenFilesWeb: (files: FileList) => void;
  onOpenUrlModal: () => void;
  onPlayDemo: (startInMini?: boolean) => void;
  onResumeHistoryItem: (path: string) => void;
  onRemoveHistoryItem: (fingerprint: string) => void;
}

export const CinemaHub: React.FC<CinemaHubProps> = ({
  isDragOver,
  onOpenFilesWeb,
  onOpenUrlModal,
  onPlayDemo,
  onResumeHistoryItem,
  onRemoveHistoryItem,
}) => {
  const watchHistory = usePlayerStore((s) => s.watchHistory);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const recentItems = watchHistory.filter((h) => !h.completed).slice(0, 4);

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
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

      {/* Top Subtle Glow Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[380px] bg-[radial-gradient(ellipse_at_top,rgba(229,9,20,0.16),transparent_72%)] blur-2xl"
      />

      {/* HERO BANNER */}
      <section className="relative mx-auto max-w-5xl px-4 pt-6 sm:px-8 sm:pt-12">
        <div
          className={`relative overflow-hidden rounded-3xl border border-white/12 bg-[#0B0B10] shadow-[0_32px_90px_rgba(0,0,0,0.85)] transition-all duration-300 ${
            isDragOver ? 'scale-[1.01] ring-2 ring-[#E50914]' : ''
          }`}
        >
          <img
            src="./demo/sf-poster.jpg"
            alt="Yumeko Web Video Player"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#050507] via-[#050507]/85 to-[#050507]/35"
          />

          <div className="relative z-10 flex flex-col justify-between gap-6 p-5 sm:p-10">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#E50914] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                  Web &amp; Mobil Oynatıcı
                </span>
                <span className="font-mono-badge rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/90">
                  1080p60 • Çift Altyazı • Dublaj
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-4xl">
                Yumeko Video Player <span className="text-[#FF2633]">V2.0</span>
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#D4D4D8] sm:text-sm">
                Parmak hareketleriyle parlaklık, ses ve sarma kontrolü; harici dublaj, çift altyazı,
                kalite seçimi ve basit config yapısıyla mobil ve web için optimize edildi.
              </p>

              {/* Mobile-First Touch Action Buttons */}
              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                <button
                  type="button"
                  onClick={() => onPlayDemo(false)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-black shadow-xl transition hover:bg-white/90 active:scale-95"
                >
                  <Play className="h-4 w-4 fill-black" />
                  <span>Demo Oynat</span>
                </button>

                <button
                  type="button"
                  onClick={triggerFilePicker}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white/12 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/18 active:scale-95"
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>Video / Altyazı Seç</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
                  <button
                    type="button"
                    onClick={onOpenUrlModal}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white/8 px-4 py-3 text-xs font-semibold text-white/90 backdrop-blur-md transition hover:bg-white/15 active:scale-95 sm:text-sm"
                  >
                    <Link2 className="h-4 w-4" />
                    <span>URL Aç</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlayDemo(true)}
                    className="yumeko-pill flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white transition hover:bg-white/18 active:scale-95 sm:text-sm"
                  >
                    <Minimize2 className="h-4 w-4 text-[#FF2633]" />
                    <span>Mini Mod</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TOUCH GESTURE & DROP CARD */}
      <section className="mx-auto mt-5 grid max-w-5xl grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-8">
        <div
          onClick={triggerFilePicker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') triggerFilePicker();
          }}
          className={`yumeko-glass flex cursor-pointer items-center gap-3.5 rounded-2xl p-5 transition hover:border-white/25 ${
            isDragOver ? 'border-[#E50914] bg-[#E50914]/10' : ''
          }`}
        >
          <img
            src="./logo.png"
            alt="Yumeko Logo"
            className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-white/20"
          />
          <div>
            <h3 className="text-sm font-semibold text-white">Sürükle &amp; Bırak veya Seç</h3>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              MP4, WebM, MOV, MKV video ve SRT / ASS / VTT altyazılar
            </p>
          </div>
        </div>

        <div className="yumeko-glass flex items-center gap-3.5 rounded-2xl p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/8 text-[#FF2633]">
            <Smartphone className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Parmak Kontrolleri Aktif</h3>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              Sol dikey: Parlaklık • Sağ dikey: Ses • Yatay: Sarma • Çift tık: ±10s • Basılı tut: 2x
            </p>
          </div>
        </div>
      </section>

      {/* CONTINUE WATCHING */}
      {recentItems.length > 0 && (
        <section className="mx-auto mt-6 max-w-5xl px-4 sm:px-8">
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-white/65 uppercase">
            İzlemeye Devam Et
          </h3>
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
                          className="h-full w-full object-cover opacity-85"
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
                    className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-white/70 hover:text-white"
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
