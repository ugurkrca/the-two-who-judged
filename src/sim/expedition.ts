import { OATH_ESSENCE, sworn, type OathId } from './oaths';
import { LOADOUT_SLOTS, abilityKit, getAbility } from './abilities';
import { DECK_SIZE, LINE_FOE_HP, startDuel, takeEnemyPhase, takePlayerPhase, type Duel, type DuelAction, type ParryResult } from './duel';
import { chose, storyEffects, storyWhen } from './story';
import { HOLLOW_SOURCES, SILENCE_ESSENCE, deepen, isHollow, silenceEffects, silenceOf, silenceOfferSize } from './silence';
const deepenFields = (state: GameState) => {
  const d = deepen(state);
  return { silence: d.silence, silenceEver: d.silenceEver };
};
import { armorEffects } from './armory';
import { mercEffects } from './mercs';
import { fightStage, type ActivePaths } from './combat';
import { constellationEffects, startingGiftSources } from './constellation';
import { PERKS, STARS, getEnemy, getPerk, getZone } from './content';
import { Rng } from './rng';
import { BASE_STATS, applyEffects } from './stats';
import type { AbilityId, Expedition, GameState, Perk, PathSource, PerkSource, StatEffect, Stats, Zone } from './types';

/** Share of max HP restored at the campfire between stages. */
export const REST_HEAL = 0.2;
/** Share of the zone reward kept on defeat, scaled by stages cleared. */
export const DEFEAT_REWARD_SHARE = 0.5;
export const OFFER_SIZE = 3;
/** How often an offered gift comes blessed, a cursed choice appears, Brennos tempers instead. */
export const BLESSED_CHANCE = 0.12;
export const CURSED_CHANCE = 0.3;
export const BRENNOS_CHANCE = 0.15;
/** Each tempering makes an ability this much stronger for the rest of the expedition. */
export const TEMPER_STEP = 0.25;
/** The hidden gift that carries a cursed choice's price. */
export const CURSE_ID = 'cursed-bargain';

/** Vael's gifts appear most often; duo gifts are rare treats once unlocked. */
const SOURCE_WEIGHT: Record<PerkSource, number> = { vael: 3, gods: 3, haros: 3, wall: 3, duo: 3 };

export type PathCounts = Record<PathSource, number>;

export function pathCounts(perkIds: string[]): PathCounts {
  const counts: PathCounts = { vael: 0, haros: 0, gods: 0, wall: 0 };
  for (const id of new Set(perkIds)) {
    const source = getPerk(id).source;
    if (source !== 'duo') counts[source]++;
  }
  return counts;
}

/**
 * A path grows stronger the more of its gifts Aren carries: one gift wakes the
 * mechanic weakly, two and three make it truly strong. Dabbling in every path
 * gives three weak mechanics; focusing gives one strong one.
 */
export function pathBonusEffects(counts: PathCounts): StatEffect[] {
  const fx: StatEffect[] = [];
  const add = (stat: StatEffect['stat'], value: number) => fx.push({ stat, op: 'add', value });
  // Tier II is a taste; tier III is what a focused run is played for.
  if (counts.vael >= 2) add('radianceThreshold', -1);
  if (counts.vael >= 3) {
    add('radianceThreshold', -2);
    add('judgmentChain', 1);
    add('judgmentMultiplier', 2.5);
  }
  if (counts.haros >= 2) add('startBurden', 4);
  if (counts.haros >= 3) {
    add('unchainStun', 1);
    add('burdenReduction', 0.025);
    add('unchainMultiplier', 0.6);
  }
  // the forgotten gods answer with a blow: Prayer's own damage
  if (counts.gods >= 2) {
    add('firstPrayerInstant', 1);
    add('prayerSmite', 1.5);
  }
  if (counts.gods >= 3) {
    add('prayerSmite', 2.5);
    add('prayerInterval', -2);
    add('prayerWardBonus', 5);
    add('prayerHeal', 0.028);
  }
  // Aren's own: no god's favour, only practice
  if (counts.wall >= 2) {
    add('blockChance', 0.1);
    add('armor', 1);
  }
  if (counts.wall >= 3) {
    add('power', 2);
    add('momentumPerHit', 0.04);
    add('momentumHalf', 1);
    add('secondWind', 0.15);
  }
  return fx;
}

