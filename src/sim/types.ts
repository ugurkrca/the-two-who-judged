/**
 * Every number that shapes a fight. Path mechanics are stats too, so perks,
 * path bonuses and Constellation stars can all change them the same way.
 * Flags are 0 (off) or 1 (on).
 */
export const STAT_KEYS = [
  // core
  'maxHp',
  'power',
  'critChance',
  'critMultiplier',
  'armor',
  'ward',
  // Radiance (Vael): marks on enemies, Judgment at the threshold
  'radianceThreshold',
  'judgmentMultiplier',
  'marksPerHit',
  'critMarks',
  'marksWhenHit',
  'spreadingLight',
  'judgmentChain',
  // Burden (Haros): gained when hit, reduces damage, released by Unchain
  'burdenCap',
  'burdenReduction',
  'burdenPerHit',
  'burdenKeep',
  'unchainMultiplier',
  'unchainHealPerBurden',
  'startBurden',
  'unchainStun',
  // Prayer (old gods): fires every N rounds
  'prayerInterval',
  'prayerHeal',
  'prayerWard',
  'prayerSmite',
  'prayerPotency',
  'firstPrayerInstant',
  'prayerWardBonus',
  // duo perks and keystones
  'burningChains',
  'sanctifiedJudgment',
  'martyrsHymn',
  'noCrit',
  'penitent',
  // armor engravings
  'firstHitImmune',
  'judgmentWard',
  // the second entwined gifts
  'prayerMarks',
  'unchainPrays',
  'unchainMarkBonus',
  // Embers (Vael): hits set enemies burning
  'emberOnHit',
  'emberOnJudgment',
  'emberDamage',
  'emberKeep',
  // Riposte (Haros): strike back when struck
  'riposteChance',
  'riposteDamage',
  // Omens (the old gods): every few strikes, thunder hits every enemy
  'omenEvery',
  'omenDamage',
  'omenWard',
  // entwined gifts built on them
  'unchainEmbers',
  'prayerEmbers',
  'riposteMarks',
  'riposteHeal',
  'omenMarks',
  'omenBurden',
  // The Wall (Aren's own): shield, momentum, second wind, sunder
  'blockChance',
  'blockHeal',
  'momentumPerHit',
  'momentumMax',
  'momentumHalf',
  'critMomentum',
  'secondWind',
  'sunder',
  'blockMarks',
  'blockBurden',
  'blockRiposte',
  'prayerMomentum',
  'blockMomentum',
  'momentumKeep',
  // Myrrhane's defenses (only during a siege)
  'towerDamage',
  'archerDamage',
  'thorns',
  'bellHeal',
  // the companion who fights beside Aren
  'mercDamage',
  'mercPierce',
  'armorShred',
  // gifts that change abilities, the parry and Resolve (all 0 = unchanged; parryWindow is a multiplier)
  'dawnSpearSpread',
  'dawnSpearCost',
  'sunlanceAll',
  'sunlanceDelta',
  'flashMarks',
  'flashCooldown',
  'noonTurns',
  'judgmentResolve',
  'dragStun',
  'dragCooldown',
  'penanceDelta',
  'penanceCooldown',
  'stormHits',
  'stormBurdenLoss',
  'chainsLash',
  'chainsCost',
  'fullBurdenResolve',
  'pleaCancels',
  'pleaCooldown',
  'sanctuaryBlows',
  /** Line fights: a blow the gods turn onto another foe lands this much harder. */
  'turnedBonus',
  /** Line fights: extra Power on a Shove or Shield Bash collision. */
  'bumpBonus',
  /** Line fights (Burden): chains gained whenever a foe is hurt by another foe. */
  'collideBurden',
  /** Line fights (Radiance): Judgment also falls on the foe behind its target, at this share. */
  'judgmentBehind',
  'sanctuaryWardDelta',
  'hymnTurns',
  'hymnDelta',
  'ritesDelta',
  'ritesSmiteDelta',
  'prayerRandomSmite',
  'bashWard',
  'bashDelta',
  'counterTurns',
  'counterCooldown',
  'sunderExpose',
  'sunderCost',
  'lessonStrikes',
  'lessonDelta',
  'parryResolve',
  'parryWindow',
  'parryMarks',
  'parryBurden',
  'resolveMax',
  'resolveStart',
  'strikeResolve',
  // Kindled: hits on an already-marked enemy leave this many more marks
  'marksOnMarked',
  // Planted Feet: a parry builds momentum
  'parryMomentum',
  // Vael's Answer: each Judgment heals this share of Max HP
  'judgmentHeal',
  // Steady Hands: a guard holds back this much more of the blow
  'guardBonus',
  // Brennos's Masterwork: a perfect parry's riposte strikes this much harder
  'parryRiposte',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

export interface StatEffect {
  stat: StatKey;
  op: 'add' | 'mult';
  value: number;
  /** Marks the small cost that comes with a gift. */
  drawback?: boolean;
}

/** Gift sources map to build paths: vael = Radiance, haros = Burden, gods = Prayer. */
export type PerkSource = 'vael' | 'gods' | 'haros' | 'wall' | 'duo';
export type PathSource = Exclude<PerkSource, 'duo'>;

export interface Perk {
  id: string;
  name: string;
  source: PerkSource;
  /** Duo perks: the two paths that must both be owned. */
  requires?: PathSource[];
  /** The passive mechanic a gift belongs to (embers, riposte, omen). */
  mechanic?: string;
  /** Duo perks: mechanics Aren must already carry a gift of. */
  needs?: string[];
  /** Offered only in line fights (it works on the ranks). */
  lineOnly?: boolean;
  /** A gift that changes an ability: offered only while it is in the loadout. */
  ability?: AbilityId;
  /** Never offered (the curse of a cursed choice). */
  hidden?: boolean;
  /** Offered only when this story condition holds (see sim/story.ts). */
  requiresStory?: string;
  effects: StatEffect[];
  /** Positive pushes toward the fallen path, negative toward the hero path. */
  corruption: number;
  description: string;
  /** In line fights (the Playtest switch) the same effects do this instead. */
  lineDescription?: string;
  flavor: string;
  /** Vael's gifts carry a small warning most players skip. */
  warning?: string;
  /** The small cost that comes with the gift, shown on its card. */
  drawback?: string;
}

/**
 * Enemy traits (in tags): hollow (+25% from Judgment), swarm, zealot (heals the
 * front enemy every 3 rounds), brute (strikes every other round, harder),
 * relentless (+10% damage every 10 rounds), boss, cult, silence.
 */
export interface Enemy {
  id: string;
  name: string;
  maxHp: number;
  damage: number;
  armor?: number;
  tags: string[];
  /** Line spoken on death; used for story foreshadowing. */
  deathLine?: string;
  /** Voice line id for deathLine. */
  deathVoice?: string;
}

export interface Zone {
  id: string;
  name: string;
  act: number;
  description: string;
  /** Share of Unchain damage the zone's enemies shrug off (Haros's own prison resists his chains). */
  unchainResist?: number;
  /**
   * How the road leans for each path: Aren's Power and Max HP are multiplied by it
   * while he walks that path here. Fitted so every path is about as likely to fall.
   */
  lean?: Partial<Record<PathSource, number>>;
  /** Enemy ids per stage. The last stage is the boss stage. */
  stages: string[][];
  /** Line fights (the playtest switch): bigger packs for the same stages, so the ranks matter. Same length as `stages`. */
  lineStages?: string[][];
  /** Line fights: this zone's foe HP multiplier, in place of the default. */
  lineHp?: number;
  essenceReward: number;
  perkSources: PerkSource[];
  /** Zone id that must be cleared first. */
  requires?: string;
  /** Multiplies enemy HP and damage in this zone (default 1). */
  difficulty?: number;
  /** Story scene that must have played before the zone opens. */
  requiresScene?: string;
  /** A story condition (see sim/story.ts): side roads opened by a choice. */
  requiresStory?: string;
  /** A side road: off the main story. */
  side?: boolean;
  /** Corruption gained each time an expedition here ends. */
  corruptionPerRun?: number;
  /** Only on this path after the point of no return. */
  path?: 'hero' | 'fallen';
  /** Story act, used for grouping on the hub. */
  scenery?: string;
  /** Waves drawn at random from the stage pools (the Long Night); hidden from the road list. */
  siege?: boolean;
  /** The Long Night: endless waves; stages are pools by tier, bosses every fifth wave. */
  endless?: boolean;
  bosses?: string[];
}

export type StarBranch = 'core' | 'radiance' | 'burden' | 'prayer' | 'steel';

export interface Star {
  id: string;
  branch: StarBranch;
  name: string;
  description: string;
  kind: 'minor' | 'notable' | 'keystone';
  cost: number;
  /** Lit if any one of these is lit. */
  requires?: string[];
  /** Distance from the root along the branch, and side-by-side position at forks. */
  tier: number;
  lane: number;
  /** Stars in the same group exclude each other (forks, and the single keystone). */
  group?: string;
  effects: StatEffect[];
  /** In line fights (the Playtest switch), these replace `effects` and `description`. */
  lineEffects?: StatEffect[];
  lineDescription?: string;
}

export interface GameState {
  version: number;
  essence: number;
  /** Lit Constellation stars. */
  stars: string[];
  /** Only one keystone works at a time. */
  activeKeystone: string | null;
  clearedZones: string[];
  /** Epoch ms of the last time the game was running. */
  lastSeen: number;
  /** Story scenes already played. */
  seenScenes: string[];
  /** The active ability Aren takes on expeditions. */
  ability: AbilityId;
  /** The thief's stall (after the golden altar): its lot, and a gift waiting for the next road. */
  trader?: { visit: number; bought: boolean; pending: string | null };
  /** Ilias's lessons (if he stayed): lessons taken per ability, each a little more mastery for good. */
  lessons?: Partial<Record<AbilityId, number>>;
  /** An ability Brennos has tempered at the forge for the next road (bought in the hub). */
  forgeTemper?: AbilityId | null;
  /** false: the classic fights (Settings). Otherwise every fight is a line fight (see isLineFight). */
  lineCombat?: boolean;
  /** Steps of the Silence carried (0-5; 5 is Hollow). */
  silence: number;
  /** Steps of it ever cleansed (each makes the next dearer). */
  cleansed: number;
  /** Whether the Silence has ever touched Aren (for the achievements). */
  silenceEver: boolean;
  /** Starlight: lights the Constellation; earned by clearing stages for the first time. */
  starlight: number;
  /** Stages cleared at least once, by zone (how far each has been got): the source of Starlight. */
  stagesCleared: Record<string, number>;
  /** Abilities carried into fights (up to 4); empty = the deepest unlocked. */
  loadout: AbilityId[];
  /** Hub conversation topics already heard. */
  heardTopics: string[];
  /** Answers Aren gave in conversations, by topic id. */
  choices: Record<string, string>;
  /** Armors forged by the smith (armor id -> chosen engraving) and the one worn. */
  armory: {
    forged: Record<string, string>;
    equipped: string | null;
    tempers: Record<string, number>;
    /** Armors Brennos has made legendary. */
    legendary?: string[];
  };
  /** Chosen at the point of no return. */
  path: 'hero' | 'fallen' | null;
  /** Achievements earned, in order. */
  achievements: string[];
  /** Tutorial steps already shown. */
  tutorial: string[];
  /** The Long Night: best wave reached. */
  longNight: { best: number };
  /** Companions hired once and for good, the one at Aren's side, and their training. */
  mercs: { owned: string[]; active: string | null; levels: Record<string, number> };
  /** How many times the story has been finished. */
  newGamePlus: number;
}

export interface ArmorVariant {
  id: string;
  name: string;
  description: string;
  effects: StatEffect[];
}

export interface Armor {
  id: string;
  name: string;
  description: string;
  flavor: string;
  /** Story scene that makes the smith offer it. */
  unlockScene: string;
  cost: number;
  effects: StatEffect[];
  /** Corruption change each time an expedition ends while wearing it. */
  corruptionPerExpedition: number;
  variants: [ArmorVariant, ArmorVariant];
  /** The tree it belongs to: its abilities cost less while it is worn. */
  tree: StarBranch;
  /** Every armor has one visible cost. */
  drawback: string;
  /** With the tree's keystone, Brennos can make it legendary. */
  legendary: { name: string; description: string; effects: StatEffect[] };
}


export interface Merc {
  id: string;
  name: string;
  role: string;
  unlockScene: string;
  cost: number;
  description: string;
  flavor: string;
  drawback: string;
  /** Damage dealt each round to the front enemy, before training. */
  attack: number;
  /** Extra damage per training level. */
  perLevel: number;
  /** Ignores armor. */
  pierce?: boolean;
  effects: StatEffect[];
  corruptionPerExpedition?: number;
}

export type ExpeditionStatus = 'ready' | 'fighting' | 'choosing' | 'won' | 'lost';

/** One beat of a fight, in order. The UI turns these into sounds and animation. */
/** Every beat carries Aren's HP and Ward right after it, so the UI can show them live. */
/** `slot` is the enemy's place in the wave (names can repeat); `resolve` is Aren's after the event. */
export type CombatEvent = { round: number; hp: number; ward: number; slot?: number; resolve?: number; foeHp?: number } & (
  | { type: 'heroStrike'; enemyId: string; crit: boolean; damage: number; marks: number }
  /** Light from above. `by`: not Radiance's own Judgment but a prayer's smite, the Plea's answer, or the chains' lash. */
  | { type: 'judgment'; enemyId: string; damage: number; by?: 'kind' | 'plea' | 'lash' }
  | { type: 'unchain'; enemyId: string; damage: number; healed: number }
  | { type: 'prayer'; heal: number; warded: number; smite: number }
  | { type: 'enemyStrike'; enemyId: string; blocked: boolean; parried?: boolean; guard?: 'good' | 'misread'; heroHpRatio: number; damage: number; absorbed: number; burden: number }
  | { type: 'zealotHeal'; enemyId: string; amount: number }
  | { type: 'ability'; ability: AbilityId; enemyId: string; damage: number }
  | { type: 'defense'; kind: 'tower' | 'archer' | 'stakes' | 'bell'; enemyId: string; damage: number; heal: number }
  | { type: 'merc'; enemyId: string; damage: number }
  | { type: 'ember'; enemyId: string; damage: number; embers: number }
  | { type: 'riposte'; enemyId: string; damage: number }
  | { type: 'omen'; enemyId: string; damage: number; warded: number }
  | { type: 'block'; enemyId: string }
  | { type: 'secondWind'; enemyId: string; heal: number }
  | { type: 'enemyDeath'; enemyId: string }
  | { type: 'heroDeath'; enemyId: string }
  /** A chain dragged the enemy at `slot` to the front (the wave's order changes). */
  | { type: 'drag'; from: number }
  /** The Hymn of Mending heals at the end of a turn. */
  | { type: 'mend'; heal: number }
  /** A boss shrugs off a stun. */
  | { type: 'resist'; enemyId: string }
  /** Line fights: the foes at `from` and `to` traded places. */
  | { type: 'move'; from: number; to: number }
  /** Line fights: a foe hurt by another: a brute's slam, or a Shield Bash collision. */
  | { type: 'collide'; enemyId: string; damage: number; by: 'slam' | 'bump' | 'turned'; /** The slamming foe's place. */ from?: number }
);

/** Active abilities, one per Constellation branch. */
export type AbilityId =
  | 'steady-strike'
  | 'dawn-spear'
  | 'sunlance'
  | 'blinding-flash'
  | 'high-noon'
  | 'shoulder-chains'
  | 'drag-forward'
  | 'take-penance'
  | 'chain-storm'
  | 'desperate-plea'
  | 'sanctuary'
  | 'hymn-of-mending'
  | 'last-rites'
  | 'shield-bash'
  | 'counter-guard'
  | 'sunder'
  | 'brennos-lesson';

export interface Expedition {
  zoneId: string;
  stageIndex: number;
  heroHp: number;
  perkIds: string[];
  offer: string[];
  /** False for the starting gift, which does not move to the next stage. */
  offerAdvances: boolean;
  status: ExpeditionStatus;
  log: string[];
  rngState: number;
  /** Events of the most recently fought stage. */
  lastEvents: CombatEvent[];
  /** Rounds until the ability is ready again; carries over between stages. */
  abilityCooldown: number;
  /** Enemy ids actually fought in the last stage (waves can be drawn at random). */
  lastWave: string[];
  /** Offered gifts that come blessed (two levels at once). */
  blessed?: string[];
  /** The offered gift that comes cursed (three levels and a curse), if any. */
  cursed?: string | null;
  /** A cursed choice has been offered this expedition already. */
  cursedSeen?: boolean;
  /** Gift offers re-rolled for Essence this expedition (each costs more). */
  rerolls?: number;
  /** Hardships sworn before the road (each pays more Essence). */
  oaths?: import('./oaths').OathId[];
  /** Brennos's offer: the carried abilities, one of which he will temper. */
  temperOffer?: AbilityId[];
  /** How many times Brennos has tempered each ability this expedition. */
  tempers?: Partial<Record<AbilityId, number>>;
  /** The fight in progress, while status is 'fighting'. */
  duel?: import('./duel').Duel | null;
}
