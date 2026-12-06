import type { StatEffect, Stats } from './types';

export const BASE_STATS: Stats = {
  maxHp: 100,
  damage: 10,
  critChance: 0.05,
  critMultiplier: 1.5,
  damageReduction: 0,
  healOnKill: 0,
  damageVsSilence: 0,
  executeThreshold: 0,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Applies all additive effects first, then all multipliers, then clamps. */
export function applyEffects(base: Stats, effects: StatEffect[]): Stats {
  const s: Stats = { ...base };
  for (const e of effects) if (e.op === 'add') s[e.stat] += e.value;
  for (const e of effects) if (e.op === 'mult') s[e.stat] *= e.value;

  s.maxHp = Math.max(1, Math.round(s.maxHp));
  s.damage = Math.max(1, s.damage);
  s.critChance = clamp(s.critChance, 0, 1);
  s.critMultiplier = Math.max(1, s.critMultiplier);
  s.damageReduction = clamp(s.damageReduction, 0, 0.8);
  s.healOnKill = clamp(s.healOnKill, 0, 1);
  s.damageVsSilence = Math.max(0, s.damageVsSilence);
  s.executeThreshold = clamp(s.executeThreshold, 0, 0.5);
  return s;
}
