import type { PlayerEngine } from './types';
import { WebMediaEngine } from './webMediaEngine';

export async function createPlayerEngine(): Promise<PlayerEngine> {
  return new WebMediaEngine();
}
