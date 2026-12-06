import type { GameState } from './types';

/** The Night Watch: Myrrhane's remaining guards, paid to patrol while Aren is away. */
export const WATCH_MAX = 12;
/** Extra idle Essence per Night Watch level. */
export const WATCH_BONUS = 0.25;
export const watchCost = (level: number) => Math.round(40 * 1.7 ** level);

export function hireWatch(state: GameState): GameState | null {
  if (state.watch >= WATCH_MAX) return null;
  const cost = watchCost(state.watch);
  if (state.essence < cost) return null;
  return { ...state, essence: state.essence - cost, watch: state.watch + 1 };
}
