import type { Rng } from './rng';
import type { Enemy, Stats } from './types';

export interface CombatResult {
  won: boolean;
  heroHp: number;
  log: string[];
}

const MAX_ROUNDS_PER_ENEMY = 500;

/**
 * Auto-battles a stage: the hero fights each enemy in turn, trading blows.
 * The hero strikes first each round.
 */
export function fightStage(stats: Stats, startHp: number, enemies: Enemy[], rng: Rng): CombatResult {
  let hp = Math.min(startHp, stats.maxHp);
  const log: string[] = [];

  for (const enemy of enemies) {
    let enemyHp = enemy.maxHp;
    let blows = 0;
    let taken = 0;
    let judged = false;

    for (let round = 0; round < MAX_ROUNDS_PER_ENEMY && enemyHp > 0; round++) {
      let hit = stats.damage;
      if (enemy.tags.includes('silence')) hit *= 1 + stats.damageVsSilence;
      if (rng.next() < stats.critChance) hit *= stats.critMultiplier;
      enemyHp -= Math.max(1, Math.round(hit));
      blows++;

      if (enemyHp > 0 && enemyHp / enemy.maxHp <= stats.executeThreshold) {
        enemyHp = 0;
        judged = true;
      }
      if (enemyHp <= 0) break;

      const incoming = Math.max(1, Math.round(enemy.damage * (1 - stats.damageReduction)));
      hp -= incoming;
      taken += incoming;
      if (hp <= 0) {
        log.push(`${enemy.name} strikes Aren down.`);
        return { won: false, heroHp: 0, log };
      }
    }

    if (enemyHp > 0) {
      // Stalemate guard: treat an unkillable enemy as a loss.
      log.push(`${enemy.name} cannot be broken. Aren is overwhelmed.`);
      return { won: false, heroHp: 0, log };
    }

    const verb = judged ? 'judges' : 'slays';
    log.push(`Aren ${verb} ${enemy.name} (${blows} blows, ${taken} damage taken).`);
    if (enemy.deathLine) log.push(`  "${enemy.deathLine}"`);

    if (stats.healOnKill > 0) {
      hp = Math.min(stats.maxHp, hp + Math.round(stats.maxHp * stats.healOnKill));
    }
  }

  return { won: true, heroHp: hp, log };
}