export const PATH_BONUS_TEXT: Record<PathSource, [string, string]> = {
  vael: ['Judgment one mark sooner', 'Judgment three marks sooner, chains to a second enemy, and hits far harder'],
  haros: ['Start each stage with 4 Burden', 'Unchain stuns and hits far harder; Burden blocks much more'],
  gods: ['The first prayer comes at once, and every prayer smites the front enemy through armor (1.5x Power)', 'Prayers come two rounds sooner, smite far harder, heal more and grant 5 Ward'],
  wall: ['+10% block chance and +1 Armor', '+2 Power; momentum builds faster and being hurt only halves it; a stronger second wind'],
};

export interface Hero {
  stats: Stats;
  paths: ActivePaths;
  counts: PathCounts;
}

/**
 * The path Aren walks: the branch of the Constellation he has lit most (his build),
 * or, while no branch leads, the one most of his gifts come from. Null on a tie.
 */
export function walkedPath(state: GameState, counts: PathCounts): PathSource | null {
  const sources: PathSource[] = ['vael', 'gods', 'haros', 'wall'];
  const by = (score: (s: PathSource) => number) => {
    const top = Math.max(...sources.map(score));
    const leaders = sources.filter((s) => score(s) === top);
    return top > 0 && leaders.length === 1 ? leaders[0] : null;
  };
  return by((s) => branchStars(state, s)) ?? by((s) => counts[s]);
}

/** The zone's lean for the walked path, on Power and Max HP. */
function leanEffects(state: GameState, counts: PathCounts, zone?: Zone): StatEffect[] {
  const path = walkedPath(state, counts);
  const k = path ? zone?.lean?.[path] : undefined;
  if (!k || k === 1) return [];
  return [
    { stat: 'power', op: 'mult', value: k },
    { stat: 'maxHp', op: 'mult', value: k },
  ];
}

export function buildHero(state: GameState, perkIds: string[], zone?: Zone): Hero {
  const counts = pathCounts(perkIds);
  // where a path gives no gifts (Haros on the fallen road), Aren's own training keeps it alive
  const trained = (source: PathSource) =>
    !!zone && !zone.siege && !zone.perkSources.includes(source) && branchStars(state, source) >= OWN_PATH_STARS;
  const stats = applyEffects(BASE_STATS, [
    ...storyEffects(state),
    ...silenceEffects(state),
    ...mercEffects(state),
    ...constellationEffects(state, !!zone && isLineFight(state, zone.id)),
    ...armorEffects(state),
    ...giftEffects(perkIds),
    ...pathBonusEffects(counts),
    ...(zone?.unchainResist ? [{ stat: 'unchainMultiplier' as const, op: 'mult' as const, value: 1 - zone.unchainResist }] : []),
    ...leanEffects(state, counts, zone),
  ]);
  return {
    stats,
    counts,
    paths: {
      radiance: counts.vael > 0 || trained('vael'),
      burden: counts.haros > 0 || trained('haros'),
      prayer: counts.gods > 0 || trained('gods'),
    },
  };
}

/** The most levels one gift can reach. */
export const MAX_GIFT_LEVEL = 3;
/** Each level past the first adds this much of a gift's good effect (its cost stays the same). */
export const LEVEL_STEP = 0.5;

/** A gift's level: how many times it is carried. */
export const giftLevel = (perkIds: string[], id: string) => perkIds.filter((x) => x === id).length;

/** Every gift's effects, its good part scaled by its level. */
export function giftEffects(perkIds: string[]): StatEffect[] {
  const fx: StatEffect[] = [];
  for (const id of new Set(perkIds)) {
    const k = 1 + LEVEL_STEP * (giftLevel(perkIds, id) - 1);
    for (const e of getPerk(id).effects) {
      if (e.drawback || k === 1) fx.push(e);
      else fx.push({ ...e, value: e.op === 'add' ? e.value * k : 1 + (e.value - 1) * k });
    }
  }
  return fx;
}

