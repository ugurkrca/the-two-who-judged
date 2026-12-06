// How far different players get in the Long Night: npx vite-node scripts/long-night-search.ts [difficulty]
import { getZone } from '../src/sim/content';
import { choosePerk, fightNextStage, startExpedition } from '../src/sim/expedition';
import { newGame } from '../src/sim/state';
import type { GameState } from '../src/sim/types';

const zone = getZone('long-night');
if (process.argv[2]) zone.difficulty = Number(process.argv[2]);
function waves(state: GameState) {
  const out: number[] = [];
  for (let seed = 1; seed <= 60; seed++) {
    let e = startExpedition(state, 'long-night', seed);
    for (let g = 0; g < 400 && (e.status === 'ready' || e.status === 'choosing'); g++)
      e = e.status === 'choosing' ? choosePerk(state, e, e.offer[0]) : fightNextStage(state, e);
    out.push(e.stageIndex);
  }
  out.sort((a, b) => a - b);
  return `median ${out[30]}  (10%: ${out[6]}, 90%: ${out[54]})`;
}
const lv = (n: number) => ({ walls: n, towers: n, stakes: n, bell: Math.min(n, 5) });
const fresh: GameState = { ...newGame(0), clearedZones: ['myrrhane-outskirts'], stars: ['core-first-light'] };
const mid: GameState = {
  ...fresh,
  clearedZones: ['myrrhane-outskirts', 'road-east', 'ur-sakkar'],
  stars: ['core-first-light', 'core-hardened', 'core-old-scars', 'pra-candle'],
  armory: { forged: { 'guards-cuirass': 'hold' }, equipped: 'guards-cuirass', tempers: {} },
  defenses: lv(2),
};
const late: GameState = {
  ...mid,
  seenScenes: ['a2-catastrophe', 'a3-keepers'],
  clearedZones: [...mid.clearedZones, 'ashes', 'keepers-hollow'],
  stars: ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye', 'pra-candle', 'pra-psalm', 'pra-veil', 'pra-vespers'],
  armory: { forged: { 'guards-cuirass': 'hold' }, equipped: 'guards-cuirass', tempers: { 'guards-cuirass': 4 } },
  defenses: { ...lv(4), archers: 3 },
  mercs: { owned: ['spear'], active: 'spear', levels: { spear: 4 } },
};
console.log('fresh', waves(fresh));
console.log('mid  ', waves(mid));
console.log('late ', waves(late));
