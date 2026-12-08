import type { KitAbility } from './abilities';
import { autoAction, enemyPhase, pendingAttack, playerPhase, startDuel } from './duel';
import { Rng } from './rng';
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
/**
 * How often the automatic player parries (normal blows; heavy ones a little less).
 * The game's Auto (the Long Night) never parries; the balance tools set this to
 * stand in for a real player's hands.
 */
let autoParry = 0;
export function setAutoParry(rate: number): void {
  autoParry = Math.max(0, Math.min(1, rate));
}

export function fightStage(stats: Stats, startHp: number, enemies: Enemy[], rng: Rng, paths: ActivePaths, kit: KitAbility[] = []): CombatResult {
  const { duel, events } = startDuel(stats, startHp, enemies, rng.state, paths, kit);
  // the parry roll uses its own stream so that a rate of 0 changes nothing else
  const hands = new Rng(rng.state ^ 0x5bd1e995);
  while (!duel.over) {
    events.push(...playerPhase(duel, stats, paths, autoAction(duel, stats, kit)));
    // a player's hands: some blows perfectly parried, some guarded; never a violet one
    const blow = autoParry > 0 ? pendingAttack(duel) : null;
    let parry: 'none' | 'good' | 'perfect' = 'none';
    if (blow && !blow.unblockable) {
      const r = hands.next() / (autoParry * (blow.heavy ? 0.7 : 1) * stats.parryWindow ** 0.5);
      parry = r < 0.55 ? 'perfect' : r < 1 ? 'good' : 'none';
    }
    events.push(...enemyPhase(duel, stats, paths, parry));
  }
  rng.state = duel.rngState;
  return { won: duel.over === 'won', heroHp: duel.over === 'won' ? duel.hp : 0, log: duel.log, events };
}
