import { useCallback, useEffect, useRef, useState } from 'react';

interface UseIdleHideOptions {
  enabled: boolean;
  isPlaying: boolean;
  suspendHide: boolean;
  timeoutMs?: number;
  onIdleChange?: (idle: boolean) => void;
}

export function useIdleHide({
  enabled,
  isPlaying,
  suspendHide,
  timeoutMs = 3200,
  onIdleChange,
}: UseIdleHideOptions) {
  const [isIdle, setIsIdle] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const wake = useCallback(() => {
    setIsIdle(false);
    clearTimer();
    if (!enabled || !isPlaying || suspendHide) return;
    timerRef.current = window.setTimeout(() => {
      setIsIdle(true);
    }, timeoutMs);
  }, [clearTimer, enabled, isPlaying, suspendHide, timeoutMs]);

  const toggleIdle = useCallback(() => {
    setIsIdle((prev) => {
      const next = !prev;
      clearTimer();
      if (!next && enabled && isPlaying && !suspendHide) {
        timerRef.current = window.setTimeout(() => {
          setIsIdle(true);
        }, timeoutMs);
      }
      return next;
    });
  }, [clearTimer, enabled, isPlaying, suspendHide, timeoutMs]);

  useEffect(() => {
    if (!enabled || !isPlaying || suspendHide) {
      clearTimer();
      setIsIdle(false);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setIsIdle(true);
    }, timeoutMs);
    return clearTimer;
  }, [clearTimer, enabled, isPlaying, suspendHide, timeoutMs]);

  useEffect(() => {
    onIdleChange?.(isIdle);
  }, [isIdle, onIdleChange]);

  return { isIdle, wake, toggleIdle };
}
