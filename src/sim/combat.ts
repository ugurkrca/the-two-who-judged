import type { KitAbility } from './abilities';
import { autoAction, startDuel, stepDuel } from './duel';
import type { Rng } from './rng';
import type { CombatEvent, Enemy, Stats } from './types';

export interface ActivePaths {
  radiance: boolean;
  burden: boolean;
  prayer: boolean;
}

export interface CombatResult {
  won: boolean;
  heroHp: number;
  log: string[];
  events: CombatEvent[];
}

/**
 * Plays a whole stage with the automatic player (the Long Night, and the balance
 * tools). The fight itself is the turn-based duel in duel.ts; `kit` is the abilities
 * the automatic player may spend Resolve on.
 */
export function fightStage(stats: Stats, startHp: number, enemies: Enemy[], rng: Rng, paths: ActivePaths, kit: KitAbility[] = []): CombatResult {
  const { duel, events } = startDuel(stats, startHp, enemies, rng.state, paths, kit);
  while (!duel.over) events.push(...stepDuel(duel, stats, paths, autoAction(duel, stats, kit)));
  rng.state = duel.rngState;
  return { won: duel.over === 'won', heroHp: duel.over === 'won' ? duel.hp : 0, log: duel.log, events };
}
