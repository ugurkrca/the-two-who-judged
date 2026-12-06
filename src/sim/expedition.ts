import { equippedAbility } from './abilities';
import { armorEffects, equippedArmor } from './armory';
import { fightStage, type ActivePaths } from './combat';
import { constellationEffects, startingGiftSources } from './constellation';
import { PERKS, getEnemy, getPerk, getZone } from './content';
import { Rng } from './rng';
import { BASE_STATS, applyEffects } from './stats';
import type { Expedition, GameState, Perk, PathSource, PerkSource, StatEffect, Stats, Zone } from './types';

/** Share of max HP restored at the campfire between stages. */
export const REST_HEAL = 0.2;
/** Share of the zone reward kept on defeat, scaled by stages cleared. */
export const DEFEAT_REWARD_SHARE = 0.5;
export const OFFER_SIZE = 3;

/** Vael's gifts appear most often; duo gifts are rare treats once unlocked. */
const SOURCE_WEIGHT: Record<PerkSource, number> = { vael: 3, gods: 3, haros: 3, duo: 2 };

export type PathCounts = Record<PathSource, number>;

export function pathCounts(perkIds: string[]): PathCounts {
  const counts: PathCounts = { vael: 0, haros: 0, gods: 0 };
  for (const id of perkIds) {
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
  if (counts.vael >= 2) {
    add('radianceThreshold', -1);
    add('judgmentMultiplier', 1);
  }
  if (counts.vael >= 3) {
    add('radianceThreshold', -2);
    add('judgmentChain', 1);
    add('judgmentMultiplier', 1.5);
  }
  if (counts.haros >= 2) {
    add('startBurden', 5);
    add('burdenReduction', 0.015);
    add('unchainMultiplier', 0.4);
  }
  if (counts.haros >= 3) {
    add('unchainStun', 1);
    add('burdenReduction', 0.01);
    add('unchainMultiplier', 0.15);
  }
  if (counts.gods >= 2) {
    add('firstPrayerInstant', 1);
    add('prayerInterval', -1);
    add('prayerHeal', 0.015);
  }
  if (counts.gods >= 3) {
    add('prayerInterval', -1);
    add('prayerWardBonus', 5);
    add('prayerHeal', 0.01);
  }
  return fx;
}

export const PATH_BONUS_TEXT: Record<PathSource, [string, string]> = {
  vael: ['Judgment one mark sooner and 1x stronger', 'Judgment three marks sooner, chains, and hits far harder'],
  haros: ['Start with 5 Burden; Burden blocks more; Unchain hits harder', 'Unchain stuns; Burden blocks and hits harder still'],
  gods: ['First prayer at once; prayers come faster and heal more', 'Prayers come faster still, grant 5 Ward and heal more'],
};

export interface Hero {
  stats: Stats;
  paths: ActivePaths;
  counts: PathCounts;
}

export function buildHero(state: GameState, perkIds: string[]): Hero {
  const counts = pathCounts(perkIds);
  const stats = applyEffects(BASE_STATS, [
    ...constellationEffects(state),
    ...armorEffects(state),
    ...perkIds.flatMap((id) => getPerk(id).effects),
    ...pathBonusEffects(counts),
  ]);
  return { stats, counts, paths: { radiance: counts.vael > 0, burden: counts.haros > 0, prayer: counts.gods > 0 } };
}

/** Convenience for the UI: just the stats. */
export const heroStats = (state: GameState, perkIds: string[]) => buildHero(state, perkIds).stats;

export function isZoneUnlocked(state: GameState, zone: Zone): boolean {
  return !zone.requires || state.clearedZones.includes(zone.requires);
}

function offerablePerks(zone: Zone, owned: string[], sources?: PathSource[]): Perk[] {
  const counts = pathCounts(owned);
  return PERKS.filter((p) => {
    if (owned.includes(p.id)) return false;
    if (p.source === 'duo') {
      if (sources) return false;
      return (p.requires ?? []).every((s) => counts[s] > 0 && zone.perkSources.includes(s));
    }
    if (sources) return sources.includes(p.source) && zone.perkSources.includes(p.source);
    return zone.perkSources.includes(p.source);
  });
}

export function rollPerkOffer(zone: Zone, owned: string[], rng: Rng, count = OFFER_SIZE, sources?: PathSource[]): string[] {
  const pool = offerablePerks(zone, owned, sources);
  const picked: string[] = [];
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((sum, p) => sum + SOURCE_WEIGHT[p.source], 0);
    let roll = rng.next() * total;
    let index = 0;
    for (; index < pool.length - 1; index++) {
      roll -= SOURCE_WEIGHT[pool[index].source];
      if (roll < 0) break;
    }
    picked.push(pool[index].id);
    pool.splice(index, 1);
  }
  return picked;
}

