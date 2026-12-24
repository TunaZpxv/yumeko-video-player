import { invoke } from '@tauri-apps/api/core';
import { TauriMpvEngine } from './tauriMpvEngine';
import type { PlayerEngine } from './types';
import { WebMediaEngine } from './webMediaEngine';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function createPlayerEngine(): Promise<PlayerEngine> {
  if (isTauriRuntime()) {
    try {
      const caps = await invoke<{ hasNativeMpv: boolean }>('get_runtime_capabilities');
      if (caps.hasNativeMpv) {
        return new TauriMpvEngine();
      }
    } catch {
      // Fallback to Web engine if native libmpv is unavailable
    }
  }
  return new WebMediaEngine();
}