/** Constellation stars a path needs before it works without its giver's gifts. */
export const OWN_PATH_STARS = 2;
const BRANCH_OF: Record<PathSource, string> = { vael: 'radiance', haros: 'burden', gods: 'prayer', wall: 'steel' };
export const branchStars = (state: GameState, source: PathSource) =>
  STARS.filter((s) => s.branch === BRANCH_OF[source] && state.stars.includes(s.id)).length;

/** Convenience for the UI: just the stats. */
export const heroStats = (state: GameState, perkIds: string[]) => buildHero(state, perkIds).stats;

export function isZoneUnlocked(state: GameState, zone: Zone): boolean {
  if (zone.requires && !state.clearedZones.includes(zone.requires)) return false;
  if (zone.requiresScene && !state.seenScenes.includes(zone.requiresScene)) return false;
  if (zone.path && state.path !== zone.path) return false;
  if (zone.requiresStory && !storyWhen(state, zone.requiresStory)) return false;
  return true;
}

/** A zone shows on the hub once it is open, or if it is the next step of the story. */
export function isZoneVisible(state: GameState, zone: Zone): boolean {
  if (zone.siege) return false;
  if (zone.path && state.path !== zone.path) return false;
  // a side road shows only once it is open
  if (zone.side) return isZoneUnlocked(state, zone);
  return isZoneUnlocked(state, zone) || !zone.requiresScene || state.seenScenes.includes(zone.requiresScene);
}

function offerablePerks(zone: Zone, owned: string[], sources?: PathSource[], kit?: string[], allow?: (when: string) => boolean, line = true): Perk[] {
  const counts = pathCounts(owned);
  return PERKS.filter((p) => {
    if (p.hidden) return false;
    if (p.lineOnly && !line) return false;
    if (p.requiresStory && !(allow?.(p.requiresStory) ?? false)) return false;
    // a gift already carried can come again to level up, up to the most levels
    if (giftLevel(owned, p.id) >= MAX_GIFT_LEVEL) return false;
    // an ability's gift only while that ability is carried
    if (p.ability && !(kit ?? []).includes(p.ability)) return false;
    if (p.source === 'duo') {
      if (sources) return false;
      const mechanics = new Set(owned.map((id) => getPerk(id).mechanic).filter(Boolean));
      return (
        (p.requires ?? []).every((s) => counts[s] > 0 && zone.perkSources.includes(s)) &&
        (p.needs ?? []).every((m) => mechanics.has(m))
      );
    }
    if (sources) return sources.includes(p.source) && zone.perkSources.includes(p.source);
    return zone.perkSources.includes(p.source);
  });
}

export function rollPerkOffer(
  zone: Zone,
  owned: string[],
  rng: Rng,
  count = OFFER_SIZE,
  sources?: PathSource[],
  _unused = 0,
  kit?: string[],
  /** What Aren chose: unlocks story gifts and leans the weights. */
  story?: Pick<GameState, 'choices' | 'seenScenes'> & { lineCombat?: boolean },
): string[] {
  const pool = offerablePerks(zone, owned, sources, kit, story ? (w) => storyWhen(story, w) : undefined, story?.lineCombat !== false);
  const lean = (s: PerkSource) =>
    !story
      ? 1
      : s === 'vael'
        ? chose(story, 'vaelAsked') ? 1.25 : 1
        : s === 'haros'
          ? (chose(story, 'vaelLeft') ? 1.25 : 1) * (chose(story, 'cultSpared') ? 1.15 : 1)
          : 1;
  const picked: string[] = [];
  const weight = (s: PerkSource) => SOURCE_WEIGHT[s] * lean(s);
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((sum, p) => sum + weight(p.source), 0);
    let roll = rng.next() * total;
    let index = 0;
    for (; index < pool.length - 1; index++) {
      roll -= weight(pool[index].source);
      if (roll < 0) break;
    }
    const chosen = pool[index];
    picked.push(chosen.id);
    pool.splice(index, 1);
    // at most one ability gift per offer, so stat gifts still show up
    if (chosen.ability) for (let i = pool.length - 1; i >= 0; i--) if (pool[i].ability) pool.splice(i, 1);
  }
  return picked;
}

