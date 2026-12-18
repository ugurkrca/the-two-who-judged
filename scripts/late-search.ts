// Fits Act 3-5 zone difficulty so focused builds win about TARGET % of runs.
// Each zone is played with the progress a player plausibly has by then: stars, a tempered
// armor and a trained companion. Run: npx vite-node scripts/late-search.ts [--report | --line-hp]
import { readFileSync } from 'node:fs';
import { ZONES, getPerk, getZone } from '../src/sim/content';
import { choosePerk, fightNextStage, startExpedition } from '../src/sim/expedition';
import { newGame } from '../src/sim/state';
import type { GameState, PathSource } from '../src/sim/types';
import { setAutoParry } from '../src/sim/combat';
// a real player parries about half the blows; PARRY=0 measures the game's Auto
setAutoParry(Number(process.env.PARRY ?? 0.5));

const TARGET = Number(process.env.TARGET ?? 65);
const RUNS = 120;
const CORE = ['core-first-light', 'core-hardened', 'core-old-scars', 'core-keen-eye'];
const BRANCH: Record<PathSource, string[]> = {
  vael: ['rad-lumen', 'rad-lingering', 'rad-glare', 'rad-chorus', 'rad-blinding'],
  gods: ['pra-candle', 'pra-psalm', 'pra-veil', 'pra-vespers', 'pra-vigil'],
  haros: ['bur-shackle', 'bur-endure', 'bur-scarred', 'bur-release', 'bur-penitent'],
  wall: ['stl-grip', 'stl-rhythm', 'stl-scars', 'stl-stance', 'stl-unbroken'],
};
// a Burden player beside the Penitent keystone would not train Prayer (its heals are refused): Steel
const SECOND: Record<PathSource, PathSource> = { vael: 'gods', gods: 'vael', haros: 'wall', wall: 'gods' };
const KEYSTONE: Record<PathSource, string> = { vael: 'rad-blinding', gods: 'pra-vigil', haros: 'bur-penitent', wall: 'stl-unbroken' };
const ARMOR: Record<PathSource, [string, string]> = {
  vael: ['gilded-mail', 'sunlit'],
  gods: ['temple-bronze', 'echo'],
  haros: ['penitents-links', 'bound'],
  wall: ['guards-cuirass', 'hold'],
};
/** [own branch stars, second branch stars, temper, companion level, corruption] per zone. */
const PROGRESS: Record<string, [number, number, number, number, number]> = {
  ashes: [5, 0, 2, 2, 20],
  'keepers-hollow': [5, 0, 3, 3, 20],
  'shining-road': [5, 2, 5, 5, 25],
  // the side roads, opened by choices
  'sweepers-sermon': [5, 2, 5, 5, 25],
  'gilded-village': [5, 2, 5, 5, 40],
  'under-seal': [5, 3, 6, 6, 25],
  'wells-stair': [5, 4, 8, 8, 15],
  descent: [5, 4, 8, 8, 15],
  'last-keepers': [5, 4, 8, 8, 55],
  'the-gate': [5, 4, 9, 9, 60],
};
const SCENES = ['smith-meet', 'a1-cult', 'a1-end', 'a2-road', 'a2-haros', 'a2-catastrophe', 'a3-keepers', 'a3-vael', 'a3-ilias'];
const LATE_SCENES = ['a4-road', 'a4-village', 'a4-end', 'f5-haros'];

function companion(zoneId: string, fav: PathSource): string {
  const act4 = !['ashes', 'keepers-hollow'].includes(zoneId);
  if (fav === 'vael') return act4 ? 'sister' : 'spear';
  if (fav === 'gods') return 'archer';
  return 'spear';
}

