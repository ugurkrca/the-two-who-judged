// Fits siege difficulty so that defenses matter: run with npx vite-node scripts/siege-search.ts
import { getZone } from '../src/sim/content';
import { fightNextStage, startExpedition } from '../src/sim/expedition';
import { newGame } from '../src/sim/state';
import type { GameState } from '../src/sim/types';
import { setAutoParry } from '../src/sim/combat';
// a real player parries about half the blows; PARRY=0 measures the game's Auto
setAutoParry(Number(process.env.PARRY ?? 0.5));

const RUNS = 200;
function rate(state: GameState, zone: string) {
  let w = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    let e = startExpedition(state, zone, seed);
    while (e.status === 'ready') e = fightNextStage(state, e);
    if (e.status === 'won') w++;
  }
  return Math.round((w / RUNS) * 100);
}
const lv = (n: number, archers = false): Record<string, number> => ({
  walls: n,
  towers: n,
  stakes: n,
  bell: Math.min(n, 5),
  ...(archers ? { archers: Math.min(n, 5) } : {}),
});

const early: GameState = { ...newGame(0), clearedZones: ['myrrhane-outskirts'], stars: ['core-first-light'] };
const mid: GameState = {
  ...early,
  clearedZones: ['myrrhane-outskirts', 'road-east', 'ur-sakkar'],
  stars: ['core-first-light', 'core-hardened', 'core-old-scars', 'pra-candle'],
  armory: { forged: { 'guards-cuirass': 'hold' }, equipped: 'guards-cuirass', tempers: {} },
};
const late: GameState = {
  ...mid,
  seenScenes: ['a2-catastrophe', 'a3-keepers'],
  clearedZones: [...mid.clearedZones, 'ashes'],
  stars: ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye', 'pra-candle', 'pra-psalm', 'pra-veil', 'pra-vespers'],
  armory: { forged: { 'guards-cuirass': 'hold' }, equipped: 'guards-cuirass', tempers: { 'guards-cuirass': 2 } },
};

const cases: [string, string, GameState, boolean][] = [
  ['early', 'siege', early, false],
  ['mid', 'siege', mid, false],
  ['ruins', 'siege-ruins', late, true],
];
for (const [label, zoneId, state, archers] of cases) {
  const zone = getZone(zoneId);
  let best = { d: 1, r: [0, 0, 0] };
  for (let d = 0.2; d <= 1.2001; d += 0.05) {
    zone.difficulty = d;
    const r = [0, 2, 4].map((n) => rate({ ...state, defenses: lv(n, archers) }, zoneId));
    // aim: no defenses ~35%, some ~70%, strong ~95%
    const err = Math.abs(r[0] - 35) + Math.abs(r[1] - 70) + Math.abs(r[2] - 95);
    const bestErr = Math.abs(best.r[0] - 35) + Math.abs(best.r[1] - 70) + Math.abs(best.r[2] - 95);
    if (err < bestErr) best = { d, r };
  }
  console.log(`${label.padEnd(6)} ${zoneId.padEnd(12)} difficulty ${best.d.toFixed(2)}  defenses 0/2/4 -> ${best.r.join('% / ')}%`);
}
