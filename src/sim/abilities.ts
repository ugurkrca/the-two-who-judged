import { STARS } from './content';
import { isBranchOpen } from './constellation';
import type { AbilityId, GameState, StarBranch } from './types';

export interface Ability {
  id: AbilityId;
  name: string;
  branch: StarBranch;
  /** Resolve spent on use. */
  cost: number;
  /** Rounds before it can be used again. */
  cooldown: number;
  description: string;
  /** In-world line shown under the description. */
  flavor: string;
}

export const ABILITIES: Ability[] = [
  {
    id: 'steady-strike',
    name: 'Steady Strike',
    branch: 'core',
    cost: 4,
    cooldown: 0,
    description: 'Aren plants his feet and brings the blade down with everything he has: one blow for 2.2x Power. Armor still applies.',
    flavor: 'The first thing the wall taught him: breathe, then hit.',
  },
  {
    id: 'dawn-spear',
    name: 'Dawn Spear',
    branch: 'radiance',
    cost: 6,
    cooldown: 2,
    description: 'A spear of the Envoy\'s light fills the target with marks and calls down Judgment at once, 1.5x stronger. Ignores armor.',
    flavor: '"Why wait for the sun?" he said, and handed Aren a piece of it.',
  },
  {
    id: 'shoulder-chains',
    name: 'Shoulder the Chains',
    branch: 'burden',
    cost: 7,
    cooldown: 3,
    description: 'Aren takes up every chain at once, filling his Burden, then breaks them over the enemy: an Unchain 1.5x stronger.',
    flavor: 'Some weights are lighter when you choose to lift them.',
  },
  {
    id: 'shield-bash',
    name: 'Shield Bash',
    branch: 'steel',
    cost: 4,
    cooldown: 2,
    description: 'Aren drives the shield into the enemy: 1.5x Power, the enemy loses its next action, and Aren gains 3 momentum.',
    flavor: 'Brennos built the shield heavy on purpose. "It\'s a door," he said. "Slam it."',
  },
  {
    id: 'desperate-plea',
    name: 'Desperate Plea',
    branch: 'prayer',
    cost: 5,
    cooldown: 3,
    description: 'A prayer without ceremony, shouted at a silent sky: an immediate prayer at double strength, with all its heals, wards and smites.',
    flavor: 'Nan says the gods hear the loud ones first. Nan says a lot of things.',
  },
];

/** Stars a branch needs before its ability can be chosen. */
export const ABILITY_STARS = 2;

export const getAbility = (id: AbilityId) => ABILITIES.find((a) => a.id === id)!;

export function isAbilityUnlocked(state: GameState, id: AbilityId): boolean {
  const { branch } = getAbility(id);
  if (branch === 'core') return true;
  if (!isBranchOpen(state, branch)) return false;
  return STARS.filter((s) => s.branch === branch && state.stars.includes(s.id)).length >= ABILITY_STARS;
}

/** Every ability Aren can use in a fight: one per branch he has trained. */
export function abilityKit(state: GameState): Ability[] {
  return ABILITIES.filter((a) => isAbilityUnlocked(state, a.id));
}

/** The chosen ability, or Steady Strike if the choice is no longer unlocked. */
export function equippedAbility(state: GameState): Ability {
  return getAbility(isAbilityUnlocked(state, state.ability) ? state.ability : 'steady-strike');
}
