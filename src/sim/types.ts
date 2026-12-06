export type StatKey =
  | 'maxHp'
  | 'damage'
  | 'critChance'
  | 'critMultiplier'
  | 'damageReduction'
  | 'healOnKill'
  | 'damageVsSilence'
  | 'executeThreshold';

export type Stats = Record<StatKey, number>;

export interface StatEffect {
  stat: StatKey;
  op: 'add' | 'mult';
  value: number;
}

export type PerkSource = 'vael' | 'gods' | 'haros';

export interface Perk {
  id: string;
  name: string;
  source: PerkSource;
  tags: string[];
  effects: StatEffect[];
  /** Positive pushes toward the fallen path, negative toward the hero path. */
  corruption: number;
  description: string;
  flavor: string;
  /** Vael's gifts carry a small warning most players skip. */
  warning?: string;
}

export interface Enemy {
  id: string;
  name: string;
  maxHp: number;
  damage: number;
  tags: string[];
  /** Line spoken on death; used for story foreshadowing. */
  deathLine?: string;
}

export interface Zone {
  id: string;
  name: string;
  act: number;
  description: string;
  /** Enemy ids per stage. The last stage is the boss stage. */
  stages: string[][];
  essenceReward: number;
  idleEssencePerHour: number;
  perkSources: PerkSource[];
  /** Zone id that must be cleared first. */
  requires?: string;
}

export interface GameState {
  version: number;
  essence: number;
  /** Hidden 0-100 track shown only through the Evening Star. */
  corruption: number;
  metaLevels: Record<string, number>;
  clearedZones: string[];
  /** Epoch ms of the last time the game was running. */
  lastSeen: number;
  /** Story scenes already played. */
  seenScenes: string[];
}

export type ExpeditionStatus = 'ready' | 'choosing' | 'won' | 'lost';

/** One beat of a fight, in order. The UI turns these into sounds and animation. */
export type CombatEvent =
  | { type: 'heroStrike'; enemyId: string; crit: boolean; damage: number }
  | { type: 'enemyStrike'; enemyId: string; heroHpRatio: number; damage: number }
  | { type: 'enemyDeath'; enemyId: string; judged: boolean }
  | { type: 'heroDeath'; enemyId: string };

export interface Expedition {
  zoneId: string;
  stageIndex: number;
  heroHp: number;
  perkIds: string[];
  offer: string[];
  status: ExpeditionStatus;
  log: string[];
  rngState: number;
  corruptionGained: number;
  /** Events of the most recently fought stage. */
  lastEvents: CombatEvent[];
}
