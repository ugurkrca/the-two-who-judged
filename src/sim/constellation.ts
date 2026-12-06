import { STARS, getStar } from './content';
import type { GameState, PathSource, StarBranch, StatEffect } from './types';

/** Corruption change for lighting a star: Vael's branch darkens Aren, Haros's lightens him. */
export const BRANCH_CORRUPTION: Record<StarBranch, number> = { core: 0, radiance: 1, burden: -1, prayer: 0 };
export const BRANCH_SOURCE: Record<Exclude<StarBranch, 'core'>, PathSource> = {
  radiance: 'vael',
  burden: 'haros',
  prayer: 'gods',
};
/** Stars needed in a branch before expeditions can start with a gift from that path. */
export const STARTING_GIFT_STARS = 3;

/** The chain branch only appears after Aren has been down the Well. */
export function isBranchOpen(state: GameState, branch: StarBranch): boolean {
  return branch !== 'burden' || state.seenScenes.includes('a2-haros');
}

export type StarStatus = 'lit' | 'available' | 'locked' | 'hidden';

export function starStatus(state: GameState, starId: string): StarStatus {
  const star = getStar(starId);
  if (state.stars.includes(starId)) return 'lit';
  if (!isBranchOpen(state, star.branch)) return 'hidden';
  if (star.requires && !state.stars.includes(star.requires)) return 'locked';
  return 'available';
}

/** Returns the new state, or null if the star cannot be lit (locked, hidden, lit, too poor). */
export function lightStar(state: GameState, starId: string): GameState | null {
  const star = getStar(starId);
  if (starStatus(state, starId) !== 'available' || state.essence < star.cost) return null;
  return {
    ...state,
    essence: state.essence - star.cost,
    stars: [...state.stars, starId],
    corruption: Math.min(100, Math.max(0, state.corruption + BRANCH_CORRUPTION[star.branch])),
    // A newly lit keystone becomes the active one.
    activeKeystone: star.kind === 'keystone' ? starId : state.activeKeystone,
  };
}

/** Switches which lit keystone is active (or none). */
export function setActiveKeystone(state: GameState, starId: string | null): GameState {
  if (starId && (!state.stars.includes(starId) || getStar(starId).kind !== 'keystone')) return state;
  return { ...state, activeKeystone: starId };
}

/** Effects of lit stars; only the active keystone counts. */
export function constellationEffects(state: GameState): StatEffect[] {
  return state.stars
    .map(getStar)
    .filter((s) => s.kind !== 'keystone' || s.id === state.activeKeystone)
    .flatMap((s) => s.effects);
}

/** Paths whose branch is lit enough to grant a starting gift. */
export function startingGiftSources(state: GameState): PathSource[] {
  return (['radiance', 'burden', 'prayer'] as const)
    .filter((b) => STARS.filter((s) => s.branch === b && state.stars.includes(s.id)).length >= STARTING_GIFT_STARS)
    .map((b) => BRANCH_SOURCE[b]);
}
