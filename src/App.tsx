import { useCallback, useEffect, useRef, useState } from 'react';
import { TitleBar } from './components/chrome/TitleBar';
import { ControlBar } from './components/controls/ControlBar';
import { AudioSubtitlePopover } from './components/menus/AudioSubtitlePopover';
import {
  PlaylistDrawer,
  QualityPopover,
  SettingsSheet,
  ShortcutsModal,
  SpeedPopover,
  UrlModal,
} from './components/menus/SpeedAndPlaylistMenus';
import {
  StatsForNerdsOverlay,
  VideoEqPopover,
} from './components/menus/VideoEqAndStats';
import { isEmbedActive, PLAYER_CONFIG } from './config/playerConfig';
import { PlayerOverlays } from './components/overlays/PlayerOverlays';
import { CinemaHub } from './components/stage/CinemaHub';
import { MiniPlayerChrome } from './components/stage/MiniPlayerChrome';
import { WebVideoStage } from './components/stage/WebVideoStage';
import { createPlayerEngine } from './engines';
import type { PlayerEngine } from './engines/types';
import { useIdleHide } from './hooks/useIdleHide';
import { useIsMobileLayout } from './hooks/useIsMobileLayout';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { usePlayerStore } from './stores/playerStore';

interface YumekoAndroidBridge {
  setFullscreen?: (fullscreen: boolean) => void;
  toggleOrientation?: () => void;
}

function getAndroidBridge(): YumekoAndroidBridge | undefined {
  return (window as unknown as { YumekoAndroid?: YumekoAndroidBridge }).YumekoAndroid;
}

declare global {
  interface Window {
    __yumekoSetFullscreen?: (fs: boolean) => void;
    __yumekoPause?: () => void;
  }
}

