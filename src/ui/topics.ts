import topicsJson from '../data/topics.json';
import { starLevel } from '../sim/star';
import type { GameState } from '../sim/types';
import { getLine } from './lines';

export interface TopicChoice {
  id: string;
  label: string;
  lines: string[];
  /** Corruption change for this answer. */
  corruption: number;
}

export interface Topic {
  id: string;
  speaker: 'NINE' | 'ILIAS' | 'SMITH';
  /** What Aren asks, shown in the menu. */
  prompt: string;
  /** Voice line in which Aren asks it. */
  ask?: string;
  unlock?: { scene?: string; starLevel?: number };
  lines: string[];
  choice?: TopicChoice[];
}

export const TOPICS = (topicsJson as Topic[]).map((t) => ({
  ...t,
  // only lines that were ticked in the script exist
  lines: t.lines.filter((id) => getLine(id)),
  choice: t.choice?.map((c) => ({ ...c, lines: c.lines.filter((id) => getLine(id)) })),
}));

export function isTopicOpen(state: GameState, t: Topic): boolean {
  // Nan does not survive the first seal
  if (t.speaker === 'NINE' && state.seenScenes.includes('a2-catastrophe')) return false;
  if (t.unlock?.scene && !state.seenScenes.includes(t.unlock.scene)) return false;
  if (t.unlock?.starLevel !== undefined && starLevel(state.corruption) < t.unlock.starLevel) return false;
  return t.lines.length > 0;
}

export function openTopics(state: GameState, speaker: Topic['speaker']): Topic[] {
  return TOPICS.filter((t) => t.speaker === speaker && isTopicOpen(state, t));
}

export const hasNewTopic = (state: GameState, speaker: Topic['speaker']) =>
  openTopics(state, speaker).some((t) => !state.heardTopics.includes(t.id));
