// Finds a difficulty multiplier per zone so focused builds win about TARGET % of runs.
// Run: npx vite-node scripts/difficulty-search.ts
import { readFileSync } from 'node:fs';
import { ZONES, getPerk } from '../src/sim/content';
import { choosePerk, fightNextStage, startExpedition } from '../src/sim/expedition';
import { newGame } from '../src/sim/state';
import type { GameState, PathSource } from '../src/sim/types';
import { setAutoParry } from '../src/sim/combat';
// a real player parries about half the blows; PARRY=0 measures the game's Auto
setAutoParry(Number(process.env.PARRY ?? 0.5));

const TARGET = Number(process.env.TARGET ?? 65);
const RUNS = 150;
const CORE = ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye'];
const BRANCH: Record<PathSource, string[]> = {
  vael: ['rad-lumen', 'rad-lingering', 'rad-glare', 'rad-chorus'],
  gods: ['pra-candle', 'pra-psalm', 'pra-veil', 'pra-vespers'],
  haros: ['bur-shackle', 'bur-endure', 'bur-scarred', 'bur-release'],
  wall: ['stl-grip', 'stl-rhythm', 'stl-scars', 'stl-stance'],
};
const PROGRESS: Record<string, [number, number]> = { 'myrrhane-outskirts': [0, 0], 'road-east': [2, 2], 'ur-sakkar': [4, 4] };
const ARMOR: Record<string, Partial<Record<PathSource, [string, string]>>> = {
  'myrrhane-outskirts': {},
  'road-east': { vael: ['gilded-mail', 'sunlit'], gods: ['guards-cuirass', 'hold'] },
  'ur-sakkar': { vael: ['gilded-mail', 'sunlit'], gods: ['temple-bronze', 'echo'], haros: ['penitents-links', 'bound'] },
};

const VALUES: Record<string, Record<string, number>> = JSON.parse(readFileSync(new URL('./perk-values.json', import.meta.url), 'utf8'));
/** A focused player takes the most valuable gift of their path, otherwise the most valuable one. */
function pick(zoneId: string, offer: string[], fav: PathSource): string {
  const v = (id: string) => VALUES[zoneId]?.[id] ?? 0;
  const own = offer.filter((id) => getPerk(id).source === fav);
  return [...(own.length ? own : offer)].sort((a, b) => v(b) - v(a))[0];
}

function win(zoneId: string, fav: PathSource): number {
  let wins = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const [c, b] = PROGRESS[zoneId];
    const armor = ARMOR[zoneId][fav];
    const state: GameState = {
      ...newGame(0),
      stars: [...CORE.slice(0, c), ...BRANCH[fav].slice(0, b)],
      clearedZones: ['myrrhane-outskirts', 'road-east'],
      seenScenes: ['a2-haros', 'smith-meet'],
      armory: armor ? { forged: { [armor[0]]: armor[1] }, equipped: armor[0], tempers: {} } : { forged: {}, equipped: null, tempers: {} },
    };
    let e = startExpedition(state, zoneId, seed);
    while (e.status === 'ready' || e.status === 'choosing') {
      e = e.status === 'ready' ? fightNextStage(state, e) : choosePerk(state, e, pick(zoneId, e.offer, fav));
    }
    if (e.status === 'won') wins++;
  }
  return (100 * wins) / RUNS;
}


/** Fits each path's lean in a zone so that path wins about TARGET % (log-scale bisection). */
function fitLeans(zoneId: string, paths: PathSource[], rate: (p: PathSource) => number): Record<string, number> {
  const zone = ZONES.find((z) => z.id === zoneId)!;
  const out: Record<string, number> = {};
  for (const p of paths) {
    let lo = Math.log(0.5);
    let hi = Math.log(2.2);
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      zone.lean = { ...out, [p]: Math.exp(mid) };
      if (rate(p) > TARGET) hi = mid;
      else lo = mid;
    }
    out[p] = Math.round(Math.exp((lo + hi) / 2) * 100) / 100;
    zone.lean = { ...out };
  }
  return out;
}

if (process.argv.includes('--lean')) {
  const all: Record<string, Record<string, number>> = {};
  for (const zone of ZONES.filter((z) => z.id in PROGRESS)) {
    const paths: PathSource[] = zone.id === 'ur-sakkar' ? ['vael', 'gods', 'haros', 'wall'] : ['vael', 'gods', 'wall'];
    zone.lean = {};
    all[zone.id] = fitLeans(zone.id, paths, (p) => win(zone.id, p));
    console.log(zone.id.padEnd(20), JSON.stringify(all[zone.id]), paths.map((p) => `${p} ${win(zone.id, p).toFixed(0)}%`).join(' '));
  }
  console.log('LEANS ' + JSON.stringify(all));
  process.exit(0);
}
for (const zone of ZONES.filter((z) => z.id in PROGRESS)) {
  const paths: PathSource[] = zone.id === 'ur-sakkar' ? ['vael', 'gods', 'haros', 'wall'] : ['vael', 'gods', 'wall'];
  let best = { d: 1, avg: 0, rates: [] as number[] };
  for (let d = 0.9; d <= 2.2001; d += 0.04) {
    zone.difficulty = d;
    const rates = paths.map((p) => win(zone.id, p));
    const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
    if (Math.abs(avg - TARGET) < Math.abs(best.avg - TARGET)) best = { d, avg, rates };
  }
  zone.difficulty = best.d;
  console.log(`${zone.id.padEnd(20)} difficulty ${best.d.toFixed(2)}  focused avg ${best.avg.toFixed(0)}%  (${paths.map((p, i) => `${p} ${best.rates[i].toFixed(0)}`).join(', ')})`);
}
