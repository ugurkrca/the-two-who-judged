import armorsJson from '../data/armors.json';
import { STARS } from './content';
import type { Armor, GameState, StarBranch, StatEffect } from './types';

export const ARMORS = armorsJson as unknown as Armor[];
export const REENGRAVE_COST = 30;

/** Tempering: Brennos hardens a forged armor, level by level. */
export const TEMPER_MAX = 10;
export const TEMPER_HP = 6;
export const TEMPER_ARMOR = 0.5;
export const temperCost = (level: number) => Math.round(50 * 1.55 ** level);

export function temperArmor(state: GameState, armorId: string): GameState | null {
  if (state.siege.burned.includes('forge')) return null;
  const level = state.armory.tempers[armorId] ?? 0;
  if (!state.armory.forged[armorId] || level >= TEMPER_MAX) return null;
  const cost = temperCost(level);
  if (state.essence < cost) return null;
  return {
    ...state,
    essence: state.essence - cost,
    armory: { ...state.armory, tempers: { ...state.armory.tempers, [armorId]: level + 1 } },
  };
}

export const getArmor = (id: string): Armor => {
  const a = ARMORS.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown armor: ${id}`);
  return a;
};

/** Stars a tree needs before Brennos will forge its armor. */
export const ARMOR_TREE_STARS = 3;
/** What making an armor legendary costs. */
export const LEGENDARY_COST = 400;
const treeStars = (state: GameState, tree: StarBranch) => STARS.filter((s) => s.branch === tree && state.stars.includes(s.id));

/** The smith offers an armor once he is met, its story moment has passed, and Aren has trained its tree. */
export function isArmorOffered(state: GameState, id: string): boolean {
  const a = getArmor(id);
  return state.seenScenes.includes('smith-meet') && state.seenScenes.includes(a.unlockScene);
}
export function armorTreeReady(state: GameState, id: string): boolean {
  return treeStars(state, getArmor(id).tree).length >= ARMOR_TREE_STARS;
}

/** With the tree's keystone, a forged armor can become legendary. Null if not possible. */
export function makeLegendary(state: GameState, id: string): GameState | null {
  const a = getArmor(id);
  if (state.siege.burned.includes('forge') || !state.armory.forged[id] || (state.armory.legendary ?? []).includes(id)) return null;
  if (!treeStars(state, a.tree).some((s) => s.group === 'keystone') || state.essence < LEGENDARY_COST) return null;
  return { ...state, essence: state.essence - LEGENDARY_COST, armory: { ...state.armory, legendary: [...(state.armory.legendary ?? []), id] } };
}
export const isLegendary = (state: GameState, id: string) => (state.armory.legendary ?? []).includes(id);

/** Forges an armor with one of its engravings, or re-engraves a forged one. Null if not possible. */
export function forgeArmor(state: GameState, armorId: string, variantId: string): GameState | null {
  if (state.siege.burned.includes('forge')) return null;
  const armor = getArmor(armorId);
  const current = state.armory.forged[armorId];
  if (!isArmorOffered(state, armorId) || !armor.variants.some((v) => v.id === variantId)) return null;
  // a first forging needs the tree trained; re-engraving one already made does not
  if (!current && !armorTreeReady(state, armorId)) return null;
  if (current === variantId) return null;
  const cost = current ? REENGRAVE_COST : armor.cost;
  if (state.essence < cost) return null;
  return {
    ...state,
    essence: state.essence - cost,
    armory: {
      ...state.armory,
      forged: { ...state.armory.forged, [armorId]: variantId },
      // a first forging is put on straight away
      equipped: current ? state.armory.equipped : armorId,
    },
  };
}

export function equipArmor(state: GameState, armorId: string | null): GameState {
  if (armorId && !state.armory.forged[armorId]) return state;
  return { ...state, armory: { ...state.armory, equipped: armorId } };
}

export function equippedArmor(state: GameState): { armor: Armor; variant: Armor['variants'][number] } | null {
  const id = state.armory.equipped;
  if (!id) return null;
  const armor = getArmor(id);
  const variant = armor.variants.find((v) => v.id === state.armory.forged[id]);
  return variant ? { armor, variant } : null;
}

export function armorEffects(state: GameState): StatEffect[] {
  const worn = equippedArmor(state);
  if (!worn) return [];
  const temper = state.armory.tempers[worn.armor.id] ?? 0;
  const tempered: StatEffect[] = temper
    ? [
        { stat: 'maxHp', op: 'add', value: TEMPER_HP * temper },
        { stat: 'armor', op: 'add', value: TEMPER_ARMOR * temper },
      ]
    : [];
  const legend = isLegendary(state, worn.armor.id) ? worn.armor.legendary.effects : [];
  return [...worn.armor.effects, ...worn.variant.effects, ...tempered, ...legend];
}

/** Armors the smith offers that Aren has not forged yet. */
export const newArmorWaiting = (state: GameState) =>
  ARMORS.some((a) => isArmorOffered(state, a.id) && armorTreeReady(state, a.id) && !state.armory.forged[a.id]);
