import { STARS } from './content';
import { isBranchOpen } from './constellation';
import { equippedArmor } from './armory';
import type { AbilityId, GameState, StarBranch } from './types';

export interface Ability {
  id: AbilityId;
  name: string;
  branch: StarBranch;
  /** 1-3 open with 2, 3 and 4 stars in the branch; 4 (the capstone) with its keystone, the 5th. */
  tier: 1 | 2 | 3 | 4;
  /** Resolve spent on use. */
  cost: number;
  /** Rounds before it can be used again. */
  cooldown: number;
  description: string;
  /** What it does in a few words, printed on its button (touch has no tooltips). */
  short: string;
  /** In line fights: the same, when it works differently there. */
  lineShort?: string;
  /** What changes once its whole tree is lit, in a sentence; and in a few words, for its button. */
  masteredText?: string;
  masteredShort?: string;
  /** In line fights the ability does this instead. */
  lineDescription?: string;
  /** In-world line shown under the description. */
  flavor: string;
}

/** An ability as carried into a fight, with the branch's mastery folded in. */
export interface KitAbility extends Ability {
  /** Multiplier on its damage and healing: +10% per star lit in its branch. */
  mastery: number;
  /** Every star of its tree is lit: the ability works its mastered way (see `masteredText`). */
  mastered?: boolean;
}

