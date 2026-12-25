import React, { useRef, useState } from 'react';
import {
  Check,
  Minus,
  Moon,
  Plus,
  Upload,
  Volume2,
  Captions,
  X,
} from 'lucide-react';
import { usePlayerStore } from '../../stores/playerStore';

interface AudioSubtitlePopoverProps {
  onSelectAudio: (aid: number) => void;
  onSelectSubtitle: (sid: number | null) => void;
  onSelectSecondarySubtitle: (sid: number | null) => void;
  onSubDelayDelta: (deltaSec: number) => void;
  onResetSubDelay: () => void;
  onUploadExternalAudio: (file?: File) => void;
  onUploadExternalSubtitle: (file?: File) => void;
  onToggleNightMode: () => void;
}

export const AudioSubtitlePopover: React.FC<AudioSubtitlePopoverProps> = ({
  onSelectAudio,
  onSelectSubtitle,
  onSelectSecondarySubtitle,
  onSubDelayDelta,
  onResetSubDelay,
  onUploadExternalAudio,
  onUploadExternalSubtitle,
  onToggleNightMode,
}) => {
  const activePopover = usePlayerStore((s) => s.activePopover);
  const setActivePopover = usePlayerStore((s) => s.setActivePopover);
  const tracks = usePlayerStore((s) => s.tracks);
  const aid = usePlayerStore((s) => s.aid);
  const sid = usePlayerStore((s) => s.sid);
  const secondarySid = usePlayerStore((s) => s.secondarySid);
  const subDelaySec = usePlayerStore((s) => s.subDelaySec);
  const nightMode = usePlayerStore((s) => s.nightMode);

  const [mobileTab, setMobileTab] = useState<'audio' | 'sub'>('sub');
  const [dualMode, setDualMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  if (activePopover !== 'audio-sub') return null;

  const audioTracks = tracks.filter((t) => t.trackType === 'audio');
  const subTracks = tracks.filter((t) => t.trackType === 'sub');
  const delayMs = Math.round(subDelaySec * 1000);

  return (
    <>
      {/* Backdrop click catcher */}
      <div
        className="fixed inset-0 z-40 bg-black/55"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setActivePopover('none')}
      />

      {/* Hidden file inputs for Web/Android external subtitle & audio dub upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt,.ass,.ssa"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadExternalSubtitle(f);
          e.target.value = '';
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadExternalAudio(f);
          e.target.value = '';
        }}
      />

      {/* Desktop: Bottom-right 2-Column Glass Popover | Mobile: Responsive Bottom Sheet */}
      <div
        role="dialog"
        aria-label="Ses ve Altyazılar"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[82dvh] w-full max-w-lg rounded-t-3xl bg-[#1F1F1F] p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl ring-1 ring-white/10 animate-sheet-up md:inset-x-auto md:right-6 md:bottom-24 md:w-[576px] md:max-w-[calc(100vw-2rem)] md:rounded-2xl md:p-5 md:origin-bottom-right md:animate-pop-in"
      >
        {/* Mobile Handle & Tabs */}
        <div className="mb-3 flex items-center justify-between md:hidden">
          <div className="flex rounded-lg bg-white/8 p-0.5">
            <button
              type="button"
              onClick={() => setMobileTab('audio')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                mobileTab === 'audio' ? 'bg-white/18 text-white' : 'text-white/60'
              }`}
            >
              Ses / Dublaj
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('sub')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                mobileTab === 'sub' ? 'bg-white/18 text-white' : 'text-white/60'
              }`}
            >
              Altyazılar
            </button>
          </div>
          <button
            type="button"
            onClick={() => setActivePopover('none')}
            aria-label="Kapat"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-Column Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* LEFT COLUMN: AUDIO / DUB */}
          <div className={`${mobileTab === 'audio' ? 'flex' : 'hidden'} flex-col md:flex`}>
            <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold tracking-wider text-white/60 uppercase">
              <Volume2 className="h-3.5 w-3.5 text-white/75" />
              <span>Ses / Dublaj</span>
            </div>

            <div className="yumeko-scroll max-h-52 space-y-1 overflow-y-auto pr-1">
              {audioTracks.length === 0 ? (
                <div className="rounded-lg px-3 py-2 text-xs text-white/50">
                  Ses kanalı algılanamadı
                </div>
              ) : (
                audioTracks.map((t) => {
                  const selected = aid === t.id || (aid === null && t.isSelected);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectAudio(t.id)}
                      className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left transition ${
                        selected
                          ? 'bg-white/14 text-white ring-1 ring-white/20'
                          : 'text-[#A1A1AA] hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                          {selected && <Check className="h-4 w-4 text-[#FF2633]" />}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{t.langLabel}</div>
                          {t.title && t.title !== t.langLabel && (
                            <div className="truncate text-[11px] text-white/50">{t.title}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {t.codecBadge && (
                          <span className="font-mono-badge rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-white/80">
                            {t.codecBadge}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* External Dub + Night Mode Cards */}
            <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  if (audioInputRef.current && !('__TAURI_INTERNALS__' in window)) {
                    audioInputRef.current.click();
                  } else {
                    onUploadExternalAudio(undefined);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/16"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Harici Dublaj / Ses Ekle (.mp3 / .m4a)</span>
              </button>

              <button
                type="button"
                onClick={onToggleNightMode}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
                  nightMode
                    ? 'bg-indigo-500/20 text-white ring-1 ring-indigo-400/40'
                    : 'bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Moon className={`h-4 w-4 ${nightMode ? 'text-indigo-300' : 'text-white/60'}`} />
                  <div>
                    <div className="text-xs font-semibold">Gece Modu</div>
                    <div className="text-[11px] text-white/50">Diyalog netleştirme & denge</div>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    nightMode ? 'bg-indigo-400 text-black' : 'bg-white/12 text-white/60'
                  }`}
                >
                  {nightMode ? 'AÇIK' : 'KAPALI'}
                </span>
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: SUBTITLES */}
          <div
            className={`${
              mobileTab === 'sub' ? 'flex' : 'hidden'
            } flex-col md:flex md:border-l md:border-white/10 md:pl-5`}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/60 uppercase">
                <Captions className="h-3.5 w-3.5 text-white/75" />
                <span>{dualMode ? 'İkincil Altyazı (Üst)' : 'Altyazılar'}</span>
              </div>
              <button
                type="button"
                onClick={() => setDualMode((d) => !d)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                  dualMode
                    ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
                    : 'bg-white/8 text-white/65 hover:text-white'
                }`}
              >
                {dualMode ? 'Ana Altyazıya Dön' : 'Çift Altyazı'}
              </button>
            </div>

            <div className="yumeko-scroll max-h-52 space-y-1 overflow-y-auto pr-1">
              {/* Off Option */}
              <button
                type="button"
                onClick={() => (dualMode ? onSelectSecondarySubtitle(null) : onSelectSubtitle(null))}
                className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left transition ${
                  (dualMode ? secondarySid === null : sid === null)
                    ? 'bg-white/14 text-white ring-1 ring-white/20'
                    : 'text-[#A1A1AA] hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  {(dualMode ? secondarySid === null : sid === null) && (
                    <Check className="h-4 w-4 text-[#FF2633]" />
                  )}
                </span>
                <span className="text-sm font-medium">Kapalı</span>
              </button>

              {subTracks.map((t) => {
                const selected = dualMode ? secondarySid === t.id : sid === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      dualMode ? onSelectSecondarySubtitle(t.id) : onSelectSubtitle(t.id)
                    }
                    className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left transition ${
                      selected
                        ? 'bg-white/14 text-white ring-1 ring-white/20'
                        : 'text-[#A1A1AA] hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                        {selected && <Check className="h-4 w-4 text-[#FF2633]" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{t.langLabel}</div>
                        {t.title && t.title !== t.langLabel && (
                          <div className="truncate text-[11px] text-white/50">{t.title}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {t.isForced && (
                        <span className="font-mono-badge rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                          FORCED
                        </span>
                      )}
                      {t.codecBadge && (
                        <span className="font-mono-badge rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/80">
                          {t.codecBadge}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Sync + External Subtitle Footer */}
            <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                <span className="text-xs font-medium text-white/75">Altyazı Senkronu</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSubDelayDelta(-0.05)}
                    aria-label="Altyazıyı 50ms geri al"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetSubDelay}
                    title="Senkronu sıfırla"
                    className="tabular-nums min-w-[58px] rounded-lg px-2 py-1 text-center text-xs font-semibold text-white hover:bg-white/10"
                  >
                    {delayMs > 0 ? `+${delayMs}` : delayMs} ms
                  </button>
                  <button
                    type="button"
                    onClick={() => onSubDelayDelta(0.05)}
                    aria-label="Altyazıyı 50ms ileri al"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (fileInputRef.current && !('__TAURI_INTERNALS__' in window)) {
                    fileInputRef.current.click();
                  } else {
                    onUploadExternalSubtitle(undefined);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/16"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Harici Altyazı Yükle (.srt / .ass / .vtt)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