export function App() {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<PlayerEngine | null>(null);
  const positionRef = useRef<number>(0);
  const lastTelemetryTsRef = useRef<number>(performance.now());
  const prevSpeedBeforeHoldRef = useRef<number>(PLAYER_CONFIG.defaultSpeed);

  const [isDragOver, setIsDragOver] = useState(false);
  const [hoveringControls, setHoveringControls] = useState(false);
  const [miniPos, setMiniPos] = useState<{ right: number; bottom: number }>({
    right: 16,
    bottom: 16,
  });

  const embedMode =
    typeof window !== 'undefined'
      ? isEmbedActive(PLAYER_CONFIG, window.location.search)
      : false;

  const hasMedia = usePlayerStore((s) => s.hasMedia);
  const paused = usePlayerStore((s) => s.paused);
  const volume = usePlayerStore((s) => s.volume);
  const speed = usePlayerStore((s) => s.speed);
  const subDelaySec = usePlayerStore((s) => s.subDelaySec);
  const tracks = usePlayerStore((s) => s.tracks);
  const chapters = usePlayerStore((s) => s.chapters);
  const aid = usePlayerStore((s) => s.aid);
  const sid = usePlayerStore((s) => s.sid);
  const activePopover = usePlayerStore((s) => s.activePopover);
  const viewMode = usePlayerStore((s) => s.viewMode);
  const miniPlayerSize = usePlayerStore((s) => s.miniPlayerSize);
  const mediaTitle = usePlayerStore((s) => s.mediaTitle);
  const isScreenLocked = usePlayerStore((s) => s.isScreenLocked);
  const setScreenLocked = usePlayerStore((s) => s.setScreenLocked);
  const setVideoFilter = usePlayerStore((s) => s.setVideoFilter);

  const isFullscreen = viewMode === 'fullscreen';
  const isMini = viewMode === 'mini';
  const isMobileLayout = useIsMobileLayout();

  // Apply configured accent color to CSS custom properties
  useEffect(() => {
    document.documentElement.style.setProperty('--accent-primary', PLAYER_CONFIG.accentColor);
    document.documentElement.style.setProperty('--accent-bright', PLAYER_CONFIG.accentColor);
  }, []);

  // Sync browser fullscreen exit (e.g. Esc) back to inline Small Screen
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && usePlayerStore.getState().viewMode === 'fullscreen') {
        usePlayerStore.getState().setViewMode('inline');
        getAndroidBridge()?.setFullscreen?.(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Expose native Android back/lifecycle hooks (zero WebView reload)
  useEffect(() => {
    window.__yumekoSetFullscreen = (fs: boolean) => {
      usePlayerStore.getState().setViewMode(fs ? 'fullscreen' : 'inline');
    };
    window.__yumekoPause = () => {
      void engineRef.current?.setPaused(true);
    };
    return () => {
      delete window.__yumekoSetFullscreen;
      delete window.__yumekoPause;
    };
  }, []);

  // Initialize pure Web engine once (+ support ?vaultStream= and ?src=)
  useEffect(() => {
    let mounted = true;
    const store = usePlayerStore.getState();

    void createPlayerEngine().then(async (eng) => {
      if (!mounted) {
        eng.destroy();
        return;
      }
      engineRef.current = eng;
      store.setRuntimeKind(eng.kind);

      await eng.init({
        onTelemetry: (t) => {
          if (t.positionSec !== undefined) {
            positionRef.current = t.positionSec;
            lastTelemetryTsRef.current = performance.now();
          }
          usePlayerStore.getState().applyTelemetry(t);
        },
        onTracksChanged: (tr) => usePlayerStore.getState().setTracks(tr),
        onChaptersChanged: (ch) => usePlayerStore.getState().setChapters(ch),
        onPlaylistChanged: (pl) => usePlayerStore.getState().setPlaylist(pl),
        onQualitiesChanged: (q, sel, eff) =>
          usePlayerStore.getState().setQualities(q, sel, eff),
        onSpriteSheetChanged: (sheet) =>
          usePlayerStore.getState().setSpriteSheet(sheet ?? null),
        onMediaOpened: ({ title, path, resumeFromSec }) => {
          positionRef.current = resumeFromSec ?? 0;
          lastTelemetryTsRef.current = performance.now();
          usePlayerStore.getState().setMediaOpened(title, path, resumeFromSec);
        },
        onEndReached: () => usePlayerStore.getState().applyTelemetry({ paused: true }),
        onSubtitleCues: (p, sec) => usePlayerStore.getState().setSubtitleLines(p, sec),
        onToast: (msg) => usePlayerStore.getState().setToast(msg),
      });

      if (videoRef.current && eng.attachVideoElement) {
        eng.attachVideoElement(videoRef.current);
      }

      if (PLAYER_CONFIG.defaultVolume !== 100) {
        await eng.setVolume(PLAYER_CONFIG.defaultVolume);
      }
      if (PLAYER_CONFIG.defaultSpeed !== 1.0) {
        await eng.setSpeed(PLAYER_CONFIG.defaultSpeed);
      }

      const params = new URLSearchParams(window.location.search);
      const streamUrl = params.get('vaultStream') || params.get('src');
      const streamTitle = params.get('vaultTitle') || params.get('title') || 'Video';
      if (streamUrl) {
        await eng.openUrl(streamUrl, streamTitle);
        if (PLAYER_CONFIG.startMuted && videoRef.current) {
          videoRef.current.muted = true;
          usePlayerStore.getState().applyTelemetry({ muted: true });
        }
        if (!PLAYER_CONFIG.autoplay) {
          await eng.setPaused(true);
        }
        return;
      }

      if (PLAYER_CONFIG.rememberWatchProgress) {
        const history = await eng.getWatchHistory();
        if (mounted) {
          usePlayerStore.getState().setWatchHistory(history);
        }
      }
    });

    return () => {
      mounted = false;
      engineRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && engineRef.current?.attachVideoElement) {
      engineRef.current.attachVideoElement(videoRef.current);
    }
  }, [hasMedia, viewMode]);

  const { isIdle, wake, toggleIdle } = useIdleHide({
    enabled: hasMedia && !isMini,
    isPlaying: !paused,
    suspendHide: hoveringControls || activePopover !== 'none',
    timeoutMs: PLAYER_CONFIG.hudAutoHideMs,
    onIdleChange: (idle) => {
      void engineRef.current?.setUiIdleState(idle);
    },
  });

  const handleTogglePlay = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const nextPaused = !usePlayerStore.getState().paused;
    void eng.setPaused(nextPaused);
    usePlayerStore
      .getState()
      .triggerPulse(
        nextPaused ? 'pause' : 'play',
        nextPaused ? 'Duraklatıldı' : 'Oynatılıyor',
      );
  }, []);

  const handleSeek = useCallback((sec: number) => {
    positionRef.current = sec;
    lastTelemetryTsRef.current = performance.now();
    void engineRef.current?.seek(sec, false);
  }, []);

  const handleSeekRelative = useCallback((delta: number) => {
    void engineRef.current?.seekRelative(delta);
    usePlayerStore
      .getState()
      .triggerPulse(
        delta < 0 ? 'seek-back' : 'seek-fwd',
        `${delta > 0 ? '+' : ''}${delta} sn`,
      );
  }, []);

  const handleVolumeChange = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(PLAYER_CONFIG.maxVolumeBoost, v));
    void engineRef.current?.setVolume(clamped);
    usePlayerStore.getState().applyTelemetry({ volume: clamped, muted: false });
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !usePlayerStore.getState().muted;
    void engineRef.current?.toggleMute();
    usePlayerStore.getState().applyTelemetry({ muted: nextMuted });
    usePlayerStore
      .getState()
      .triggerPulse(nextMuted ? 'mute' : 'volume', nextMuted ? 'Sessiz' : 'Ses Açık');
  }, []);

  const handleToggleNightMode = useCallback(() => {
    const next = !usePlayerStore.getState().nightMode;
    usePlayerStore.getState().setNightMode(next);
    void engineRef.current?.setNightMode(next);
    usePlayerStore
      .getState()
      .triggerPulse('night', next ? 'Gece Modu Açık' : 'Gece Modu Kapalı');
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const curMode = usePlayerStore.getState().viewMode;
    const enterFull = curMode !== 'fullscreen';

    const android = getAndroidBridge();
    if (android?.setFullscreen) {
      android.setFullscreen(enterFull);
      usePlayerStore.getState().setViewMode(enterFull ? 'fullscreen' : 'inline');
      return;
    }

    const el = stageContainerRef.current;
    if (enterFull && el && !document.fullscreenElement) {
      await el.requestFullscreen?.().catch(() => {});
    } else if (!enterFull && document.fullscreenElement) {
      await document.exitFullscreen?.().catch(() => {});
    }

    usePlayerStore.getState().setViewMode(enterFull ? 'fullscreen' : 'inline');
    usePlayerStore
      .getState()
      .triggerPulse('fullscreen', enterFull ? 'Büyük Mod' : 'Küçük Mod');
  }, []);

  const handleMinimizeToDock = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen?.().catch(() => {});
    }
    usePlayerStore.getState().setViewMode('mini');
    usePlayerStore.getState().triggerPulse('mini', 'Mini Oynatıcı');
  }, []);

  const handleExpandToInline = useCallback(async () => {
    getAndroidBridge()?.setFullscreen?.(false);
    usePlayerStore.getState().setViewMode('inline');
  }, []);

  const handleTogglePip = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        usePlayerStore.getState().setPip(false);
      } else if (v.requestPictureInPicture && !v.disablePictureInPicture) {
        await v.requestPictureInPicture();
        usePlayerStore.getState().setPip(true);
      }
    } catch {
      // Ignore unsupported PiP
    }
  }, []);

  useKeyboardShortcuts({
    enabled: hasMedia && !isScreenLocked,
    onTogglePlay: handleTogglePlay,
    onHold2xStart: () => {
      prevSpeedBeforeHoldRef.current = usePlayerStore.getState().speed;
      usePlayerStore.getState().setHold2x(true);
      void engineRef.current?.setSpeed(PLAYER_CONFIG.longPressSpeed);
    },
    onHold2xEnd: () => {
      usePlayerStore.getState().setHold2x(false);
      void engineRef.current?.setSpeed(prevSpeedBeforeHoldRef.current || 1.0);
    },
    onToggleFullscreen: () => void handleToggleFullscreen(),
    onToggleMute: handleToggleMute,
    onSeekDelta: handleSeekRelative,
    onVolumeDelta: (d) => handleVolumeChange(volume + d),
    onToggleSubtitles: () => {
      const subList = tracks.filter((t) => t.trackType === 'sub');
      if (sid !== null) {
        void engineRef.current?.setSubtitleTrack(null);
        usePlayerStore.getState().applyTelemetry({ sid: null });
        usePlayerStore.getState().triggerPulse('sub', 'Altyazı Kapalı');
      } else if (subList.length > 0) {
        void engineRef.current?.setSubtitleTrack(subList[0].id);
        usePlayerStore.getState().applyTelemetry({ sid: subList[0].id });
        usePlayerStore.getState().triggerPulse('sub', subList[0].langLabel);
      }
    },
    onCycleSubtitle: () => {
      const subList = tracks.filter((t) => t.trackType === 'sub');
      if (subList.length === 0) return;
      const idx = subList.findIndex((t) => t.id === sid);
      const next = subList[(idx + 1) % subList.length];
      void engineRef.current?.setSubtitleTrack(next.id);
      usePlayerStore.getState().applyTelemetry({ sid: next.id });
      usePlayerStore.getState().triggerPulse('sub', next.langLabel);
    },
    onCycleAudio: () => {
      const audioList = tracks.filter((t) => t.trackType === 'audio');
      if (audioList.length <= 1) return;
      const idx = audioList.findIndex((t) => t.id === aid);
      const next = audioList[(idx + 1) % audioList.length];
      void engineRef.current?.setAudioTrack(next.id);
      usePlayerStore.getState().applyTelemetry({ aid: next.id });
      usePlayerStore.getState().triggerPulse('volume', `Ses: ${next.langLabel}`);
    },
    onToggleNightMode: handleToggleNightMode,
    onToggleMiniPlayer: () => {
      if (usePlayerStore.getState().viewMode === 'mini') {
        void handleExpandToInline();
      } else {
        void handleMinimizeToDock();
      }
    },
    onTogglePip: () => void handleTogglePip(),
    onSpeedDelta: (d) => {
      const next = Math.max(0.25, Math.min(4.0, speed + d));
      void engineRef.current?.setSpeed(next);
      usePlayerStore.getState().applyTelemetry({ speed: next });
      usePlayerStore.getState().triggerPulse('speed', `${next}x`);
    },
    onFrameStep: (fwd) => void engineRef.current?.frameStep(fwd),
    onSubDelayDelta: (d) => {
      const next = subDelaySec + d;
      void engineRef.current?.setSubtitleDelay(next);
      usePlayerStore.getState().applyTelemetry({ subDelaySec: next });
      usePlayerStore
        .getState()
        .triggerPulse('sub', `Senkron: ${Math.round(next * 1000)} ms`);
    },
    onScreenshot: () => {
      void engineRef.current?.takeScreenshot(false).then((res) => {
        if (res) usePlayerStore.getState().triggerPulse('camera', 'Kare Yakalandı');
      });
    },
    onToggleShortcutsModal: () => {
      const cur = usePlayerStore.getState().activePopover;
      usePlayerStore
        .getState()
        .setActivePopover(cur === 'shortcuts' ? 'none' : 'shortcuts');
    },
    onEscape: () => {
      if (usePlayerStore.getState().activePopover !== 'none') {
        usePlayerStore.getState().setActivePopover('none');
      } else if (usePlayerStore.getState().viewMode === 'fullscreen') {
        void handleToggleFullscreen();
      }
    },
  });

  const handleUploadExternalSubtitle = async (file?: File) => {
    if (file && engineRef.current?.addExternalSubtitleFile) {
      await engineRef.current.addExternalSubtitleFile(file);
    }
  };

  const handleUploadExternalAudio = async (file?: File) => {
    if (file && engineRef.current?.addExternalAudioFile) {
      await engineRef.current.addExternalAudioFile(file);
    }
  };

  const miniDimsClass =
    miniPlayerSize === 'sm'
      ? 'w-[280px] h-[158px] sm:w-[320px] sm:h-[180px]'
      : miniPlayerSize === 'lg'
        ? 'w-[350px] h-[197px] sm:w-[496px] sm:h-[279px]'
        : 'w-[320px] h-[180px] sm:w-[400px] sm:h-[225px]';

  const stageWrapperClass = !hasMedia
    ? 'pointer-events-none fixed inset-0 -z-10 opacity-0'
    : isMini
      ? `fixed z-40 max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.88)] ring-1 ring-white/25 transition-[width,height] duration-200 ${miniDimsClass}`
      : isFullscreen || embedMode || isMobileLayout
        ? 'fixed inset-0 z-30 bg-black'
        : 'relative mx-auto mt-0 w-full max-w-[1180px] aspect-video overflow-hidden sm:mt-3 sm:rounded-2xl bg-black shadow-[0_24px_70px_rgba(0,0,0,0.8)] ring-1 ring-white/12';

  const handleBack = () => {
    void engineRef.current?.setPaused(true);
    usePlayerStore.getState().clearMedia();
    void engineRef.current?.getWatchHistory().then((h) => {
      usePlayerStore.getState().setWatchHistory(h);
    });
  };

  return (
    <div
      ref={stageContainerRef}
      onMouseMove={(e) => {
        // Only wake HUD from real mouse movement, never synthetic touch events
        if (!isMobileLayout && e.movementX === 0 && e.movementY === 0) return;
        if (!isMobileLayout) wake();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files.length > 0 && engineRef.current?.openLocalFiles) {
          void engineRef.current.openLocalFiles(e.dataTransfer.files);
        }
      }}
      className={`relative h-full w-full bg-[#050507] ${
        isFullscreen || embedMode || (hasMedia && isMobileLayout)
          ? 'overflow-hidden'
          : 'yumeko-scroll overflow-y-auto overflow-x-hidden'
      } ${hasMedia && (isFullscreen || embedMode) && isIdle ? 'cursor-none' : 'cursor-default'}`}
    >
      {!isScreenLocked && (!hasMedia || (!isFullscreen && !embedMode && !isMobileLayout)) && (
        <TitleBar
          visible={!isIdle}
          isEmbedMode={embedMode}
          isMobileLayout={isMobileLayout}
          onBackToHome={handleBack}
        />
      )}

      {/* Persistent Video Stage */}
      <div
        style={
          hasMedia && isMini
            ? { right: `${miniPos.right}px`, bottom: `${miniPos.bottom}px` }
            : undefined
        }
        className={stageWrapperClass}
      >
        {PLAYER_CONFIG.showStageTopBar &&
          hasMedia &&
          (isFullscreen || embedMode || isMobileLayout) &&
          !isMini &&
          !isScreenLocked && (
            <TitleBar
              visible={!isIdle}
              isEmbedMode={embedMode}
              isMobileLayout={isMobileLayout}
              onBackToHome={handleBack}
            />
          )}

        <WebVideoStage
          videoRef={videoRef}
          viewMode={viewMode}
          hudVisible={!isIdle}
          isEmbedMode={embedMode}
          isMobileLayout={isMobileLayout}
          onTogglePlay={handleTogglePlay}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onSwipeDownToMini={() => void handleMinimizeToDock()}
          onSeek={handleSeek}
          onSeekRelative={handleSeekRelative}
          onVolumeChange={handleVolumeChange}
          onBrightnessChange={(b) => setVideoFilter({ brightness: b })}
          onHold2xStart={() => {
            prevSpeedBeforeHoldRef.current = speed;
            usePlayerStore.getState().setHold2x(true);
            void engineRef.current?.setSpeed(PLAYER_CONFIG.longPressSpeed);
          }}
          onHold2xEnd={() => {
            usePlayerStore.getState().setHold2x(false);
            void engineRef.current?.setSpeed(prevSpeedBeforeHoldRef.current || 1.0);
          }}
          onWakeHud={wake}
          onToggleHud={toggleIdle}
        />

        {hasMedia && isMini && (
          <MiniPlayerChrome
            onDragOffset={(dx, dy) =>
              setMiniPos((p) => ({
                right: Math.max(12, Math.min(window.innerWidth - 260, p.right - dx)),
                bottom: Math.max(12, Math.min(window.innerHeight - 160, p.bottom - dy)),
              }))
            }
            onTogglePlay={handleTogglePlay}
            onSeekRelative={handleSeekRelative}
            onSeekPercent={(ratio) => {
              const dur = usePlayerStore.getState().durationSec;
              if (dur > 0) handleSeek(ratio * dur);
            }}
            onExpandFull={() => void handleExpandToInline()}
            onSystemPip={() => void handleTogglePip()}
            onCloseMini={() => {
              void engineRef.current?.setPaused(true);
              usePlayerStore.getState().clearMedia();
            }}
          />
        )}

        {hasMedia && !isMini && !isScreenLocked && (
          <>
            {PLAYER_CONFIG.enableStatsForNerds && (
              <StatsForNerdsOverlay videoRef={videoRef} />
            )}

            <PlayerOverlays
              onSeek={handleSeek}
              onPlayNextEpisode={(path) => void engineRef.current?.openUrl(path)}
            />

            <ControlBar
              visible={!isIdle}
              isMobileLayout={isMobileLayout}
              videoRef={videoRef}
              positionRef={positionRef}
              lastTelemetryTsRef={lastTelemetryTsRef}
              onHoverControls={setHoveringControls}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onSeekRelative={handleSeekRelative}
              onVolumeChange={handleVolumeChange}
              onToggleMute={handleToggleMute}
              onMinimizeToDock={() => void handleMinimizeToDock()}
              onTogglePip={() => void handleTogglePip()}
              onToggleFullscreen={() => void handleToggleFullscreen()}
              onRequestThumbnail={(sec) =>
                engineRef.current?.getHoverThumbnail(sec) ?? Promise.resolve(null)
              }
            />

            <AudioSubtitlePopover
              onSelectAudio={(id) => {
                void engineRef.current?.setAudioTrack(id);
                usePlayerStore.getState().applyTelemetry({ aid: id });
              }}
              onSelectSubtitle={(id) => {
                void engineRef.current?.setSubtitleTrack(id);
                usePlayerStore.getState().applyTelemetry({ sid: id });
              }}
              onSelectSecondarySubtitle={(id) => {
                void engineRef.current?.setSecondarySubtitleTrack(id);
                usePlayerStore.getState().applyTelemetry({ secondarySid: id });
              }}
              onSubDelayDelta={(d) => {
                const next = subDelaySec + d;
                void engineRef.current?.setSubtitleDelay(next);
                usePlayerStore.getState().applyTelemetry({ subDelaySec: next });
              }}
              onResetSubDelay={() => {
                void engineRef.current?.setSubtitleDelay(0);
                usePlayerStore.getState().applyTelemetry({ subDelaySec: 0 });
              }}
              onUploadExternalAudio={(f) => void handleUploadExternalAudio(f)}
              onUploadExternalSubtitle={(f) => void handleUploadExternalSubtitle(f)}
              onToggleNightMode={handleToggleNightMode}
            />

            {PLAYER_CONFIG.enableVideoEq && <VideoEqPopover />}

            <SettingsSheet
              onSelectQuality={(id) => {
                void engineRef.current?.setQuality?.(id);
              }}
              onSelectSpeed={(s) => {
                void engineRef.current?.setSpeed(s);
                usePlayerStore.getState().applyTelemetry({ speed: s });
              }}
              onSelectAudio={(id) => {
                void engineRef.current?.setAudioTrack(id);
                usePlayerStore.getState().applyTelemetry({ aid: id });
              }}
              onSelectSubtitle={(id) => {
                void engineRef.current?.setSubtitleTrack(id);
                usePlayerStore.getState().applyTelemetry({ sid: id });
              }}
              onSubDelayDelta={(d) => {
                const next = subDelaySec + d;
                void engineRef.current?.setSubtitleDelay(next);
                usePlayerStore.getState().applyTelemetry({ subDelaySec: next });
              }}
              onResetSubDelay={() => {
                void engineRef.current?.setSubtitleDelay(0);
                usePlayerStore.getState().applyTelemetry({ subDelaySec: 0 });
              }}
              onUploadExternalAudio={(f) => void handleUploadExternalAudio(f)}
              onUploadExternalSubtitle={(f) => void handleUploadExternalSubtitle(f)}
              onToggleNightMode={handleToggleNightMode}
              onLockScreen={() => {
                setScreenLocked(true);
                usePlayerStore.getState().triggerPulse('lock', 'Ekran Kilitlendi');
              }}
            />

            <QualityPopover
              onSelectQuality={(id) => {
                void engineRef.current?.setQuality?.(id);
              }}
            />

            <SpeedPopover
              onSelectSpeed={(s) => {
                void engineRef.current?.setSpeed(s);
                usePlayerStore.getState().applyTelemetry({ speed: s });
              }}
            />

            <PlaylistDrawer
              onSelectItem={(path) => void engineRef.current?.openUrl(path)}
            />
          </>
        )}
      </div>

      {/* Inline Small-Screen Metadata + Chapters Bar (hidden in embedMode & mobile) */}
      {hasMedia && !embedMode && !isMobileLayout && viewMode === 'inline' && (
        <section className="mx-auto mt-4 max-w-[1180px] px-4 pb-6 sm:px-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-base font-bold text-white sm:text-xl">{mediaTitle}</h2>
              <p className="mt-0.5 text-xs text-white/55">
                Çift dokun: ±{PLAYER_CONFIG.seekStepSec}sn • Sol/Sağ kaydır: Parlaklık/Ses • Tam ekran: F
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="min-h-[42px] rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-white/90"
              >
                Tam Ekran
              </button>
              <button
                type="button"
                onClick={() => void handleMinimizeToDock()}
                className="min-h-[42px] rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/18"
              >
                Küçült
              </button>
            </div>
          </div>

          {chapters.length > 0 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
              {chapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSeek(ch.startSec)}
                  className="yumeko-glass shrink-0 rounded-xl px-3.5 py-2 text-left transition hover:ring-1 hover:ring-white/30"
                >
                  <div className="text-xs font-semibold text-white">{ch.title}</div>
                  <div className="tabular-nums text-[10px] text-[#FF2633]">
                    {Math.floor(ch.startSec / 60)}:
                    {String(Math.floor(ch.startSec % 60)).padStart(2, '0')}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Home Hub (Shown when idle OR in Mini-Player, never in embedMode) */}
      {!embedMode && (!hasMedia || isMini) && (
        <CinemaHub
          isDragOver={isDragOver}
          onOpenFilesWeb={(files) => void engineRef.current?.openLocalFiles?.(files)}
          onOpenUrlModal={() => usePlayerStore.getState().setActivePopover('url')}
          onPlayDemo={(startInMini) => {
            void engineRef.current?.loadDemoShowcase().then(() => {
              if (startInMini) {
                usePlayerStore.getState().setViewMode('mini');
              }
            });
          }}
          onResumeHistoryItem={(path) => {
            if (path.includes('/demo/sf.mp4') || path.includes('yumeko-showcase')) {
              void engineRef.current?.loadDemoShowcase();
            } else {
              void engineRef.current?.openUrl(path);
            }
          }}
          onRemoveHistoryItem={(fp) => {
            void engineRef.current?.removeWatchHistory(fp).then(async () => {
              const h = await engineRef.current?.getWatchHistory();
              if (h) usePlayerStore.getState().setWatchHistory(h);
            });
          }}
        />
      )}

      <UrlModal onOpenUrl={(url) => void engineRef.current?.openUrl(url)} />
      <ShortcutsModal />
    </div>
  );
}

export default App;