/** What an offering at the shrine costs before this road (a quarter of what the road pays). */
export const offeringCost = (zoneId: string) => Math.max(15, Math.round(getZone(zoneId).essenceReward * 0.25));

/**
 * `offering`: Essence left at the shrine (the caller pays offeringCost) buys a first
 * gift from that path before the road, in place of the stars' starting gift.
 */
export function startExpedition(state: GameState, zoneId: string, seed: number, offering?: PathSource, oaths: OathId[] = []): Expedition {
  const zone = getZone(zoneId);
  if (!isZoneUnlocked(state, zone)) throw new Error(`Zone is locked: ${zoneId}`);
  const rng = new Rng(seed);
  const exp: Expedition = {
    zoneId,
    stageIndex: 0,
    heroHp: buildHero(state, state.trader?.pending ? [state.trader.pending] : [], zone).stats.maxHp,
    // a gift bought from the thief rides along
    perkIds: state.trader?.pending ? [state.trader.pending] : [],
    offer: [],
    offerAdvances: true,
    status: 'ready',
    log: [`Aren sets out for ${zone.name}.`, ...(state.trader?.pending ? [`The thief's gift rides along: ${getPerk(state.trader.pending).name}.`] : [])],
    rngState: rng.state,
    lastEvents: [],
    abilityCooldown: 0,
    lastWave: [],
    ...(oaths.length ? { oaths: [...new Set(oaths)] } : {}),
    // a blade Brennos tempered at the forge before the road
    tempers: state.forgeTemper && abilityKit(state).some((a) => a.id === state.forgeTemper) ? { [state.forgeTemper]: 1 } : undefined,
  };
  // A well-lit branch of the Constellation grants a starting gift from its path; an offering chooses the path.
  const sources = offering && zone.perkSources.includes(offering) ? [offering] : startingGiftSources(state).filter((s) => zone.perkSources.includes(s));
  if (sources.length) {
    const offer = rollPerkOffer(zone, [], rng, OFFER_SIZE, sources, 0, abilityKit(state, isLineFight(state) ? DECK_SIZE : LOADOUT_SLOTS).map((a) => a.id), state);
    if (offer.length) {
      return { ...exp, offer, offerAdvances: false, status: 'choosing', rngState: rng.state, log: [...exp.log, 'The stars offer a gift before the road.'] };
    }
  }
  return exp;
}

interface StageSetup {
  zone: Zone;
  endless: boolean;
  total: number;
  isBoss: boolean;
  hero: Hero;
  enemies: import('./types').Enemy[];
  wave: string[];
  rng: Rng;
}

