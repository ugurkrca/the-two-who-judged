import { STARS, getStar } from './content';
import type { GameState, PathSource, Star, StarBranch, StatEffect } from './types';

/** Corruption change for lighting a star: Vael's branch darkens Aren, Haros's lightens him. */
export const BRANCH_CORRUPTION: Record<StarBranch, number> = { core: 0, radiance: 1, burden: -1, prayer: 0, steel: 0 };
export const BRANCH_SOURCE: Record<Exclude<StarBranch, 'core'>, PathSource> = {
  radiance: 'vael',
  burden: 'haros',
  prayer: 'gods',
  steel: 'wall',
};
/** Stars needed in a branch before expeditions can start with a gift from that path. */
export const STARTING_GIFT_STARS = 3;
/** From this tier on, the two brothers' branches exclude each other. */
export const BROTHERS_TIER = 3;
const RIVAL: Partial<Record<StarBranch, StarBranch>> = { radiance: 'burden', burden: 'radiance' };

/** The chain branch only appears after Aren has been down the Well. */
export function isBranchOpen(state: GameState, branch: StarBranch): boolean {
  if (branch === 'steel') return state.seenScenes.includes('smith-meet');
  return branch !== 'burden' || state.seenScenes.includes('a2-haros');
}

export type StarStatus = 'lit' | 'available' | 'locked' | 'excluded' | 'hidden';

/** Why a star is excluded, for the UI; null if it is not. */
export function exclusionReason(state: GameState, star: Star): string | null {
  if (star.group) {
    const rival = state.stars.map(getStar).find((s) => s.group === star.group && s.id !== star.id);
    if (rival) return star.group === 'keystone' ? `Only one keystone: ${rival.name} is lit.` : `Chosen instead: ${rival.name}.`;
  }
  const rivalBranch = RIVAL[star.branch];
  if (rivalBranch && star.tier >= BROTHERS_TIER) {
    const deep = state.stars.map(getStar).find((s) => s.branch === rivalBranch && s.tier >= BROTHERS_TIER);
    if (deep) return 'No one can carry both the light and the chains.';
  }
  return null;
}

export function starStatus(state: GameState, starId: string): StarStatus {
  const star = getStar(starId);
  if (state.stars.includes(starId)) return 'lit';
  if (!isBranchOpen(state, star.branch)) return 'hidden';
  if (exclusionReason(state, star)) return 'excluded';
  if (star.requires && !star.requires.some((r) => state.stars.includes(r))) return 'locked';
  return 'available';
}

const shiftCorruption = (state: GameState, delta: number) => Math.min(100, Math.max(0, state.corruption + delta));

/** Returns the new state, or null if the star cannot be lit. */
export function lightStar(state: GameState, starId: string): GameState | null {
  const star = getStar(starId);
  if (starStatus(state, starId) !== 'available' || state.essence < star.cost) return null;
  return {
    ...state,
    essence: state.essence - star.cost,
    stars: [...state.stars, starId],
    corruption: shiftCorruption(state, BRANCH_CORRUPTION[star.branch]),
    activeKeystone: star.kind === 'keystone' ? starId : state.activeKeystone,
  };
}

/** A lit star can be put out if no other lit star depends on it alone. */
export function canUnlight(state: GameState, starId: string): boolean {
  if (!state.stars.includes(starId)) return false;
  return !state.stars
    .map(getStar)
    .some((s) => s.requires?.includes(starId) && !s.requires.some((r) => r !== starId && state.stars.includes(r)));
}

/** Puts a star out, refunding its full cost and undoing its corruption. */
export function unlightStar(state: GameState, starId: string): GameState | null {
  if (!canUnlight(state, starId)) return null;
  const star = getStar(starId);
  return {
    ...state,
    essence: state.essence + star.cost,
    stars: state.stars.filter((id) => id !== starId),
    corruption: shiftCorruption(state, -BRANCH_CORRUPTION[star.branch]),
    activeKeystone: state.activeKeystone === starId ? null : state.activeKeystone,
  };
}

/** Puts every star out with a full refund. */
export function resetConstellation(state: GameState): GameState {
  const lit = state.stars.map(getStar);
  return {
    ...state,
    essence: state.essence + lit.reduce((sum, s) => sum + s.cost, 0),
    stars: [],
    corruption: shiftCorruption(state, -lit.reduce((sum, s) => sum + BRANCH_CORRUPTION[s.branch], 0)),
    activeKeystone: null,
  };
}

/** Kept for older saves: with a single keystone this simply toggles it. */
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
  return (['radiance', 'burden', 'prayer', 'steel'] as const)
    .filter((b) => STARS.filter((s) => s.branch === b && state.stars.includes(s.id)).length >= STARTING_GIFT_STARS)
    .map((b) => BRANCH_SOURCE[b]);
}
