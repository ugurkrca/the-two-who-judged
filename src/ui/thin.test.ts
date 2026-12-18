import { describe, expect, it } from 'vitest';
import { thinEvents } from './App';
import type { CombatEvent } from '../sim/types';

describe('thinning a busy round', () => {
  it('never drops a move, a drag or a blow on Aren', () => {
    const base = { round: 1, hp: 100, ward: 0 };
    const filler: CombatEvent[] = Array.from({ length: 30 }, () => ({ ...base, type: 'ember', enemyId: 'x', damage: 1, embers: 1 }));
    const keep: CombatEvent[] = [
      { ...base, type: 'move', from: 1, to: 0 },
      { ...base, type: 'drag', from: 2 },
      { ...base, type: 'enemyStrike', enemyId: 'x', blocked: false, heroHpRatio: 1, damage: 5, absorbed: 0, burden: 0 },
    ];
    const out = thinEvents([...filler.slice(0, 10), keep[0], ...filler.slice(10, 20), keep[1], ...filler.slice(20), keep[2]]);
    for (const k of keep) expect(out).toContain(k);
  });
});
