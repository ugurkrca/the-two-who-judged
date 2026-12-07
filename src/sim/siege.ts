import { chose, iliasStays } from './story';
import defensesJson from '../data/defenses.json';
import type { Defense, District, GameState, StatEffect, Zone } from './types';

export const DEFENSES = defensesJson as unknown as Defense[];
/** A siege comes after this many expeditions. */
export const SIEGE_EVERY = 3;
export const DISTRICTS: District[] = ['forge', 'temple', 'market'];
export const DISTRICT_NAME: Record<District, string> = { forge: "Brennos's forge", temple: 'the temple', market: 'the market' };
export const DISTRICT_PENALTY: Record<District, string> = {
  forge: 'The armory is closed.',
  temple: 'Gifts come two at a time instead of three.',
  market: 'Expeditions pay 25% less Essence.',
};

export const defenseCost = (d: Defense, level: number) => Math.round(d.baseCost * 1.6 ** level);
export const isDefenseOpen = (state: GameState, d: Defense) => !d.unlockScene || state.seenScenes.includes(d.unlockScene);

export function buildDefense(state: GameState, id: string): GameState | null {
  const d = DEFENSES.find((x) => x.id === id);
  if (!d || !isDefenseOpen(state, d)) return null;
  const level = state.defenses[id] ?? 0;
  if (level >= d.maxLevel) return null;
  const cost = defenseCost(d, level);
  if (state.essence < cost) return null;
  return { ...state, essence: state.essence - cost, defenses: { ...state.defenses, [id]: level + 1 } };
}

/** Defense effects apply only while Myrrhane itself is under siege. */
/** Ilias, refused the power he asked for, keeps watch on the wall in every siege. */
export const ILIAS_WATCH = 3;

export function defenseEffects(state: GameState, zone: Zone): StatEffect[] {
  if (!zone.siege) return [];
  const watch: StatEffect[] = chose(state, 'iliasRefused') && iliasStays(state) ? [{ stat: 'archerDamage', op: 'add', value: ILIAS_WATCH }] : [];
  return [
    ...DEFENSES.filter((d) => isDefenseOpen(state, d)).flatMap((d) => d.effects.map((e) => ({ ...e, value: e.value * (state.defenses[d.id] ?? 0) }))),
    ...watch,
  ];
}

export const isSiegeDue = (state: GameState) => state.siege.sinceLast >= SIEGE_EVERY;
/** Before the first seal the old city is besieged; after it, the ruins. */
export const siegeZoneId = (state: GameState) => (state.seenScenes.includes('a2-catastrophe') ? 'siege-ruins' : 'siege');

export function repairCost(state: GameState): number {
  return state.seenScenes.includes('a2-catastrophe') ? 220 : 80;
}

export function repairDistrict(state: GameState, district: District): GameState | null {
  if (!state.siege.burned.includes(district)) return null;
  const cost = repairCost(state);
  if (state.essence < cost) return null;
  return {
    ...state,
    essence: state.essence - cost,
    siege: { ...state.siege, burned: state.siege.burned.filter((d) => d !== district) },
  };
}

/** After the first seal the whole city has burned; rebuilding it is Aren's work now. */
export function burnTheCity(state: GameState): GameState {
  return { ...state, siege: { ...state.siege, burned: [...DISTRICTS] } };
}
