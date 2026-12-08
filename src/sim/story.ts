import type { GameState, StatEffect } from './types';

/**
 * What Aren chose, as the game reads it back. A choice is stored by scene: the
 * answer's line id, or its label for a silent answer.
 */
export const CHOICE = {
  cultSpared: ['a1-cult', '(Let him crawl away.)'],
  iliasLied: ['a3-ashes', 'a3.ilias.answer.lie'],
  vaelAsked: ['a3-vael', 'a3.vael.answer.why'],
  vaelLeft: ['a3-vael', '(Walk away.)'],
  iliasLookedAway: ['a3-ilias', '(Look away.)'],
  iliasRefused: ['a3-ilias', 'a3.ilias.ask.refuse'],
  villageMercy: ['a4-village', 'a4.village.mercy'],
  villageLetBe: ['a4-village', '(Nod. Let it be done.)'],
  graveTruth: ['a4-grave', 'a4.grave.truth'],
  theiaJudged: ['f5-haros', 'f5.theia.judge'],
  theiaSpared: ['f5-haros', '(Let her go.)'],
} as const satisfies Record<string, readonly [string, string]>;

type Story = Pick<GameState, 'choices' | 'seenScenes'>;

export const chose = (s: Story, key: keyof typeof CHOICE) => s.choices[CHOICE[key][0]] === CHOICE[key][1];

/** Ilias leaves the fire if Aren looked away from him, or if the lie in the ashes came back. */
export const iliasGone = (s: Story) => chose(s, 'iliasLookedAway') || (chose(s, 'iliasLied') && s.seenScenes.includes('a4-ilias'));
/** Ilias is (still) by the fire. */
export const iliasStays = (s: Story) => s.seenScenes.includes('ilias-meet') && !iliasGone(s);

/**
 * Story conditions used by scenes, steps, zones and gifts:
 *   seen:<scene>  unseen:<scene>
 *   choice:<scene>=<answer>  !choice:<scene>=<answer>
 *   iliasStays  iliasGone
 */
export function storyWhen(s: Story, when: string | undefined): boolean {
  if (!when) return true;
  if (when.startsWith('seen:')) return s.seenScenes.includes(when.slice(5));
  if (when.startsWith('unseen:')) return !s.seenScenes.includes(when.slice(7));
  const neg = when.startsWith('!');
  const w = neg ? when.slice(1) : when;
  let r = true;
  if (w.startsWith('choice:')) {
    const [scene, answer] = w.slice(7).split('=');
    r = s.choices[scene] === answer;
  } else if (w === 'iliasStays') r = iliasStays(s);
  else if (w === 'iliasGone') r = iliasGone(s);
  return neg ? !r : r;
}

/** Ilias, refused the power he asked for, stays and keeps the fire: Aren starts every stage with Ward. */
export const ILIAS_WARD = 8;

/** What the story's choices give in a fight. */
export function storyEffects(s: Story): StatEffect[] {
  return chose(s, 'iliasRefused') && iliasStays(s) ? [{ stat: 'ward', op: 'add', value: ILIAS_WARD }] : [];
}
