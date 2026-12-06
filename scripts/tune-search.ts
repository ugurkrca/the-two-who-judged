// Grid search over a few balance knobs. Run: npx vite-node scripts/tune-search.ts
// Mutates the in-memory content only; prints the best settings to copy into data.
import { ENEMIES, getZone } from '../src/sim/content';
import { BASE_STATS } from '../src/sim/stats';
import { choosePerk, fightNextStage, startExpedition } from '../src/sim/expedition';
import { getPerk } from '../src/sim/content';
import { Rng } from '../src/sim/rng';
import { newGame } from '../src/sim/state';
import type { GameState, PathSource } from '../src/sim/types';

const CORE = ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye'];
const BRANCH: Record<PathSource, string[]> = {
  vael: ['rad-lumen', 'rad-lingering', 'rad-glare', 'rad-kindled'],
  gods: ['pra-candle', 'pra-litany', 'pra-veil', 'pra-wrath'],
  haros: ['bur-shackle', 'bur-endure', 'bur-scarred', 'bur-release'],
};
const PROGRESS: Record<string, [number, number]> = { 'myrrhane-outskirts': [0, 0], 'road-east': [2, 2], 'ur-sakkar': [4, 4] };

function winRate(zoneId: string, fav: PathSource, runs: number): number {
  let wins = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const [c, b] = PROGRESS[zoneId];
    const state: GameState = { ...newGame(0), stars: [...CORE.slice(0, c), ...BRANCH[fav].slice(0, b)], clearedZones: ['myrrhane-outskirts', 'road-east'], seenScenes: ['a2-haros'] };
    let e = startExpedition(state, zoneId, seed);
    while (e.status === 'ready' || e.status === 'choosing') {
      e = e.status === 'ready' ? fightNextStage(state, e) : choosePerk(state, e, e.offer.find((id) => getPerk(id).source === fav) ?? e.offer[0]);
    }
    if (e.status === 'won') wins++;
  }
  return (100 * wins) / runs;
}

const original = new Map(ENEMIES.map((e) => [e.id, { hp: e.maxHp, dmg: e.damage }]));
function scaleZone(zoneId: string, hpMul: number, dmgMul: number) {
  const ids = new Set(getZone(zoneId).stages.flat());
  for (const e of ENEMIES) if (ids.has(e.id)) {
    const o = original.get(e.id)!;
    e.maxHp = Math.round(o.hp * hpMul);
    e.damage = Math.round(o.dmg * dmgMul);
  }
}

const RUNS = 150;
for (const heal of [0.03, 0.04]) {
  BASE_STATS.prayerHeal = heal;
  for (const zone of ['myrrhane-outskirts', 'road-east', 'ur-sakkar']) {
    const rows: string[] = [];
    for (const mul of [0.85, 0.95, 1.05, 1.15]) {
      for (const e of ENEMIES) { const o = original.get(e.id)!; e.maxHp = o.hp; e.damage = o.dmg; }
      scaleZone(zone, mul, mul);
      const paths: PathSource[] = zone === 'ur-sakkar' ? ['vael', 'gods', 'haros'] : ['vael', 'gods'];
      rows.push(`x${mul}: ` + paths.map((p) => `${p} ${winRate(zone, p, RUNS).toFixed(0)}`).join(' / '));
    }
    console.log(`heal ${heal} ${zone.padEnd(19)} ${rows.join('   ')}`);
  }
}