/** Draws the stage's enemies (consuming the expedition's random state). */
function setupStage(state: GameState, exp: Expedition): StageSetup {
  const zone = getZone(exp.zoneId);
  const endless = !!zone.endless;
  const total = endless ? Infinity : zone.stages.length;
  const isBoss = endless ? (exp.stageIndex + 1) % 5 === 0 : exp.stageIndex === total - 1;
  const rng = new Rng(exp.rngState);
  const hero = buildHero(state, exp.perkIds, zone);
  // each New Game+ cycle makes enemies 25% stronger; the Long Night grows with every wave
  const siegeScale = endless ? 1 + 0.16 * exp.stageIndex + 0.003 * exp.stageIndex ** 2 : 1;
  const d = (zone.difficulty ?? 1) * (1 + 0.25 * (state.newGamePlus ?? 0)) * siegeScale;
  // a Long Night wave is drawn from its pool: 2 to 4 attackers, each a little stronger or weaker
  const poolFor = () => (endless ? zone.stages[Math.min(zone.stages.length - 1, Math.floor(exp.stageIndex / 6))] : zone.stages[exp.stageIndex]);
  const wave =
    endless && isBoss
      ? [{ id: zone.bosses![Math.floor(exp.stageIndex / 5) % zone.bosses!.length], mult: 1 }]
      : zone.siege
        ? Array.from({ length: 2 + rng.int(3) }, () => {
            const pool = poolFor();
            return { id: pool[rng.int(pool.length)], mult: 0.85 + rng.next() * 0.3 };
          })
        : ((isLineFight(state, zone.id) && zone.lineStages) || zone.stages)[exp.stageIndex].map((id) => ({ id, mult: 1 }));
  const enemies = wave.map(({ id, mult }) => {
    const e = getEnemy(id);
    const m = d * mult;
    // line fights: Aren acts twice a round, so foes are sturdier
    const hpM = m * (sworn(exp.oaths, 'bone') ? 1.25 : 1) * (isLineFight(state, zone.id) ? (zone.lineHp ?? LINE_FOE_HP) : 1);
    const dmgM = m * (sworn(exp.oaths, 'iron') ? 1.25 : 1);
    return hpM === 1 && dmgM === 1 ? e : { ...e, maxHp: Math.round(e.maxHp * hpM), damage: Math.round(e.damage * dmgM) };
  });
  return { zone, endless, total, isBoss, hero, enemies, wave: wave.map((w) => w.id), rng };
}

/** After the last blow of a stage: defeat, victory, or rest and a gift. */
function concludeStage(
  state: GameState,
  exp: Expedition,
  info: { zone: Zone; endless: boolean; total: number; isBoss: boolean; hero: Hero },
  result: { won: boolean; heroHp: number; log: string[] },
  rng: Rng,
  lastEvents: import('./types').CombatEvent[],
): Expedition {
  const { zone, endless, total, isBoss, hero } = info;
  const header = endless ? `-- Wave ${exp.stageIndex + 1}${isBoss ? ' (boss)' : ''} --` : `-- Stage ${exp.stageIndex + 1}/${total}${isBoss ? ' (boss)' : ''} --`;
  const log = [...exp.log, header, ...result.log];
  const base: Expedition = { ...exp, duel: null, rngState: rng.state, lastEvents, abilityCooldown: 0 };

  if (!result.won) {
    return { ...base, heroHp: 0, status: 'lost', log: [...log, 'Aren falls. The Silence closes in.'] };
  }
  if (isBoss && !endless) {
    return { ...base, heroHp: result.heroHp, stageIndex: total, status: 'won', log: [...log, `${zone.name} is quiet again. For now.`] };
  }
  const rested = sworn(exp.oaths, 'bowl') ? result.heroHp : Math.min(hero.stats.maxHp, result.heroHp + Math.round(hero.stats.maxHp * REST_HEAL));
  // the Silence thins the gifts (and so does an oath); a Hollow is offered only Steel and Haros
  const size = Math.min(silenceOfferSize(state, OFFER_SIZE), sworn(exp.oaths, 'few') ? 2 : OFFER_SIZE);
  // in the Long Night a gift comes every third wave
  const giftWave = !endless || exp.stageIndex % 3 === 2;
  // Brennos at the fire: sometimes, instead of a gift, he tempers one of Aren's abilities
  const kitIds = abilityKit(state).map((a) => a.id);
  if (giftWave && kitIds.length && state.seenScenes.includes('smith-meet') && exp.stageIndex > 0 && rng.next() < BRENNOS_CHANCE) {
    return {
      ...base,
      heroHp: rested,
      offer: [],
      temperOffer: kitIds,
      offerAdvances: true,
      status: 'choosing',
      log: [...log, 'Brennos sits down by the fire and holds out his hand for a blade.'],
      rngState: rng.state,
    };
  }
  const hollowSources = isHollow(state) ? HOLLOW_SOURCES.filter((s) => zone.perkSources.includes(s)) : undefined;
  const offer = giftWave ? rollPerkOffer(zone, exp.perkIds, rng, size, hollowSources, 0, kitIds, state) : [];
  if (offer.length === 0) {
    return { ...base, status: 'ready', heroHp: rested, stageIndex: exp.stageIndex + 1, log, rngState: rng.state };
  }
  // some gifts come blessed (two levels at once)
  const blessed = offer.filter((id) => getPerk(id).source !== 'duo' && rng.next() < BLESSED_CHANCE);
  // once an expedition, one gift may come cursed: three levels at once, for a price
  let cursed: string | null = null;
  if (!exp.cursedSeen && exp.stageIndex > 0 && rng.next() < CURSED_CHANCE) {
    const plain = offer.filter((id) => getPerk(id).source !== 'duo' && !blessed.includes(id));
    if (plain.length) cursed = plain[rng.int(plain.length)];
  }
  return {
    ...base,
    heroHp: rested,
    offer,
    blessed,
    cursed,
    cursedSeen: exp.cursedSeen || cursed !== null,
    offerAdvances: true,
    status: 'choosing',
    log: [...log, 'Aren rests by the fire. Something offers a gift.'],
    rngState: rng.state,
  };
}

