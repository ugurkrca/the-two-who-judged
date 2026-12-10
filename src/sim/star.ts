import scenesJson from '../data/scenes.json';
import topicsJson from '../data/topics.json';
import linesJson from '../data/voice-lines.json';
import type { GameState } from './types';

/**
 * The Evening Star: Hesper watching. It shows how Aren has judged, in five steps,
 * and nothing else: it is read straight from the story's choices (the answers in
 * scenes and at the fire), each leaning toward the dark or the light.
 */
const STAR_TEXT = [
  'A faint star hangs low in the west. No one notices it.',
  'The evening star seems brighter tonight.',
  'The star burns where it should not.',
  'The star outshines the moon.',
  'The star is watching you.',
];

interface Option {
  line?: string;
  label?: string;
  corruption?: number;
}
const lineLean = new Map((linesJson as { id: string; corruption?: number }[]).map((l) => [l.id, l.corruption ?? 0]));
const sceneChoices = new Map<string, Option[]>();
for (const sc of scenesJson as { id: string; steps: { choice?: Option[] }[] }[]) {
  const opts = sc.steps.flatMap((st) => st.choice ?? []);
  if (opts.length) sceneChoices.set(sc.id, opts);
}
const topicChoices = new Map(
  (topicsJson as { id: string; choice?: { id: string; corruption?: number }[] }[]).filter((t) => t.choice).map((t) => [t.id, t.choice!]),
);

/** How dark Aren's judgments have been: the sum of every answer's lean (negative = toward the light). */
export function storyLean(choices: Record<string, string>): number {
  let sum = 0;
  for (const [key, answer] of Object.entries(choices)) {
    const opt = sceneChoices.get(key)?.find((o) => (o.line ?? o.label) === answer);
    if (opt) sum += opt.corruption ?? (opt.line ? lineLean.get(opt.line) ?? 0 : 0);
    const t = topicChoices.get(key)?.find((c) => c.id === answer);
    if (t) sum += t.corruption ?? 0;
  }
  return sum;
}

/** 0 (dim) to 4 (blazing). Every merciful answer leaves it at 0; every dark one, at 4. */
export function starLevel(state: Pick<GameState, 'choices'>): number {
  return Math.min(4, Math.max(0, Math.floor(storyLean(state.choices) / 3) + 1));
}

export function starText(state: Pick<GameState, 'choices'>): string {
  return STAR_TEXT[starLevel(state)];
}