export const ABILITIES: Ability[] = [
  {
    id: 'steady-strike',
    name: 'Steady Strike',
    branch: 'core',
    tier: 1,
    cost: 4,
    cooldown: 0,
    short: "A heavy 2.2x blow",
    description: 'Aren plants his feet and brings the blade down with everything he has: one blow for 2.2x Power. Armor still applies.',
    flavor: 'The first thing the wall taught him: breathe, then hit.',
  },
  // ---- Radiance: marks, Judgment, crits
  {
    id: 'dawn-spear',
    name: 'Dawn Spear',
    branch: 'radiance',
    tier: 1,
    cost: 6,
    cooldown: 2,
    short: "Marks it, Judgment at 1.6x",
    description: "A spear of the Envoy's light fills the target with marks and calls down Judgment at once, 1.6x stronger. Ignores armor.",
    masteredText: "Mastered: the marks spill onto the foe behind, one hit short of its own Judgment.",
    masteredShort: "Judgment 1.6x; marks spill behind",
    flavor: '"Why wait for the sun?" he said, and handed Aren a piece of it.',
  },
  {
    id: 'sunlance',
    name: 'Sunlance',
    branch: 'radiance',
    tier: 2,
    cost: 4,
    cooldown: 1,
    short: "Pierces it and the one behind",
    description: 'A lance of light through the target and the enemy behind it: 1x Power each, ignoring armor, and a mark on both.',
    masteredText: "Mastered: two marks on each foe it pierces.",
    masteredShort: "Pierces two; two marks each",
    flavor: 'Light does not stop at the first thing it touches.',
  },
  {
    id: 'blinding-flash',
    name: 'Blinding Flash',
    branch: 'radiance',
    tier: 3,
    cost: 7,
    cooldown: 4,
    short: "Every foe loses its move",
    description: 'Aren opens his hand and the field goes white: every enemy loses its next action.',
    masteredText: "Mastered: the blinded take 25% more from everything until the next round ends.",
    masteredShort: "All lose their move; +25% taken",
    flavor: 'For a moment the whole road remembers what noon was.',
  },
  {
    id: 'high-noon',
    name: 'High Noon',
    branch: 'radiance',
    tier: 4,
    cost: 10,
    cooldown: 6,
    short: "3 rounds: strikes call Judgment",
    description: 'For 3 turns every strike also calls down a Judgment at half strength.',
    masteredText: "Mastered: its Judgments go on into the foe behind.",
    masteredShort: "3 rounds of Judgment, through the line",
    flavor: 'The Envoy stands behind him and does not cast a shadow.',
  },
  // ---- Burden: blows taken, Burden, Unchain
  {
    id: 'shoulder-chains',
    name: 'Shoulder the Chains',
    branch: 'burden',
    tier: 1,
    cost: 7,
    cooldown: 3,
    short: "Full chains, 1.5x Unchain, holds it",
    description: 'Aren takes up every chain at once, filling his Burden, then breaks them over the enemy: an Unchain 1.5x stronger, and the chains hold it: it loses its next action.',
    masteredText: "Mastered: the chains also drag the target to the front.",
    masteredShort: "1.5x Unchain, drags it to the front",
    flavor: 'Some weights are lighter when you choose to lift them.',
  },
  {
    id: 'drag-forward',
    name: 'Drag Forward',
    branch: 'burden',
    tier: 2,
    cost: 3,
    cooldown: 1,
    short: "Pull a foe to the front",
    description: 'A chain hooks an enemy from the back and drags it to the front. Dragged, it does nothing this turn, and neither does the one it displaced.',
    masteredText: "Mastered: the foe in front is thrown back into the dragged one's place, and both take the bump.",
    masteredShort: "Swap a foe with the front",
    flavor: 'Whatever hides behind the line still has a neck.',
  },
  {
    id: 'take-penance',
    name: 'Penance',
    branch: 'burden',
    tier: 3,
    cost: 0,
    cooldown: 4,
    short: "-10% HP, Resolve full",
    description: 'Aren draws the chains tight across himself: he loses 10% of his Max HP and his Resolve fills completely.',
    masteredText: "Mastered: also takes up 3 Burden.",
    masteredShort: "Resolve full, +3 Burden",
    flavor: 'Haros paid this way for a thousand years. It is cheap, for a night.',
  },
  {
    id: 'chain-storm',
    name: 'Chain Storm',
    branch: 'burden',
    tier: 4,
    cost: 9,
    cooldown: 5,
    short: "Chains lash every foe",
    description: 'The chains lash out at every enemy for Burden x 0.5x Power each (at least 1x), and Aren keeps his Burden.',
    masteredText: "Mastered: the lash drags the rearmost foe to the front.",
    masteredShort: "Lash all; drag the last to the front",
    flavor: 'The Well had one prisoner. It had a great many chains.',
  },
  // ---- Prayer: healing, Ward, the last word
  {
    id: 'desperate-plea',
    name: 'Desperate Plea',
    branch: 'prayer',
    tier: 1,
    cost: 6,
    cooldown: 3,
    short: "Big prayer; next blow glances",
    lineShort: "Turn the next blow onto a foe",
    description: 'A prayer without ceremony, shouted at a silent sky: an immediate prayer at double strength, with all its heals, wards and smites; the next blow glances off, and the sky strikes the target for 2x Power, ignoring armor.',
    lineDescription:
      "Turned Blow: the next blow aimed at Aren this round lands on the foe behind its attacker (or ahead of it), at full strength, through armor. With nobody there, it glances off. Also an immediate prayer at double strength.",
    masteredText: "Mastered: turns two blows.",
    masteredShort: "Turn the next two blows",
    flavor: 'Nan says the gods hear the loud ones first. Nan says a lot of things.',
  },
  {
    id: 'sanctuary',
    name: 'Sanctuary',
    branch: 'prayer',
    tier: 2,
    cost: 4,
    cooldown: 3,
    short: "Ward; next blow glances",
    lineShort: "Put its move off a round",
    description: 'Ward equal to 12% of Max HP, and the next blow this stage glances off entirely.',
    lineDescription:
      "Not Yet: the target's move is put off one round. It does it next round instead, from wherever it stands then, at half strength.",
    masteredText: "Mastered: when the put-off blow comes, it lands on the foe ahead of it, not on Aren.",
    masteredShort: "Put it off; then it hits its own",
    flavor: 'An old circle in the dirt. It still remembers what it was for.',
  },
  {
    id: 'hymn-of-mending',
    name: 'Hymn of Mending',
    branch: 'prayer',
    tier: 3,
    cost: 4,
    cooldown: 4,
    short: "Heals 4% for 3 rounds",
    lineShort: "Heal when foes hurt foes",
    description: 'A low hymn that keeps going: heals 4% of Max HP at the end of each of the next 3 turns.',
    lineDescription:
      "Hymn of Discord: for the next 3 rounds, whenever a foe is hurt by another foe (a slam, a bump, a turned blow), Aren heals half of it; and a little at the end of each round.",
    masteredText: "Mastered: Aren heals all of what foes do to each other.",
    masteredShort: "Heal all foes do to foes",
    flavor: 'Nobody remembers the words. The tune is enough.',
  },
  {
    id: 'last-rites',
    name: 'Last Rites',
    branch: 'prayer',
    tier: 4,
    cost: 8,
    cooldown: 4,
    short: "Kills it if under 25%",
    description: 'An enemy below 25% of its HP dies outright. Any other is smitten for 2x Power, ignoring armor.',
    masteredText: "Mastered: a kill gives the Resolve back.",
    masteredShort: "Kill under 25%; refunds on a kill",
    flavor: 'The forgotten gods are not merciful. They are punctual.',
  },
  // ---- Steel: blocks, momentum, armor
  {
    id: 'shield-bash',
    name: 'Shield Bash',
    branch: 'steel',
    tier: 1,
    cost: 3,
    cooldown: 2,
    short: "2x and it loses its move",
    lineShort: "2x, stuns, pushes it back",
    description: 'Aren drives the shield into the enemy: 2x Power, the enemy loses its next action, and Aren gains 3 momentum.',
    masteredText: "Mastered: it pushes two ranks, and every foe it passes takes the bump.",
    masteredShort: "2x, stuns, pushes two ranks",
    flavor: 'Brennos built the shield heavy on purpose. "It\'s a door," he said. "Slam it."',
  },
  {
    id: 'counter-guard',
    name: 'Counter Stance',
    branch: 'steel',
    tier: 2,
    cost: 3,
    cooldown: 2,
    short: "Block and riposte till your turn",
    description: "Until Aren's next turn, every blow has at least a 50% chance to be blocked, and every block is answered with a riposte.",
    masteredText: "Mastered: every riposte also shoves the attacker back a rank.",
    masteredShort: "Riposte shoves them back",
    flavor: '"Let them come," Brennos said. "Then be somewhere else, with a sword."',
  },
  {
    id: 'sunder',
    name: 'Sunder',
    branch: 'steel',
    tier: 3,
    cost: 5,
    cooldown: 3,
    short: "2.5x, strips its armor",
    description: "A crushing blow for 2.5x Power that strips all of the target's armor for the rest of the stage.",
    masteredText: "Mastered: it strips the foe behind as well.",
    masteredShort: "2.5x, strips it and the one behind",
    flavor: 'Every armor has a seam. The smith taught him where.',
  },
  {
    id: 'brennos-lesson',
    name: "Brennos's Lesson",
    branch: 'steel',
    tier: 4,
    cost: 7,
    cooldown: 4,
    short: "Three 1.2x strikes",
    description: 'Three strikes in one turn at 1.2x Power each, every one building momentum.',
    masteredText: "Mastered: four strikes.",
    masteredShort: "Four 1.2x strikes",
    flavor: 'One for the arm, one for the guard, one for the man.',
  },
];

