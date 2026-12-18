// Balance report: simulates many expeditions per zone and build archetype.
// Run: npx vite-node scripts/balance.ts [runs]
//
// Each zone is played with the Constellation a player could plausibly have
// lit by then (see PROGRESS), and gifts are picked by a simple policy.

import { readFileSync } from 'node:fs';
import { getPerk } from '../src/sim/content';
import { LINE_ZONES, choosePerk, fightNextStage, startExpedition } from '../src/sim/expedition';
import { Rng } from '../src/sim/rng';
import { newGame } from '../src/sim/state';
import type { Expedition, GameState, PathSource } from '../src/sim/types';
import { setAutoParry } from '../src/sim/combat';
// a real player parries about half the blows; PARRY=0 measures the game's Auto
setAutoParry(Number(process.env.PARRY ?? 0.5));

type Policy = 'radiance' | 'prayer' | 'burden' | 'steel' | 'mixed' | 'random';

const FAVORITE: Record<Exclude<Policy, 'mixed' | 'random'>, PathSource> = {
  radiance: 'vael',
  prayer: 'gods',
  burden: 'haros',
  steel: 'wall',
};

const CORE = ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye'];
const BRANCH: Record<PathSource, string[]> = {
  vael: ['rad-lumen', 'rad-lingering', 'rad-glare', 'rad-chorus'],
  gods: ['pra-candle', 'pra-psalm', 'pra-veil', 'pra-vespers'],
  haros: ['bur-shackle', 'bur-endure', 'bur-scarred', 'bur-release'],
  wall: ['stl-grip', 'stl-rhythm', 'stl-scars', 'stl-stance'],
};

/** Stars lit when a player reaches each zone: [core stars, branch stars]. */
const PROGRESS: Record<string, [number, number]> = {
  'myrrhane-outskirts': [0, 0],
  'road-east': [2, 2],
  'ur-sakkar': [4, 4],
};

/** The armor a player of each policy would plausibly wear by each zone. */
const ARMOR: Record<string, Record<Policy, [string, string] | null>> = {
  'myrrhane-outskirts': { radiance: null, prayer: null, burden: null, steel: null, mixed: null, random: null },
  'road-east': {
    radiance: ['gilded-mail', 'sunlit'],
    prayer: ['guards-cuirass', 'hold'],
    burden: ['guards-cuirass', 'hold'],
    steel: ['guards-cuirass', 'hold'], mixed: ['guards-cuirass', 'hold'],
    random: ['guards-cuirass', 'hold'],
  },
  'ur-sakkar': {
    radiance: ['gilded-mail', 'sunlit'],
    prayer: ['temple-bronze', 'echo'],
    burden: ['penitents-links', 'bound'],
    steel: ['guards-cuirass', 'hold'], mixed: ['guards-cuirass', 'hold'],
    random: ['guards-cuirass', 'hold'],
  },
};

function stateFor(zoneId: string, policy: Policy): GameState {
  const [core, branch] = PROGRESS[zoneId];
  const path: PathSource = policy === 'radiance' ? 'vael' : policy === 'burden' ? 'haros' : policy === 'steel' ? 'wall' : 'gods';
  const stars = [...CORE.slice(0, core), ...BRANCH[path].slice(0, branch)];
  const armor = ARMOR[zoneId][policy];
  return {
    ...newGame(0),
    lineCombat: !!process.env.LINE,
    stars,
    clearedZones: ['myrrhane-outskirts', 'road-east'],
    seenScenes: ['a2-haros', 'smith-meet'],
    armory: armor ? { forged: { [armor[0]]: armor[1] }, equipped: armor[0], tempers: {} } : { forged: {}, equipped: null, tempers: {} },
  };
}

/** Measured value of each gift per zone (from perk-values.ts), so focused players pick well. */
const VALUES: Record<string, Record<string, number>> = (() => {
  try {
    return JSON.parse(readFileSync(new URL('./perk-values.json', import.meta.url), 'utf8'));
  } catch {
    return {};
  }
})();
const value = (zone: string, id: string) => VALUES[zone]?.[id] ?? 0;

function choose(exp: Expedition, policy: Policy, rng: Rng): string {
  const offer = exp.offer;
  if (policy === 'random') return offer[rng.int(offer.length)];
  const best = (ids: string[]) => [...ids].sort((a, b) => value(exp.zoneId, b) - value(exp.zoneId, a))[0];
  if (policy === 'mixed') {
    const duo = offer.find((id) => getPerk(id).source === 'duo');
    if (duo) return duo;
    // prefer the path we own least of, to stay mixed
    const owned = (s: string) => exp.perkIds.filter((id) => getPerk(id).source === s).length;
    return [...offer].sort((a, b) => owned(getPerk(a).source) - owned(getPerk(b).source))[0];
  }
  // a focused player takes the best gift of their path, then a fitting duo, then the best of the rest
  const fav = FAVORITE[policy];
  const own = offer.filter((id) => getPerk(id).source === fav);
  if (own.length) return best(own);
  const duo = offer.find((id) => getPerk(id).source === 'duo' && getPerk(id).requires?.includes(fav));
  return duo ?? best(offer);
}

function run(zoneId: string, policy: Policy, runs: number) {
  let wins = 0;
  let stages = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const state = stateFor(zoneId, policy);
    const pickRng = new Rng(seed * 7919);
    let e = startExpedition(state, zoneId, seed);
    while (e.status === 'ready' || e.status === 'choosing') {
      e = e.status === 'ready' ? fightNextStage(state, e) : choosePerk(state, e, choose(e, policy, pickRng));
    }
    if (e.status === 'won') wins++;
    stages += e.stageIndex;
  }
  return { win: (100 * wins) / runs, stages: stages / runs };
}

const runs = Number(process.argv[2] ?? 1000);
// LINE=1: every zone here is fought as a line fight (the playtest rework)
if (process.env.LINE) LINE_ZONES.splice(0, LINE_ZONES.length, ...Object.keys(PROGRESS));
const policies: Policy[] = ['radiance', 'prayer', 'burden', 'steel', 'mixed', 'random'];
console.log(`zone                 ${policies.map((p) => p.padStart(9)).join('')}   (win %, ${runs} runs)`);
for (const zone of Object.keys(PROGRESS)) {
  const cells = policies.map((p) => {
    if (p === 'burden' && zone !== 'ur-sakkar') return '        -';
    return run(zone, p, runs).win.toFixed(0).padStart(9);
  });
  console.log(`${zone.padEnd(20)} ${cells.join('')}`);
}
