import { fightStage } from './combat';
import { PERKS, getEnemy, getPerk, getZone } from './content';
import { metaEffects } from './meta';
import { Rng } from './rng';
import { BASE_STATS, applyEffects } from './stats';
import type { Expedition, GameState, PerkSource, Stats, Zone } from './types';

/** Share of max HP restored at the campfire between stages. */
export const REST_HEAL = 0.2;
/** Share of the zone reward kept on defeat, scaled by stages cleared. */
export const DEFEAT_REWARD_SHARE = 0.5;
export const OFFER_SIZE = 3;

/** Vael's gifts appear most often; Haros's are rare. */
const SOURCE_WEIGHT: Record<PerkSource, number> = { vael: 3, gods: 2, haros: 1 };

export function heroStats(state: GameState, perkIds: string[]): Stats {
  return applyEffects(BASE_STATS, [
    ...metaEffects(state.metaLevels),
    ...perkIds.flatMap((id) => getPerk(id).effects),
  ]);
}

export function isZoneUnlocked(state: GameState, zone: Zone): boolean {
  return !zone.requires || state.clearedZones.includes(zone.requires);
}

export function startExpedition(state: GameState, zoneId: string, seed: number): Expedition {
  const zone = getZone(zoneId);
  if (!isZoneUnlocked(state, zone)) throw new Error(`Zone is locked: ${zoneId}`);
  return {
    zoneId,
    stageIndex: 0,
    heroHp: heroStats(state, []).maxHp,
    perkIds: [],
    offer: [],
    status: 'ready',
    log: [`Aren sets out for ${zone.name}.`],
    rngState: seed >>> 0,
    corruptionGained: 0,
    lastEvents: [],
  };
}

export function rollPerkOffer(zone: Zone, owned: string[], rng: Rng, count = OFFER_SIZE): string[] {
  const pool = PERKS.filter((p) => zone.perkSources.includes(p.source) && !owned.includes(p.id));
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

export function fightNextStage(state: GameState, exp: Expedition): Expedition {
  if (exp.status !== 'ready') throw new Error(`Cannot fight while ${exp.status}`);
  const zone = getZone(exp.zoneId);
  const total = zone.stages.length;
  const isBoss = exp.stageIndex === total - 1;
  const rng = new Rng(exp.rngState);
  const stats = heroStats(state, exp.perkIds);
  const enemies = zone.stages[exp.stageIndex].map(getEnemy);

  const result = fightStage(stats, exp.heroHp, enemies, rng);
  const log = [
    ...exp.log,
    `-- Stage ${exp.stageIndex + 1}/${total}${isBoss ? ' (boss)' : ''} --`,
    ...result.log,
  ];

  if (!result.won) {
    return {
      ...exp,
      heroHp: 0,
      status: 'lost',
      log: [...log, 'Aren falls. The Silence closes in.'],
      rngState: rng.state,
      lastEvents: result.events,
    };
  }

  if (isBoss) {
    return {
      ...exp,
      heroHp: result.heroHp,
      stageIndex: total,
      status: 'won',
      log: [...log, `${zone.name} is quiet again. For now.`],
      rngState: rng.state,
      lastEvents: result.events,
    };
  }

  const rested = Math.min(stats.maxHp, result.heroHp + Math.round(stats.maxHp * REST_HEAL));
  const offer = rollPerkOffer(zone, exp.perkIds, rng);
  if (offer.length === 0) {
    return {
      ...exp,
      heroHp: rested,
      stageIndex: exp.stageIndex + 1,
      log,
      rngState: rng.state,
      lastEvents: result.events,
    };
  }
  return {
    ...exp,
    heroHp: rested,
    offer,
    status: 'choosing',
    log: [...log, 'Aren rests by the fire. Something offers a gift.'],
    rngState: rng.state,
    lastEvents: result.events,
  };
}

export function choosePerk(exp: Expedition, perkId: string): Expedition {
  if (exp.status !== 'choosing') throw new Error(`Cannot choose a perk while ${exp.status}`);
  if (!exp.offer.includes(perkId)) throw new Error(`Perk not offered: ${perkId}`);
  const perk = getPerk(perkId);
  return {
    ...exp,
    perkIds: [...exp.perkIds, perkId],
    offer: [],
    status: 'ready',
    stageIndex: exp.stageIndex + 1,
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
      corruption: Math.min(100, Math.max(0, state.corruption + exp.corruptionGained)),
      clearedZones,
      lastSeen: now,
    },
  };
}