/**
 * Line fights are the game: a drawn hand, two actions a round, foes that act by rank.
 * `lineCombat: false` (Settings → Classic combat) brings back the old fights. Zones
 * without `lineStages` keep their usual packs. `zoneId` is kept for a per-zone rule later.
 */
export const isLineFight = (state: GameState, _zoneId?: string) => state.lineCombat !== false;

/** The kit for this expedition: Brennos's tempering on top of mastery (a whole deck in line fights). */
export function temperedKit(state: GameState, exp: Expedition) {
  return abilityKit(state, isLineFight(state, exp.zoneId) ? DECK_SIZE : LOADOUT_SLOTS).map((a) => ({ ...a, mastery: a.mastery * (1 + TEMPER_STEP * (exp.tempers?.[a.id] ?? 0)) }));
}

/** Fights the next stage to the end with the automatic player (the Long Night, tests, balance tools). */
export function fightNextStage(state: GameState, exp: Expedition): Expedition {
  if (exp.status !== 'ready') throw new Error(`Cannot fight while ${exp.status}`);
  const setup = setupStage(state, exp);
  const result = fightStage(setup.hero.stats, exp.heroHp, setup.enemies, setup.rng, setup.hero.paths, temperedKit(state, exp), {
    line: isLineFight(state, exp.zoneId),
  });
  return concludeStage(state, { ...exp, lastWave: setup.wave }, setup, result, setup.rng, result.events);
}

/** Brings the next stage's enemies onto the field; the player then acts turn by turn. */
export function beginStage(state: GameState, exp: Expedition): Expedition {
  if (exp.status !== 'ready') throw new Error(`Cannot fight while ${exp.status}`);
  const setup = setupStage(state, exp);
  const { duel, events } = startDuel(setup.hero.stats, exp.heroHp, setup.enemies, setup.rng.state, setup.hero.paths, temperedKit(state, exp), {
    line: isLineFight(state, exp.zoneId),
  });
  return { ...exp, status: 'fighting', duel, lastEvents: events, lastWave: setup.wave };
}

/** After a half-round: carry on, or conclude the stage if the fight is decided. */
function afterHalf(state: GameState, exp: Expedition, duel: Duel, events: import('./types').CombatEvent[]): Expedition {
  if (!duel.over) return { ...exp, duel, lastEvents: events };
  const zone = getZone(exp.zoneId);
  const hero = buildHero(state, exp.perkIds, zone);
  const endless = !!zone.endless;
  const total = endless ? Infinity : zone.stages.length;
  const isBoss = endless ? (exp.stageIndex + 1) % 5 === 0 : exp.stageIndex === total - 1;
  return concludeStage(
    state,
    exp,
    { zone, endless, total, isBoss, hero },
    { won: duel.over === 'won', heroHp: duel.over === 'won' ? duel.hp : 0, log: duel.log },
    new Rng(duel.rngState),
    events,
  );
}

