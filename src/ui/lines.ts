import linesJson from '../data/voice-lines.json';
import scenesJson from '../data/scenes.json';

export interface VoiceLine {
  id: string;
  speaker: string;
  text: string;
  tts: string;
  direction?: string;
  silent?: boolean;
  /** Corruption change when Aren chooses this line. */
  corruption?: number;
}

export interface ChoiceOption {
  /** Aren's spoken answer (its corruption effect comes from the line data). */
  line?: string;
  /** Unvoiced answer, e.g. "(Say nothing.)". */
  label?: string;
  corruption?: number;
  /** Sets the story path (the point of no return). */
  path?: 'hero' | 'fallen';
  /** Lines that follow this answer. */
  then?: string[];
  /** Narration that follows this answer (after its lines). */
  thenText?: string;
}

export interface SceneStep {
  line?: string;
  sfx?: string;
  text?: string;
  /** Aren chooses; the scene waits. */
  choice?: ChoiceOption[];
  /** Plays only when the Evening Star is dim (low corruption) or bright (high). */
  when?: string;
  /** A flashback: the backdrop shows a memory instead of the present while these steps play. */
  memory?: 'well' | 'star';
  /** Which moment of the memory to show. */
  beat?: string;
}

export interface Scene {
  id: string;
  title: string;
  music?: string;
  ambience?: string;
  steps: SceneStep[];
  /** Plays only when this story condition holds (see sim/story.ts). */
  requires?: string;
}

export const LINES = linesJson as VoiceLine[];
export const SCENES = scenesJson as Scene[];

const lineById = new Map(LINES.map((l) => [l.id, l]));
const sceneById = new Map(SCENES.map((s) => [s.id, s]));

export const getLine = (id: string) => lineById.get(id);
export const getScene = (id: string) => sceneById.get(id);

/** Speaker names shown on screen. Rename a character here. */
export const DISPLAY_NAMES: Record<string, string> = {
  NINE: 'Nan',
  SMITH: 'Brennos',
  THEIA: 'Theia',
  HESPER: 'The Evening Star',
  WANDERER: 'A Wanderer',
  MOURNING_CHOIR: 'The Mourning Choir',
  SEAL_WARDEN: 'The Warden of the Seal',
  ILIAS: 'Ilias',
  VAEL: 'The Envoy',
  HAROS: 'The Chained One',
  AREN: 'Aren',
  YOUNG_AREN: 'Young Aren',
  NARRATOR: '',
  CULTIST: 'Whisper Cultist',
  MARKET_WOMAN: 'Market Woman',
  SILENCE: 'The Silence',
  TEMPLE_HUSK: 'The Temple Husk',
  SALT_COLOSSUS: 'The Salt Colossus',
  LAPIS_JUDGE: 'The Lapis Judge',
  GILDED_PROPHET: 'The Gilded Prophet',
  HOLLOW_MOTHER: 'The Hollow Mother',
  YOUNG_VAEL: 'Vael',
  YOUNG_HAROS: 'Haros',
  GODS: 'The Gods',
  PELOS: 'Pelos',
  NYSA: 'Nysa',
  AKHET: 'Akhet',
  LYSA: 'Lysa',
  AURIA: 'Sister Auria',
};

/** Vael is "The Envoy" and Haros "The Chained One" until Aren learns who they are. */
export function displayName(speaker: string, seenScenes: string[]): string {
  if (speaker === 'HAROS' && seenScenes.includes('a2-haros')) return 'Haros';
  if (speaker === 'VAEL' && seenScenes.includes('a2-catastrophe')) return 'Vael';
  return DISPLAY_NAMES[speaker] ?? speaker;
}

/** Ids among the given ones that exist in the ticked script. */
export function available(ids: string[]): string[] {
  return ids.filter((id) => lineById.has(id));
}

/** All ticked line ids that start with a prefix, e.g. 'perk.vael.warm.'. */
export function linesWithPrefix(prefix: string): string[] {
  return LINES.filter((l) => l.id.startsWith(prefix)).map((l) => l.id);
}
