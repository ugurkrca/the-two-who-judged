import type { GameState, StatEffect } from './types';

export interface MetaUpgrade {
  id: string;
  name: string;
  description: string;
  /** Effect granted per level. */
  effect: StatEffect;
  baseCost: number;
  growth: number;
}

export const META_UPGRADES: MetaUpgrade[] = [
  {
    id: 'vigor',
    name: 'Vigor',
    description: '+10 max HP per level',
    effect: { stat: 'maxHp', op: 'add', value: 10 },
    baseCost: 20,
    growth: 1.5,
  },
  {
    id: 'edge',
    name: 'Edge',
    description: '+2 damage per level',
    effect: { stat: 'damage', op: 'add', value: 2 },
    baseCost: 25,
    growth: 1.5,
  },
  {
    id: 'insight',
    name: 'Insight',
    description: '+2% critical chance per level',
    effect: { stat: 'critChance', op: 'add', value: 0.02 },
    baseCost: 40,
    growth: 1.6,
  },
];

export function upgradeCost(upgrade: MetaUpgrade, level: number): number {
  return Math.round(upgrade.baseCost * upgrade.growth ** level);
}

export function metaEffects(levels: Record<string, number>): StatEffect[] {
  return META_UPGRADES.filter((u) => (levels[u.id] ?? 0) > 0).map((u) => ({
    ...u.effect,
    value: u.effect.value * (levels[u.id] ?? 0),
  }));
}

/** Returns the new state, or null if the upgrade is unknown or unaffordable. */
export function buyUpgrade(state: GameState, upgradeId: string): GameState | null {
  const upgrade = META_UPGRADES.find((u) => u.id === upgradeId);
  if (!upgrade) return null;
  const level = state.metaLevels[upgradeId] ?? 0;
  const cost = upgradeCost(upgrade, level);
  if (state.essence < cost) return null;
  return {
    ...state,
    essence: state.essence - cost,
    metaLevels: { ...state.metaLevels, [upgradeId]: level + 1 },
  };
}
