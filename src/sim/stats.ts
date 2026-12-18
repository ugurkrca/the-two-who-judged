import type { StatEffect, Stats } from './types';

export const BASE_STATS: Stats = {
  maxHp: 100,
  power: 10,
  critChance: 0.05,
  critMultiplier: 1.5,
  armor: 0,
  ward: 0,

  radianceThreshold: 6,
  judgmentMultiplier: 3.5,
  marksPerHit: 1,
  critMarks: 2,
  marksWhenHit: 0,
  spreadingLight: 0,
  judgmentChain: 0,

  burdenCap: 10,
  burdenReduction: 0.02,
  burdenPerHit: 1,
  burdenKeep: 4,
  unchainMultiplier: 0.7,
  unchainHealPerBurden: 0,
  startBurden: 0,
  unchainStun: 0,

  prayerInterval: 6,
  prayerHeal: 0.018,
  prayerWard: 0,
  prayerSmite: 0,
  prayerPotency: 1,
  firstPrayerInstant: 0,
  prayerWardBonus: 0,
  turnedBonus: 0,
  bumpBonus: 0,
  collideBurden: 0,
  judgmentBehind: 0,

  burningChains: 0,
  sanctifiedJudgment: 0,
  martyrsHymn: 0,
  noCrit: 0,
  penitent: 0,

  firstHitImmune: 0,
  judgmentWard: 0,
  prayerMarks: 0,
  unchainPrays: 0,
  unchainMarkBonus: 0,
  emberOnHit: 0,
  emberOnJudgment: 0,
  emberDamage: 0,
  emberKeep: 0,
  riposteChance: 0,
  riposteDamage: 0,
  omenEvery: 5,
  omenDamage: 0,
  omenWard: 0,
  unchainEmbers: 0,
  prayerEmbers: 0,
  riposteMarks: 0,
  riposteHeal: 0,
  omenMarks: 0,
  omenBurden: 0,
  blockChance: 0,
  blockHeal: 0,
  momentumPerHit: 0,
  momentumMax: 5,
  momentumHalf: 0,
  critMomentum: 0,
  secondWind: 0,
  sunder: 0,
  blockMarks: 0,
  blockBurden: 0,
  blockRiposte: 0,
  prayerMomentum: 0,
  blockMomentum: 0,
  momentumKeep: 0,

  towerDamage: 0,
  archerDamage: 0,
  thorns: 0,
  bellHeal: 0,

  mercDamage: 0,
  mercPierce: 0,
  armorShred: 0,

  dawnSpearSpread: 0,
  dawnSpearCost: 0,
  sunlanceAll: 0,
  sunlanceDelta: 0,
  flashMarks: 0,
  flashCooldown: 0,
  noonTurns: 0,
  judgmentResolve: 0,
  dragStun: 0,
  dragCooldown: 0,
  penanceDelta: 0,
  penanceCooldown: 0,
  stormHits: 0,
  stormBurdenLoss: 0,
  chainsLash: 0,
  chainsCost: 0,
  fullBurdenResolve: 0,
  pleaCancels: 0,
  pleaCooldown: 0,
  sanctuaryBlows: 0,
  sanctuaryWardDelta: 0,
  hymnTurns: 0,
  hymnDelta: 0,
  ritesDelta: 0,
  ritesSmiteDelta: 0,
  prayerRandomSmite: 0,
  bashWard: 0,
  bashDelta: 0,
  counterTurns: 0,
  counterCooldown: 0,
  sunderExpose: 0,
  sunderCost: 0,
  lessonStrikes: 0,
  lessonDelta: 0,
  parryResolve: 0,
  parryWindow: 1,
  parryMarks: 0,
  parryBurden: 0,
  resolveMax: 0,
  resolveStart: 0,
  strikeResolve: 0,
  marksOnMarked: 0,
  parryMomentum: 0,
  judgmentHeal: 0,
  guardBonus: 0,
  parryRiposte: 0,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Applies all additive effects first, then all multipliers, then clamps. */
export function applyEffects(base: Stats, effects: StatEffect[]): Stats {
  const s: Stats = { ...base };
  for (const e of effects) if (e.op === 'add') s[e.stat] += e.value;
  for (const e of effects) if (e.op === 'mult') s[e.stat] *= e.value;

  s.maxHp = Math.max(1, Math.round(s.maxHp));
  s.power = Math.max(1, s.power);
  s.critChance = s.noCrit ? 0 : clamp(s.critChance, 0, 1);
  s.critMultiplier = Math.max(1, s.critMultiplier);
  s.armor = Math.max(0, s.armor);
  s.ward = Math.max(0, s.ward);
  s.radianceThreshold = Math.max(2, Math.round(s.radianceThreshold));
  s.marksPerHit = Math.max(1, Math.round(s.marksPerHit));
  s.critMarks = Math.max(1, Math.round(s.critMarks));
  s.burdenCap = Math.max(2, Math.round(s.burdenCap));
  // Burden can never make Aren fully immune.
  s.burdenReduction = clamp(s.burdenReduction, 0, 0.75 / s.burdenCap);
  s.burdenKeep = clamp(Math.round(s.burdenKeep), 0, s.burdenCap - 1);
  s.prayerInterval = Math.max(1, Math.round(s.prayerInterval));
  s.omenEvery = Math.max(2, Math.round(s.omenEvery));
  s.riposteChance = Math.min(0.75, Math.max(0, s.riposteChance));
  s.blockChance = Math.min(0.5, Math.max(0, s.blockChance));
  return s;
}
