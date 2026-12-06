import type { Rng } from './rng';
import type { CombatEvent, Enemy, Stats } from './types';

export interface CombatResult {
  won: boolean;
  heroHp: number;
  log: string[];
  events: CombatEvent[];
}

const MAX_ROUNDS_PER_ENEMY = 500;

/**
 * Auto-battles a stage: the hero fights each enemy in turn, trading blows.
 * The hero strikes first each round.
 */
export function fightStage(stats: Stats, startHp: number, enemies: Enemy[], rng: Rng): CombatResult {
  let hp = Math.min(startHp, stats.maxHp);
  const log: string[] = [];
  const events: CombatEvent[] = [];

  for (const enemy of enemies) {
    let enemyHp = enemy.maxHp;
    let blows = 0;
    let taken = 0;
    let judged = false;

    for (let round = 0; round < MAX_ROUNDS_PER_ENEMY && enemyHp > 0; round++) {
      let hit = stats.damage;
      if (enemy.tags.includes('silence')) hit *= 1 + stats.damageVsSilence;
      const crit = rng.next() < stats.critChance;
      if (crit) hit *= stats.critMultiplier;
      const dealt = Math.max(1, Math.round(hit));
      enemyHp -= dealt;
      blows++;
      events.push({ type: 'heroStrike', enemyId: enemy.id, crit, damage: dealt });

      if (enemyHp > 0 && enemyHp / enemy.maxHp <= stats.executeThreshold) {
        enemyHp = 0;
        judged = true;
      }
      if (enemyHp <= 0) break;

      const incoming = Math.max(1, Math.round(enemy.damage * (1 - stats.damageReduction)));
      hp -= incoming;
      taken += incoming;
      if (hp <= 0) {
        events.push({ type: 'heroDeath', enemyId: enemy.id });
        log.push(`${enemy.name} strikes Aren down.`);
        return { won: false, heroHp: 0, log, events };
      }
      events.push({ type: 'enemyStrike', enemyId: enemy.id, heroHpRatio: hp / stats.maxHp, damage: incoming });
    }

    if (enemyHp > 0) {
      // Stalemate guard: treat an unkillable enemy as a loss.
      events.push({ type: 'heroDeath', enemyId: enemy.id });
      log.push(`${enemy.name} cannot be broken. Aren is overwhelmed.`);
      return { won: false, heroHp: 0, log, events };
    }

    events.push({ type: 'enemyDeath', enemyId: enemy.id, judged });
    const verb = judged ? 'judges' : 'slays';
    log.push(`Aren ${verb} ${enemy.name} (${blows} blows, ${taken} damage taken).`);
    if (enemy.deathLine) log.push(`  "${enemy.deathLine}"`);

    if (stats.healOnKill > 0) {
      hp = Math.min(stats.maxHp, hp + Math.round(stats.maxHp * stats.healOnKill));
    }
  }

  return { won: true, heroHp: hp, log, events };
}