/** Aren's move (and the field's answer). The enemies then act in enemyTurn. */
export function actInStage(state: GameState, exp: Expedition, action: DuelAction): Expedition {
  if (exp.status !== 'fighting' || !exp.duel) throw new Error(`Cannot act while ${exp.status}`);
  const hero = buildHero(state, exp.perkIds, getZone(exp.zoneId));
  const { duel, events } = takePlayerPhase(exp.duel, hero.stats, hero.paths, action);
  return afterHalf(state, exp, duel, events);
}

/** The enemies' half of the round; `parry`: how the player met the blow (each blow, in line fights). */
export function enemyTurn(state: GameState, exp: Expedition, parry: ParryResult | ParryResult[]): Expedition {
  if (exp.status !== 'fighting' || !exp.duel) throw new Error(`Cannot act while ${exp.status}`);
  const hero = buildHero(state, exp.perkIds, getZone(exp.zoneId));
  const { duel, events } = takeEnemyPhase(exp.duel, hero.stats, hero.paths, parry);
  return afterHalf(state, exp, duel, events);
}

/**
 * The Long Night: between waves Aren may withdraw behind the walls and keep what he
 * has earned. (Endless zones are never won, so 'won' here means "withdrew alive".)
 */
export function withdrawExpedition(exp: Expedition): Expedition | null {
  if (!getZone(exp.zoneId).endless || exp.status !== 'ready' || exp.stageIndex === 0) return null;
  return { ...exp, status: 'won', log: [...exp.log, `Aren withdraws behind the walls after ${exp.stageIndex} waves.`] };
}

/** Re-rolling a gift offer: 20 Essence, doubling with each re-roll in the same expedition. */
export const rerollCost = (exp: Expedition) => 20 * 2 ** (exp.rerolls ?? 0);

/** Pays Essence for a fresh gift offer at the fire. Null if there is no gift offer, or not enough Essence. */
export function rerollOffer(state: GameState, exp: Expedition): { state: GameState; exp: Expedition } | null {
  const cost = rerollCost(exp);
  if (exp.status !== 'choosing' || !exp.offer.length || exp.temperOffer?.length || state.essence < cost) return null;
  const zone = getZone(exp.zoneId);
  const rng = new Rng(exp.rngState);
  // the offer before the road keeps to its path(s); one at the fire draws as the fire does
  const sources = !exp.offerAdvances
    ? [...new Set(exp.offer.map((id) => getPerk(id).source).filter((s): s is PathSource => s !== 'duo'))]
    : isHollow(state)
      ? HOLLOW_SOURCES.filter((s) => zone.perkSources.includes(s))
      : undefined;
  const offer = rollPerkOffer(zone, exp.perkIds, rng, exp.offer.length, sources, 0, abilityKit(state, isLineFight(state) ? DECK_SIZE : LOADOUT_SLOTS).map((a) => a.id), state);
  if (!offer.length) return null;
  const blessed = offer.filter((id) => getPerk(id).source !== 'duo' && rng.next() < BLESSED_CHANCE);
  return {
    state: { ...state, essence: state.essence - cost },
    exp: { ...exp, offer, blessed, cursed: null, rerolls: (exp.rerolls ?? 0) + 1, rngState: rng.state },
  };
}

/** Brennos tempers one of the abilities Aren carries. */
export function chooseTemper(exp: Expedition, id: AbilityId): Expedition {
  if (exp.status !== 'choosing' || !exp.temperOffer?.includes(id)) throw new Error(`Cannot temper ${id}`);
  return {
    ...exp,
    temperOffer: [],
    tempers: { ...(exp.tempers ?? {}), [id]: (exp.tempers?.[id] ?? 0) + 1 },
    status: 'ready',
    stageIndex: exp.stageIndex + (exp.offerAdvances ? 1 : 0),
    offerAdvances: true,
    log: [...exp.log, `Brennos tempers ${getAbility(id).name}.`],
  };
}

