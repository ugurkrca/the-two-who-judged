import { earnedFromState } from './achievements';
import type { GameState } from './types';
import { MERCS } from './mercs';
import { STARS, ZONES } from './content';
import scenesJson from '../data/scenes.json';

export const SAVE_VERSION = 17;

export function newGame(now: number): GameState {
  return {
    version: SAVE_VERSION,
    essence: 0,
    stars: [],
    activeKeystone: null,
    clearedZones: [],
    lastSeen: now,
    seenScenes: [],
    ability: 'steady-strike',
    loadout: [],
    starlight: 0,
    stagesCleared: {},
    silence: 0,
    cleansed: 0,
    silenceEver: false,
    heardTopics: [],
    choices: {},
    armory: { forged: {}, equipped: null, tempers: {} },
    path: null,
    newGamePlus: 0,
    mercs: { owned: [], active: null, levels: {} },
    longNight: { best: 0 },
    achievements: [],
    tutorial: [],
  };
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

/** Costs of the v2 flat upgrades, used to refund them when moving to the Constellation. */
const OLD_UPGRADES: Record<string, { base: number; growth: number }> = {
  vigor: { base: 20, growth: 1.5 },
  edge: { base: 25, growth: 1.5 },
  insight: { base: 40, growth: 1.6 },
};

export function refundOldUpgrades(levels: Record<string, number>): number {
  let total = 0;
  for (const [id, level] of Object.entries(levels)) {
    const u = OLD_UPGRADES[id];
    if (!u) continue;
    for (let l = 0; l < level; l++) total += Math.round(u.base * u.growth ** l);
  }
  return total;
}

/** Older save formats are upgraded step by step to the current one. */
function migrate(data: Record<string, unknown>): Record<string, unknown> {
  if (data.version === 1) data = { ...data, version: 2, seenScenes: [] };
  if (data.version === 2) {
    // v3 replaced flat upgrades with the Constellation: refund what was spent.
    const { metaLevels, ...rest } = data as { metaLevels?: Record<string, number>; essence?: number };
    const refund = refundOldUpgrades(metaLevels ?? {});
    data = { ...rest, version: 3, essence: (rest.essence ?? 0) + refund, stars: [], activeKeystone: null };
  }
  if (data.version === 3) data = { ...data, version: 4, ability: 'steady-strike' };
  if (data.version === 4) data = { ...data, version: 5, heardTopics: [], choices: {} };
  if (data.version === 5) data = { ...data, version: 6, armory: { forged: {}, equipped: null } };
  if (data.version === 6) {
    const armory = data.armory as GameState['armory'];
    data = { ...data, version: 7, armory: { ...armory, tempers: {} }, watch: 0 };
  }
  if (data.version === 7) data = { ...data, version: 8, path: null, newGamePlus: 0 };
  if (data.version === 8) {
    // v9 removed idle Essence and the Night Watch: refund what was spent on it
    const { watch, ...rest } = data as { watch?: number; essence?: number };
    let refund = 0;
    for (let l = 0; l < (watch ?? 0); l++) refund += Math.round(40 * 1.7 ** l);
    data = { ...rest, version: 9, essence: (rest.essence ?? 0) + refund };
  }
  if (data.version === 9) data = { ...data, version: 10, defenses: {}, siege: { sinceLast: 0, burned: [] } };
  if (data.version === 10) data = { ...data, version: 11, mercs: { owned: [], active: null, levels: {} } };
  if (data.version === 11) data = { ...data, version: 12, longNight: { best: 0 } };
  // existing players skip the tutorial and are credited what their save already proves
  if (data.version === 12) data = { ...data, version: 13, achievements: earnedFromState(data as unknown as GameState), tutorial: ['skipped'] };
  // v14: turn-based fights carry a loadout of abilities
  if (data.version === 13) data = { ...data, version: 14, loadout: [] };
  // v15: the sieges and Myrrhane's defenses are gone; what was spent on defenses comes back
  if (data.version === 14) {
    const { defenses, siege: _siege, ...rest } = data as { defenses?: Record<string, number>; siege?: unknown; essence?: number; achievements?: string[] };
    const base: Record<string, number> = { walls: 40, towers: 50, stakes: 45, bell: 60, archers: 80 };
    let refund = 0;
    for (const [id, level] of Object.entries(defenses ?? {})) for (let l = 0; l < level; l++) refund += Math.round((base[id] ?? 0) * 1.6 ** l);
    data = {
      ...rest,
      version: 15,
      essence: (rest.essence ?? 0) + refund,
      achievements: (rest.achievements ?? []).filter((a) => a !== 'walls-held' && a !== 'rebuilt'),
    };
  }
  // v16: Starlight lights the stars. What was spent on them comes back as Essence;
  // every stage already cleared gives its Starlight; the stars are put out to relight.
  if (data.version === 15) {
    const d = data as { stars?: string[]; essence?: number; clearedZones?: string[] };
    const lit = (d.stars ?? []).map((id) => STARS.find((x) => x.id === id)).filter((x): x is (typeof STARS)[number] => !!x);
    const stagesCleared: Record<string, number> = {};
    for (const id of d.clearedZones ?? []) {
      const z = ZONES.find((x) => x.id === id);
      if (z && !z.endless) stagesCleared[id] = z.stages.length;
    }
    data = {
      ...data,
      version: 16,
      essence: (d.essence ?? 0) + lit.reduce((sum, x) => sum + x.cost, 0),
      stars: [],
      activeKeystone: null,
      stagesCleared,
      starlight: Object.values(stagesCleared).reduce((a, b) => a + b, 0),
    };
    // the hidden corruption meter is gone: the Evening Star is read from the choices
    delete (data as { corruption?: number }).corruption;
  }
  // v17: the Silence
  if (data.version === 16) data = { ...data, version: 17, silence: 0, cleansed: 0, silenceEver: false };
  return data;
}

/** Returns null for missing, corrupt or unknown-version saves. */
export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const data = migrate(parsed as Record<string, unknown>) as Partial<GameState>;
    if (data.version !== SAVE_VERSION) return null;
    if (typeof data.essence !== 'number') return null;
    if (typeof data.lastSeen !== 'number' || !Array.isArray(data.clearedZones)) return null;
    if (!Array.isArray(data.stars) || !Array.isArray(data.seenScenes)) return null;
    if (data.activeKeystone !== null && typeof data.activeKeystone !== 'string') return null;
    if (typeof data.ability !== 'string' || !Array.isArray(data.loadout)) return null;
    if (typeof data.silence !== 'number' || typeof data.cleansed !== 'number') return null;
    if (typeof data.starlight !== 'number' || typeof data.stagesCleared !== 'object' || data.stagesCleared === null) return null;
    if (!Array.isArray(data.heardTopics) || typeof data.choices !== 'object' || data.choices === null) return null;
    if (typeof data.armory !== 'object' || data.armory === null || typeof data.armory.forged !== 'object') return null;
    if (typeof data.armory.tempers !== 'object') return null;
    if (typeof data.newGamePlus !== 'number') return null;
    if (typeof data.mercs !== 'object' || data.mercs === null || !Array.isArray(data.mercs.owned)) return null;
    if (typeof data.longNight !== 'object' || data.longNight === null) return null;
    if (!Array.isArray(data.achievements) || !Array.isArray(data.tutorial)) return null;
    return data as GameState;
  } catch {
    return null;
  }
}