export function startExpedition(state: GameState, zoneId: string, seed: number): Expedition {
  const zone = getZone(zoneId);
  if (!isZoneUnlocked(state, zone)) throw new Error(`Zone is locked: ${zoneId}`);
  const rng = new Rng(seed);
  const exp: Expedition = {
    zoneId,
    stageIndex: 0,
    heroHp: buildHero(state, []).stats.maxHp,
    perkIds: [],
    offer: [],
    offerAdvances: true,
    status: 'ready',
    log: [`Aren sets out for ${zone.name}.`],
    rngState: rng.state,
    corruptionGained: 0,
    lastEvents: [],
    abilityCooldown: 0,
  };
  // A well-lit branch of the Constellation grants a starting gift from its path.
  const sources = startingGiftSources(state).filter((s) => zone.perkSources.includes(s));
  if (sources.length) {
    const offer = rollPerkOffer(zone, [], rng, OFFER_SIZE, sources);
    if (offer.length) {
      return { ...exp, offer, offerAdvances: false, status: 'choosing', rngState: rng.state, log: [...exp.log, 'The stars offer a gift before the road.'] };
    }
  }
  return exp;
}

export interface FightOptions {
  /** Cast the ability whenever it is ready. */
  autoAbility?: boolean;
  /** Rounds in which the player cast the ability by hand. */
  casts?: number[];
}

export function fightNextStage(state: GameState, exp: Expedition, options: FightOptions = {}): Expedition {
  if (exp.status !== 'ready') throw new Error(`Cannot fight while ${exp.status}`);
  const zone = getZone(exp.zoneId);
  const total = zone.stages.length;
  const isBoss = exp.stageIndex === total - 1;
  const rng = new Rng(exp.rngState);
  const hero = buildHero(state, exp.perkIds);
  const d = zone.difficulty ?? 1;
  const enemies = zone.stages[exp.stageIndex]
    .map(getEnemy)
    .map((e) => (d === 1 ? e : { ...e, maxHp: Math.round(e.maxHp * d), damage: Math.round(e.damage * d) }));

  const result = fightStage(hero.stats, exp.heroHp, enemies, rng, hero.paths, {
    ability: equippedAbility(state),
    cooldown: exp.abilityCooldown,
    auto: options.autoAbility ?? false,
    casts: options.casts ?? [],
  });
  const log = [...exp.log, `-- Stage ${exp.stageIndex + 1}/${total}${isBoss ? ' (boss)' : ''} --`, ...result.log];
  const base = { ...exp, rngState: rng.state, lastEvents: result.events, abilityCooldown: result.cooldown };

  if (!result.won) {
    return { ...base, heroHp: 0, status: 'lost', log: [...log, 'Aren falls. The Silence closes in.'] };
  }
  if (isBoss) {
    return { ...base, heroHp: result.heroHp, stageIndex: total, status: 'won', log: [...log, `${zone.name} is quiet again. For now.`] };
  }

  const rested = Math.min(hero.stats.maxHp, result.heroHp + Math.round(hero.stats.maxHp * REST_HEAL));
  const offer = rollPerkOffer(zone, exp.perkIds, rng);
  if (offer.length === 0) {
    return { ...base, heroHp: rested, stageIndex: exp.stageIndex + 1, log, rngState: rng.state };
  }
  return {
    ...base,
    heroHp: rested,
    offer,
    offerAdvances: true,
    status: 'choosing',
    log: [...log, 'Aren rests by the fire. Something offers a gift.'],
    rngState: rng.state,
  };
}

export function choosePerk(state: GameState, exp: Expedition, perkId: string): Expedition {
  if (exp.status !== 'choosing') throw new Error(`Cannot choose a perk while ${exp.status}`);
  if (!exp.offer.includes(perkId)) throw new Error(`Perk not offered: ${perkId}`);
  const perk = getPerk(perkId);
  const perkIds = [...exp.perkIds, perkId];
  // Max HP gains apply to current HP too, so a health gift is not wasted mid-run.
  const gained = buildHero(state, perkIds).stats.maxHp - buildHero(state, exp.perkIds).stats.maxHp;
  return {
    ...exp,
    perkIds,
    heroHp: exp.heroHp + Math.max(0, gained),
    offer: [],
    status: 'ready',
    stageIndex: exp.stageIndex + (exp.offerAdvances ? 1 : 0),
    offerAdvances: true,
    corruptionGained: exp.corruptionGained + perk.corruption,
    log: [...exp.log, `Aren accepts ${perk.name}.`],
  };
}

export interface ExpeditionOutcome {
  state: GameState;
  essence: number;
}

/** Applies rewards and corruption. Corruption from accepted gifts stays even after a defeat. */
export function finishExpedition(state: GameState, exp: Expedition, now: number): ExpeditionOutcome {
  if (exp.status !== 'won' && exp.status !== 'lost') {
    throw new Error(`Expedition is not over: ${exp.status}`);
  }
  const zone = getZone(exp.zoneId);
  const won = exp.status === 'won';
  const essence = won
    ? zone.essenceReward
    : Math.floor((zone.essenceReward * DEFEAT_REWARD_SHARE * exp.stageIndex) / zone.stages.length);
  const clearedZones =
    won && !state.clearedZones.includes(zone.id) ? [...state.clearedZones, zone.id] : state.clearedZones;

  return {
    essence,
    state: {
      ...state,
      essence: state.essence + essence,
      corruption: Math.min(
        100,
        Math.max(0, state.corruption + exp.corruptionGained + (equippedArmor(state)?.armor.corruptionPerExpedition ?? 0)),
      ),
      clearedZones,
      lastSeen: now,
    },
  };
}