export function choosePerk(state: GameState, exp: Expedition, perkId: string): Expedition {
  if (exp.status !== 'choosing') throw new Error(`Cannot choose a perk while ${exp.status}`);
  // Brennos's offer (the automatic tools pick from the gift list; give them the first blade)
  if (exp.temperOffer?.length) return chooseTemper(exp, (exp.temperOffer as string[]).includes(perkId) ? (perkId as AbilityId) : exp.temperOffer[0]);
  if (!exp.offer.includes(perkId)) throw new Error(`Perk not offered: ${perkId}`);
  const perk = getPerk(perkId);
  // a blessed gift comes at two levels, a cursed one at three and brings its curse
  const times = exp.cursed === perkId ? 3 : exp.blessed?.includes(perkId) ? 2 : 1;
  const room = MAX_GIFT_LEVEL - giftLevel(exp.perkIds, perkId);
  const perkIds = [...exp.perkIds, ...Array(Math.max(1, Math.min(times, room))).fill(perkId), ...(exp.cursed === perkId ? [CURSE_ID] : [])];
  // Max HP gains apply to current HP too, so a health gift is not wasted mid-run.
  const gained = buildHero(state, perkIds).stats.maxHp - buildHero(state, exp.perkIds).stats.maxHp;
  return {
    ...exp,
    perkIds,
    heroHp: exp.heroHp + Math.max(0, gained),
    offer: [],
    blessed: [],
    cursed: null,
    status: 'ready',
    stageIndex: exp.stageIndex + (exp.offerAdvances ? 1 : 0),
    offerAdvances: true,
    log: [...exp.log, `Aren accepts ${perk.name}.`],
  };
}

export interface ExpeditionOutcome {
  state: GameState;
  essence: number;
  /** Starlight from stages cleared for the first time. */
  starlight: number;
}

/** Applies the rewards: Essence, Starlight, cleared zones. */
export function finishExpedition(state: GameState, exp: Expedition, now: number): ExpeditionOutcome {
  if (exp.status !== 'won' && exp.status !== 'lost') {
    throw new Error(`Expedition is not over: ${exp.status}`);
  }
  const zone = getZone(exp.zoneId);
  const won = exp.status === 'won';
  const cycle = 1 + 0.25 * (state.newGamePlus ?? 0);
  // the Long Night pays per wave survived, more for every wave beyond the last
  const waves = exp.stageIndex;
  const base = zone.endless
    ? zone.essenceReward * waves + waves * waves
    : won
      ? zone.essenceReward
      : (zone.essenceReward * DEFEAT_REWARD_SHARE * exp.stageIndex) / zone.stages.length;
  // carrying the Silence pays: each step, a little more Essence
  const essence = Math.round(base * cycle * (1 + SILENCE_ESSENCE * silenceOf(state)) * (1 + OATH_ESSENCE * (exp.oaths?.length ?? 0)));
  const clearedZones =
    won && !zone.siege && !state.clearedZones.includes(zone.id) ? [...state.clearedZones, zone.id] : state.clearedZones;
  // Starlight: one for every stage of the story cleared for the first time (this cycle)
  const reached = zone.endless ? 0 : won ? zone.stages.length : exp.stageIndex;
  const before = state.stagesCleared?.[zone.id] ?? 0;
  const starlight = Math.max(0, reached - before);

  return {
    essence,
    starlight,
    state: {
      ...state,
      essence: state.essence + essence,
      starlight: (state.starlight ?? 0) + starlight,
      stagesCleared: starlight ? { ...(state.stagesCleared ?? {}), [zone.id]: reached } : (state.stagesCleared ?? {}),
      clearedZones,
      lastSeen: now,
      longNight: zone.endless ? { best: Math.max(state.longNight.best, waves) } : state.longNight,
      // a death on the road leaves a step of the Silence (the Long Night is a trial: it always ends in a fall)
      ...(won || zone.endless ? {} : deepenFields(state)),
    },
  };
}