/**
 * New Game+: the story starts again (another path can be chosen) while the
 * Constellation, armory, Night Watch and Essence carry over. Enemies grow
 * stronger with every cycle.
 */
export function startNewGamePlus(state: GameState, now: number): GameState {
  return {
    ...state,
    clearedZones: [],
    seenScenes: ['prologue'],
    heardTopics: [],
    choices: {},
    path: null,
    // the stages give their Starlight again
    stagesCleared: {},
    newGamePlus: state.newGamePlus + 1,
    lastSeen: now,
  };
}

/** Endless Essence, for the sandbox. */
export const SANDBOX_ESSENCE = 10_000_000;

/**
 * The sandbox: every story scene seen, every zone cleared, every companion met,
 * and Essence without end, so anything can be tried at once. Kept in its own save.
 */
export function sandboxGame(now: number, path: 'hero' | 'fallen' = 'hero'): GameState {
  const scenes = (scenesJson as { id: string }[]).map((sc) => sc.id);
  return {
    ...newGame(now),
    essence: SANDBOX_ESSENCE,
    starlight: 999,
    seenScenes: scenes,
    clearedZones: ZONES.filter((z) => !z.siege).map((z) => z.id),
    path,
    tutorial: ['skipped'],
    mercs: { owned: MERCS.map((m) => m.id), active: null, levels: {} },
  };
}
