// Measures how much each gift is worth: runs every zone with Aren starting with that
// gift (then picking at random) and compares the win rate with the no-gift baseline.
// Run: npx vite-node scripts/perk-values.ts [runs]   -> writes scripts/perk-values.json
import { writeFileSync } from 'node:fs';
import { PERKS, ZONES } from '../src/sim/content';
import { choosePerk, fightNextStage, startExpedition } from '../src/sim/expedition';
import { Rng } from '../src/sim/rng';
import { newGame } from '../src/sim/state';
import type { GameState } from '../src/sim/types';
import { setAutoParry } from '../src/sim/combat';
setAutoParry(Number(process.env.PARRY ?? 0.4));

const RUNS = Number(process.argv[2] ?? 250);
const CORE = ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye'];
const PROGRESS: Record<string, number> = { 'myrrhane-outskirts': 0, 'road-east': 2, 'ur-sakkar': 4 };

function stateFor(zoneId: string): GameState {
  return {
    ...newGame(0),
    stars: CORE.slice(0, PROGRESS[zoneId]),
    clearedZones: ['myrrhane-outskirts', 'road-east'],
    seenScenes: ['a2-haros'],
    armory: zoneId === 'myrrhane-outskirts' ? { forged: {}, equipped: null, tempers: {} } : { forged: { 'guards-cuirass': 'hold' }, equipped: 'guards-cuirass', tempers: {} },
  };
}

function winRate(zoneId: string, start: string | null): number {
  const state = stateFor(zoneId);
  let wins = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const pick = new Rng(seed * 31);
    let e = startExpedition(state, zoneId, seed);
    if (start) e = { ...e, perkIds: [start] };
    while (e.status === 'ready' || e.status === 'choosing') {
      e = e.status === 'ready' ? fightNextStage(state, e) : choosePerk(state, e, e.offer[pick.int(e.offer.length)]);
    }
    if (e.status === 'won') wins++;
  }
  return (100 * wins) / RUNS;
}

const out: Record<string, Record<string, number>> = {};
for (const zone of ZONES) {
  // only zones this script's starting state can enter (Acts 1-2); later acts are tuned by late-search
  let base: number;
  try {
    base = winRate(zone.id, null);
  } catch {
    continue;
  }
  out[zone.id] = {};
  const rows: [string, number][] = [];
  for (const p of PERKS) {
    if (p.source === 'duo' || !zone.perkSources.includes(p.source)) continue;
    const delta = winRate(zone.id, p.id) - base;
    out[zone.id][p.id] = delta;
    rows.push([`${p.source.padEnd(5)} ${p.id}`, delta]);
  }
  rows.sort((a, b) => b[1] - a[1]);
  console.log(`\n${zone.id} (baseline ${base.toFixed(0)}%)`);
  for (const [name, d] of rows) console.log(`  ${d >= 0 ? '+' : ''}${d.toFixed(1).padStart(5)}  ${name}`);
}
writeFileSync(new URL('./perk-values.json', import.meta.url), JSON.stringify(out, null, 2));
