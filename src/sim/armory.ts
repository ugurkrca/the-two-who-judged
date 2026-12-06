import armorsJson from '../data/armors.json';
import type { Armor, GameState, StatEffect } from './types';

export const ARMORS = armorsJson as unknown as Armor[];
export const REENGRAVE_COST = 30;

export const getArmor = (id: string): Armor => {
  const a = ARMORS.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown armor: ${id}`);
  return a;
};

/** The smith offers an armor once he is met and its story moment has passed. */
export function isArmorOffered(state: GameState, id: string): boolean {
  return state.seenScenes.includes('smith-meet') && state.seenScenes.includes(getArmor(id).unlockScene);
}

/** Forges an armor with one of its engravings, or re-engraves a forged one. Null if not possible. */
export function forgeArmor(state: GameState, armorId: string, variantId: string): GameState | null {
  const armor = getArmor(armorId);
  if (!isArmorOffered(state, armorId) || !armor.variants.some((v) => v.id === variantId)) return null;
  const current = state.armory.forged[armorId];
  if (current === variantId) return null;
  const cost = current ? REENGRAVE_COST : armor.cost;
  if (state.essence < cost) return null;
  return {
    ...state,
    essence: state.essence - cost,
    armory: {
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
  return worn ? [...worn.armor.effects, ...worn.variant.effects] : [];
}

/** Armors the smith offers that Aren has not forged yet. */
export const newArmorWaiting = (state: GameState) =>
  ARMORS.some((a) => isArmorOffered(state, a.id) && !state.armory.forged[a.id]);