function stateFor(zoneId: string, fav: PathSource): GameState {
  const [own, second, temper, merc, corruption] = PROGRESS[zoneId];
  const zone = getZone(zoneId);
  const ownStars = BRANCH[fav].slice(0, own).filter((s) => s !== KEYSTONE[fav] || own >= 5);
  const m = companion(zoneId, fav);
  return {
    ...newGame(0),
    corruption,
    path: zone.path ?? null,
    stars: [...CORE, ...ownStars, ...BRANCH[SECOND[fav]].slice(0, second)],
    activeKeystone: own >= 5 ? KEYSTONE[fav] : null,
    // every zone before this one is cleared
    clearedZones: ['myrrhane-outskirts', 'road-east', 'ur-sakkar', ...Object.keys(PROGRESS).slice(0, Object.keys(PROGRESS).indexOf(zoneId))],
    seenScenes: [...SCENES, ...(['ashes', 'keepers-hollow'].includes(zoneId) ? [] : [...LATE_SCENES, 'a4-village'])],
    armory: { forged: { [ARMOR[fav][0]]: ARMOR[fav][1] }, equipped: ARMOR[fav][0], tempers: { [ARMOR[fav][0]]: temper } },
    mercs: { owned: [m], active: m, levels: { [m]: merc } },
    // the choices that open the side roads
    choices: { 'a3-ilias': '(Look away.)', 'a4-village': '(Nod. Let it be done.)' },
  };
}

const VALUES: Record<string, Record<string, number>> = (() => {
  try {
    return JSON.parse(readFileSync(new URL('./perk-values.json', import.meta.url), 'utf8'));
  } catch {
    return {};
  }
})();
function pick(zoneId: string, offer: string[], fav: PathSource): string {
  const v = (id: string) => VALUES[zoneId]?.[id] ?? 0;
  const own = offer.filter((id) => getPerk(id).source === fav);
  return [...(own.length ? own : offer)].sort((a, b) => v(b) - v(a))[0];
}

function win(zoneId: string, fav: PathSource | 'random'): number {
  let wins = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const state = stateFor(zoneId, fav === 'random' ? (['vael', 'gods', 'haros'] as const)[seed % 3] : fav);
    let e = startExpedition(state, zoneId, seed);
    while (e.status === 'ready' || e.status === 'choosing') {
      e =
        e.status === 'ready'
          ? fightNextStage(state, e)
          : choosePerk(state, e, fav === 'random' ? e.offer[seed % e.offer.length] : pick(zoneId, e.offer, fav));
    }
    if (e.status === 'won') wins++;
  }
  return Math.round((100 * wins) / RUNS);
}

