import type { GameState, PathSource, StatEffect } from './types';

/**
 * The Silence: every death leaves a step of it in Aren. It does not fade; Nan (and
 * after the fire, Theia) can burn it away for Essence, dearer each time. Carried, it
 * weakens him, quiets the people around him, and pays: each step, more Essence. At
 * the fifth step he is Hollow.
 */
export const SILENCE_MAX = 5;
export const STEP_NAMES = ['', 'Whispered', 'Quiet', 'Hushed', 'Silent', 'Hollow'];
/** Each step carried pays this much more Essence. */
export const SILENCE_ESSENCE = 0.1;
/** Cleansing one step: 40 x (the step) x (1 + 0.25 x steps ever cleansed). */
const CLEANSE_BASE = 40;
const CLEANSE_GROWTH = 0.25;

export const silenceOf = (s: Pick<GameState, 'silence'>) => s.silence ?? 0;
export const isHollow = (s: Pick<GameState, 'silence'>) => silenceOf(s) >= SILENCE_MAX;
/** At Hushed the companions fall silent; at Silent, the people at the fire; Hollow, Aren himself. */
export const companionsSilent = (s: Pick<GameState, 'silence'>) => silenceOf(s) >= 3;
export const fireSilent = (s: Pick<GameState, 'silence'>) => silenceOf(s) >= 4;

/** What the Silence does in a fight. */
export function silenceEffects(s: Pick<GameState, 'silence'>): StatEffect[] {
  const n = silenceOf(s);
  const fx: StatEffect[] = [];
  if (n >= 5) {
    fx.push({ stat: 'maxHp', op: 'mult', value: 0.7 }, { stat: 'power', op: 'mult', value: 1.5 });
  } else if (n >= 4) {
    fx.push({ stat: 'maxHp', op: 'mult', value: 0.8 });
  } else if (n >= 2) {
    fx.push({ stat: 'maxHp', op: 'mult', value: 0.9 });
  }
  // Silent and Hollow: Resolve starts each stage at nothing
  if (n >= 4) fx.push({ stat: 'resolveStart', op: 'add', value: -10 });
  return fx;
}

/** Gifts at the fire: two at a time from Hushed on. */
export const silenceOfferSize = (s: Pick<GameState, 'silence'>, size: number) => (silenceOf(s) >= 3 ? Math.min(size, 2) : size);
/** A Hollow is given nothing by the Envoy or the gods: only Steel and Haros. */
export const HOLLOW_SOURCES: PathSource[] = ['wall', 'haros'];

/** The price of cleansing `steps` steps, the same as paying for them one by one. */
export function cleanseCost(s: Pick<GameState, 'silence' | 'cleansed'>, steps: number): number {
  const n = silenceOf(s);
  const done = s.cleansed ?? 0;
  let cost = 0;
  for (let k = 0; k < Math.min(steps, n); k++) cost += Math.round(CLEANSE_BASE * (n - k) * (1 + CLEANSE_GROWTH * (done + k)));
  return cost;
}

/** Burns `steps` steps of the Silence away. Null if there is nothing to cleanse or not enough Essence. */
export function cleanse(state: GameState, steps: number): GameState | null {
  const n = silenceOf(state);
  const k = Math.min(steps, n);
  if (k <= 0) return null;
  const cost = cleanseCost(state, k);
  if (state.essence < cost) return null;
  return { ...state, essence: state.essence - cost, silence: n - k, cleansed: (state.cleansed ?? 0) + k };
}

/** A death: one more step. */
export const deepen = (state: GameState): GameState => ({
  ...state,
  silence: Math.min(SILENCE_MAX, silenceOf(state) + 1),
  silenceEver: true,
});