/**
 * Stars a branch needs for each tier of its abilities (the capstone needs the keystone).
 * A branch has seven stars but two pairs are either-or, so five is the most one can hold.
 */
export const TIER_STARS: Record<1 | 2 | 3, number> = { 1: 2, 2: 3, 3: 4 };
/** Abilities carried into a fight, besides Strike. */
export const LOADOUT_SLOTS = 4;
/** The tree's own armor counts as this many more stars of mastery. */
export const ARMOR_MASTERY_STARS = 2;
/** Mastery: each star lit in a branch makes its abilities this much stronger. */
export const MASTERY_PER_STAR = 0.1;
/** Each of Ilias's lessons in an ability: +10% mastery, three at most. */
export const LESSON_STEP = 0.1;
export const MAX_LESSONS = 3;
/** Stars needed for a branch's first ability. */
export const ABILITY_STARS = TIER_STARS[1];

export const getAbility = (id: AbilityId) => ABILITIES.find((a) => a.id === id)!;

const branchStars = (state: GameState, branch: StarBranch) => STARS.filter((s) => s.branch === branch && state.stars.includes(s.id));

/** Why an ability is still locked, or null once it can be carried. */
export function lockReason(state: GameState, id: AbilityId): string | null {
  const a = getAbility(id);
  if (a.branch === 'core') return null;
  if (!isBranchOpen(state, a.branch)) return 'Its path has not opened yet.';
  const lit = branchStars(state, a.branch);
  if (a.tier === 4) return lit.some((s) => s.group === 'keystone') ? null : "Light this branch's keystone.";
  const need = TIER_STARS[a.tier];
  return lit.length >= need ? null : `Light ${need} stars in this branch (${lit.length} so far).`;
}

export function isAbilityUnlocked(state: GameState, id: AbilityId): boolean {
  return lockReason(state, id) === null;
}

/**
 * The abilities Aren carries into fights: the chosen loadout or, until he chooses, a
 * sensible default: the deepest branch's capstone if he has one, Steady Strike, each
 * trained branch's first ability, then the next ones in his deepest branch.
 */
export function abilityKit(state: GameState, slots = LOADOUT_SLOTS): KitAbility[] {
  const open = ABILITIES.filter((a) => isAbilityUnlocked(state, a.id));
  const chosen = (state.loadout ?? []).filter((id) => open.some((a) => a.id === id));
  const depth = (a: Ability) => (a.branch === 'core' ? 0 : branchStars(state, a.branch).length);
  const fallback = [
    ...open.filter((a) => a.tier === 4),
    ...open.filter((a) => a.branch === 'core'),
    ...open.filter((a) => a.tier === 1 && a.branch !== 'core').sort((a, b) => depth(b) - depth(a)),
    ...open.filter((a) => a.tier === 2 || a.tier === 3).sort((a, b) => depth(b) - depth(a) || a.tier - b.tier),
  ].map((a) => a.id);
  // the chosen ones exactly (a line fight's deck is what you put in it); until he chooses, the default order
  const ids = chosen.length ? chosen : [...new Set(fallback)];
  const armorTree = equippedArmor(state)?.armor.tree;
  return ids.slice(0, slots).map((id) => {
    const a = getAbility(id);
    // wearing the tree's own armor: its abilities cost 1 less, and mastery counts two more stars
    const own = a.branch !== 'core' && a.branch === armorTree;
    const stars = (a.branch === 'core' ? 0 : branchStars(state, a.branch).length) + (own ? ARMOR_MASTERY_STARS : 0);
    const lessons = Math.min(MAX_LESSONS, state.lessons?.[a.id] ?? 0);
    const mastered = a.branch !== 'core' && STARS.filter((s) => s.branch === a.branch).every((s) => state.stars.includes(s.id));
    return { ...a, cost: own ? Math.max(1, a.cost - 1) : a.cost, mastery: (1 + MASTERY_PER_STAR * stars) * (1 + LESSON_STEP * lessons), mastered };
  });
}
