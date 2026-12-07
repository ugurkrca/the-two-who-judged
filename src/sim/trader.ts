import { PERKS, getPerk } from './content';
import { Rng } from './rng';
import { chose } from './story';
import type { GameState } from './types';

/**
 * The thief Aren untied at the golden altar keeps a stall in the hub: three rare
 * gifts, a new lot after every expedition, one bought per visit. A bought gift rides
 * along into the next expedition.
 */
export const TRADER_PRICE = 150;
export const TRADER_STOCK = 3;

export const traderOpen = (state: GameState) => chose(state, 'villageMercy');

export function traderStock(state: GameState): string[] {
  if (!traderOpen(state)) return [];
  const rng = new Rng(9973 * ((state.trader?.visit ?? 0) + 1));
  const pool = PERKS.filter((p) => p.source !== 'duo' && !p.hidden && !p.ability && !p.requiresStory).map((p) => p.id);
  const out: string[] = [];
  while (out.length < TRADER_STOCK && pool.length) out.push(pool.splice(rng.int(pool.length), 1)[0]);
  return out;
}

export function buyFromTrader(state: GameState, id: string): GameState | null {
  const t = state.trader ?? { visit: 0, bought: false, pending: null };
  if (!traderOpen(state) || t.bought || state.essence < TRADER_PRICE || !traderStock(state).includes(id)) return null;
  getPerk(id);
  return { ...state, essence: state.essence - TRADER_PRICE, trader: { ...t, bought: true, pending: id } };
}

/** After an expedition the thief has a new lot. */
export const nextTraderVisit = (state: GameState): GameState =>
  traderOpen(state) ? { ...state, trader: { visit: (state.trader?.visit ?? 0) + 1, bought: false, pending: state.trader?.pending ?? null } } : state;
