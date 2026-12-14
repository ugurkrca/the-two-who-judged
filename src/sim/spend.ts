// Essence spent in the hub on abilities: Ilias's lessons (for good) and Brennos's
// tempering at the forge (for the next road).
import { MAX_LESSONS, abilityKit } from './abilities';
import { iliasStays } from './story';
import type { AbilityId, GameState } from './types';

const LESSON_COSTS = [150, 350, 700];

/** The next lesson in this ability, or null when Ilias has taught all he knows of it. */
export function lessonCost(state: GameState, id: AbilityId): number | null {
  const taken = state.lessons?.[id] ?? 0;
  return taken >= MAX_LESSONS ? null : LESSON_COSTS[taken];
}

/** Ilias teaches (only if he stayed). Null if he cannot, or Aren cannot pay. */
export function takeLesson(state: GameState, id: AbilityId): GameState | null {
  const cost = lessonCost(state, id);
  if (!iliasStays(state) || cost === null || state.essence < cost) return null;
  return { ...state, essence: state.essence - cost, lessons: { ...(state.lessons ?? {}), [id]: (state.lessons?.[id] ?? 0) + 1 } };
}

export const FORGE_TEMPER_COST = 80;

/** Brennos tempers one carried ability for the next road. Null if not carried, already waiting, or too dear. */
export function buyForgeTemper(state: GameState, id: AbilityId): GameState | null {
  if (state.forgeTemper || state.essence < FORGE_TEMPER_COST || !abilityKit(state).some((a) => a.id === id)) return null;
  return { ...state, essence: state.essence - FORGE_TEMPER_COST, forgeTemper: id };
}