const report = process.argv.includes('--report');
const deathsArg = process.argv.indexOf('--deaths');
if (deathsArg > 0) {
  // where a build dies in a zone, and its stats going in
  const [zoneId, fav] = [process.argv[deathsArg + 1], process.argv[deathsArg + 2] as PathSource];
  const zone = getZone(zoneId);
  if (process.argv[deathsArg + 3]) zone.difficulty = Number(process.argv[deathsArg + 3]);
  const deaths: Record<number, number> = {};
  for (let seed = 1; seed <= RUNS; seed++) {
    const state = stateFor(zoneId, fav);
    let e = startExpedition(state, zoneId, seed);
    while (e.status === 'ready' || e.status === 'choosing')
      e = e.status === 'ready' ? fightNextStage(state, e) : choosePerk(state, e, pick(zoneId, e.offer, fav));
    const k = e.status === 'won' ? -1 : e.stageIndex;
    deaths[k] = (deaths[k] ?? 0) + 1;
  }
  console.log(zoneId, fav, 'deaths by stage (-1 = won)', JSON.stringify(deaths));
  process.exit(0);
}
if (process.argv.includes('--keystones')) {
  // does each keystone help its own build? (keystone on vs. the same stars without it)
  for (const fav of ['vael', 'gods', 'haros'] as const) {
    const zoneId = 'keepers-hollow';
    const withK = win(zoneId, fav);
    const orig = stateFor;
    const without = (() => {
      let w = 0;
      for (let seed = 1; seed <= RUNS; seed++) {
        const st = orig(zoneId, fav);
        const s2 = { ...st, stars: st.stars.filter((x) => x !== KEYSTONE[fav]), activeKeystone: null };
        let e = startExpedition(s2, zoneId, seed);
        while (e.status === 'ready' || e.status === 'choosing')
          e = e.status === 'ready' ? fightNextStage(s2, e) : choosePerk(s2, e, pick(zoneId, e.offer, fav));
        if (e.status === 'won') w++;
      }
      return Math.round((100 * w) / RUNS);
    })();
    console.log(`${fav.padEnd(6)} keystone ${withK}%  without ${without}%`);
  }
  process.exit(0);
}
const PATHS: PathSource[] = ['vael', 'gods', 'haros', 'wall'];
if (process.argv.includes('--pace')) {
  // how each path plays, leans off: wins, turns per stage, damage and healing per turn, damage by source
  const zoneId = process.env.ZONE ?? 'descent';
  const zone = getZone(zoneId);
  zone.lean = {};
  for (const fav of PATHS) {
    let wins = 0, rounds = 0, stages = 0, dmg = 0, heal = 0;
    const by: Record<string, number> = {};
    for (let seed = 1; seed <= RUNS; seed++) {
      const state = stateFor(zoneId, fav);
      let e = startExpedition(state, zoneId, seed);
      while (e.status === 'ready' || e.status === 'choosing') {
        if (e.status === 'choosing') { e = choosePerk(state, e, pick(zoneId, e.offer, fav)); continue; }
        e = fightNextStage(state, e);
        stages++;
        rounds += Math.max(0, ...e.lastEvents.map((ev) => ev.round));
        for (const ev of e.lastEvents) {
          const d = 'damage' in ev && ev.type !== 'enemyStrike' ? ev.damage : ev.type === 'prayer' ? ev.smite : 0;
          if (d) {
            const k = ev.type === 'ability' ? ev.ability : ev.type === 'prayer' ? 'prayer smite' : ev.type === 'judgment' && ev.by ? `${ev.by} (light)` : ev.type;
            by[k] = (by[k] ?? 0) + d;
            dmg += d;
          }
          heal += ev.type === 'prayer' ? ev.heal + ev.warded : ev.type === 'mend' || ev.type === 'secondWind' ? ev.heal : ev.type === 'unchain' ? ev.healed : 0;
        }
      }
      if (e.status === 'won') wins++;
    }
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round((100 * v) / dmg)}%`).join(', ');
    console.log(`${fav.padEnd(6)} win ${Math.round((100 * wins) / RUNS)}%  turns/stage ${(rounds / stages).toFixed(1)}  dmg/turn ${(dmg / rounds).toFixed(1)}  heal/turn ${(heal / rounds).toFixed(1)}  | ${top}`);
  }
  process.exit(0);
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
  const ONLY_L = process.env.ZONES?.split(',');
  for (const zoneId of Object.keys(PROGRESS)) {
    if (ONLY_L && !ONLY_L.includes(zoneId)) continue;
    const zone = getZone(zoneId);
    // the fallen road gives no Burden gifts: Burden there is Aren's own training
    const paths = PATHS;
    zone.lean = {};
    all[zoneId] = fitLeans(zoneId, paths, (p) => win(zoneId, p));
    console.log(zoneId.padEnd(15), JSON.stringify(all[zoneId]), paths.map((p) => `${p} ${win(zoneId, p)}%`).join(' '));
  }
  console.log('LEANS ' + JSON.stringify(all));
  process.exit(0);
}

const ONLY = process.env.ZONES?.split(',');
for (const zoneId of Object.keys(PROGRESS)) {
  if (ONLY && !ONLY.includes(zoneId)) continue;
  const zone = getZone(zoneId);
  if (process.argv.includes('--line-hp')) {
    // line fights: fit the zone's foe HP multiplier (line only), leaving `difficulty` (shared with Classic) alone
    let lo = 0.5;
    let hi = 3.5;
    for (let i = 0; i < 7; i++) {
      zone.lineHp = (lo + hi) / 2;
      const avg = PATHS.reduce((s, p) => s + win(zoneId, p), 0) / PATHS.length;
      if (avg > TARGET) lo = zone.lineHp;
      else hi = zone.lineHp;
    }
    zone.lineHp = Math.round(((lo + hi) / 2) * 100) / 100;
    console.log(`LINEHP ${zoneId} ${zone.lineHp}`);
  } else if (!report) {
    let lo = 0.3;
    let hi = 3;
    for (let i = 0; i < 8; i++) {
      zone.difficulty = (lo + hi) / 2;
      const avg = PATHS.reduce((s, p) => s + win(zoneId, p), 0) / PATHS.length;
      if (avg > TARGET) lo = zone.difficulty;
      else hi = zone.difficulty;
    }
    zone.difficulty = Math.round(((lo + hi) / 2) * 100) / 100;
  }
  const cells = [...PATHS, 'random' as const].map((p) => `${p} ${win(zoneId, p)}%`.padEnd(12));
  console.log(`${zoneId.padEnd(15)} difficulty ${zone.difficulty?.toFixed(2)}${zone.lineHp ? ` lineHp ${zone.lineHp}` : ''}  ${cells.join('')}`);
}
