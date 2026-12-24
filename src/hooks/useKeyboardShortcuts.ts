import { useEffect, useRef } from 'react';

interface ShortcutHandlers {
  enabled: boolean;
  onTogglePlay: () => void;
  onHold2xStart: () => void;
  onHold2xEnd: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onSeekDelta: (deltaSec: number) => void;
  onVolumeDelta: (delta: number) => void;
  onToggleSubtitles: () => void;
  onCycleSubtitle: () => void;
  onCycleAudio: () => void;
  onToggleAmbient: () => void;
  onToggleNightMode: () => void;
  onToggleMiniPlayer: () => void;
  onTogglePip: () => void;
  onSpeedDelta: (delta: number) => void;
  onFrameStep: (forward: boolean) => void;
  onSubDelayDelta: (deltaSec: number) => void;
  onScreenshot: () => void;
  onToggleShortcutsModal: () => void;
  onEscape: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const spaceTimerRef = useRef<number | null>(null);
  const holdingSpaceRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const h = handlersRef.current;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        h.onEscape();
        return;
      }

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        h.onToggleShortcutsModal();
        return;
      }

      if (!h.enabled) return;

      // Space: tap -> play/pause, hold > 240ms -> 2.0x speed
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        holdingSpaceRef.current = false;
        spaceTimerRef.current = window.setTimeout(() => {
          holdingSpaceRef.current = true;
          h.onHold2xStart();
        }, 240);
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'k':
          e.preventDefault();
          h.onTogglePlay();
          break;
        case 'f':
          e.preventDefault();
          h.onToggleFullscreen();
          break;
        case 'm':
          e.preventDefault();
          h.onToggleMute();
          break;
        case 'arrowleft':
          e.preventDefault();
          h.onSeekDelta(-5);
          break;
        case 'arrowright':
          e.preventDefault();
          h.onSeekDelta(5);
          break;
        case 'j':
          e.preventDefault();
          h.onSeekDelta(-10);
          break;
        case 'l':
          e.preventDefault();
          h.onSeekDelta(10);
          break;
        case 'arrowup':
          e.preventDefault();
          h.onVolumeDelta(5);
          break;
        case 'arrowdown':
          e.preventDefault();
          h.onVolumeDelta(-5);
          break;
        case 'c':
          e.preventDefault();
          h.onToggleSubtitles();
          break;
        case 'v':
          e.preventDefault();
          h.onCycleSubtitle();
          break;
        case 'b':
          e.preventDefault();
          h.onCycleAudio();
          break;
        case 'a':
          e.preventDefault();
          h.onToggleAmbient();
          break;
        case 'n':
          e.preventDefault();
          h.onToggleNightMode();
          break;
        case 'i':
          e.preventDefault();
          h.onToggleMiniPlayer();
          break;
        case 'p':
          e.preventDefault();
          h.onTogglePip();
          break;
        case '[':
          e.preventDefault();
          h.onSpeedDelta(-0.25);
          break;
        case ']':
          e.preventDefault();
          h.onSpeedDelta(0.25);
          break;
        case ',':
          e.preventDefault();
          h.onFrameStep(false);
          break;
        case '.':
          e.preventDefault();
          h.onFrameStep(true);
          break;
        case 'z':
          e.preventDefault();
          h.onSubDelayDelta(-0.05);
          break;
        case 'x':
          e.preventDefault();
          h.onSubDelayDelta(0.05);
          break;
        case 's':
          e.preventDefault();
          h.onScreenshot();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const h = handlersRef.current;
      if (!h.enabled) return;
      e.preventDefault();
      if (spaceTimerRef.current !== null) {
        window.clearTimeout(spaceTimerRef.current);
        spaceTimerRef.current = null;
      }
      if (holdingSpaceRef.current) {
        holdingSpaceRef.current = false;
        h.onHold2xEnd();
      } else {
        h.onTogglePlay();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);
}
