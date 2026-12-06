import { describe, expect, it } from 'vitest';
import { fightStage } from './combat';
import { PERKS, ZONES, getEnemy, getZone } from './content';
import {
  choosePerk,
  fightNextStage,
  finishExpedition,
  heroStats,
  rollPerkOffer,
  startExpedition,
} from './expedition';
import { OFFLINE_CAP_MS, applyOfflineGains, computeOfflineGains } from './idle';
import { buyUpgrade, upgradeCost, META_UPGRADES } from './meta';
import { Rng } from './rng';
import { deserialize, newGame, serialize } from './state';
import { starLevel } from './star';
import { BASE_STATS, applyEffects } from './stats';
import type { Expedition, GameState } from './types';

const NOW = 1_800_000_000_000;

/** A hero strong enough to clear any zone, so flow tests don't depend on balance. */
const strongState = (): GameState => ({ ...newGame(NOW), metaLevels: { vigor: 200, edge: 200 } });

function playToEnd(state: GameState, exp: Expedition): Expedition {
  let e = exp;
  for (let guard = 0; guard < 100; guard++) {
    if (e.status === 'ready') e = fightNextStage(state, e);
    else if (e.status === 'choosing') e = choosePerk(e, e.offer[0]);
    else return e;
  }
  throw new Error('Expedition did not end');
}

describe('rng', () => {
  it('is deterministic for a seed and stays in [0, 1)', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 1000; i++) {
      const x = a.next();
      expect(x).toBe(b.next());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('stats', () => {
  it('applies additions before multipliers', () => {
    const s = applyEffects(BASE_STATS, [
      { stat: 'damage', op: 'mult', value: 2 },
      { stat: 'damage', op: 'add', value: 5 },
    ]);
    expect(s.damage).toBe(30);
  });

  it('clamps damage reduction and crit chance', () => {
    const s = applyEffects(BASE_STATS, [
      { stat: 'damageReduction', op: 'add', value: 5 },
      { stat: 'critChance', op: 'add', value: -1 },
    ]);
    expect(s.damageReduction).toBe(0.8);
    expect(s.critChance).toBe(0);
  });
});

describe('combat', () => {
  it('a strong hero wins and a weak hero loses', () => {
    const boss = [getEnemy('lapis-judge')];
    const strong = applyEffects(BASE_STATS, [{ stat: 'damage', op: 'add', value: 1000 }]);
    expect(fightStage(strong, strong.maxHp, boss, new Rng(1)).won).toBe(true);
    expect(fightStage(BASE_STATS, BASE_STATS.maxHp, boss, new Rng(1)).won).toBe(false);
  });

  it('execute threshold judges low-health enemies', () => {
    const stats = applyEffects(BASE_STATS, [{ stat: 'executeThreshold', op: 'add', value: 0.5 }]);
    const result = fightStage(stats, stats.maxHp, [getEnemy('temple-husk')], new Rng(3));
    expect(result.log.some((l) => l.includes('judges'))).toBe(true);
  });

  it('emits an ordered event stream that matches the outcome', () => {
    const enemies = [getEnemy('hollowed-pilgrim'), getEnemy('silence-hound')];
    const win = fightStage(BASE_STATS, BASE_STATS.maxHp, enemies, new Rng(5));
    expect(win.won).toBe(true);
    expect(win.events.filter((e) => e.type === 'enemyDeath').map((e) => e.enemyId)).toEqual([
      'hollowed-pilgrim',
      'silence-hound',
    ]);
    expect(win.events.some((e) => e.type === 'enemyStrike')).toBe(true);

    const lose = fightStage(BASE_STATS, BASE_STATS.maxHp, [getEnemy('lapis-judge')], new Rng(5));
    expect(lose.events.at(-1)?.type).toBe('heroDeath');
  });

  it('prints death lines for story enemies', () => {
    const strong = applyEffects(BASE_STATS, [{ stat: 'damage', op: 'add', value: 1000 }]);
    const result = fightStage(strong, strong.maxHp, [getEnemy('whisper-cultist')], new Rng(1));
    expect(result.log.join('\n')).toContain("didn't he tell you?");
  });
});

describe('perk offers', () => {
  it('offers distinct perks from the zone sources only, excluding owned ones', () => {
    const zone = getZone('myrrhane-outskirts');
    const owned = ['radiant-edge'];
    for (let seed = 0; seed < 50; seed++) {
      const offer = rollPerkOffer(zone, owned, new Rng(seed));
      expect(offer).toHaveLength(3);
      expect(new Set(offer).size).toBe(3);
      expect(offer).not.toContain('radiant-edge');
      for (const id of offer) {
        const perk = PERKS.find((p) => p.id === id)!;
        expect(zone.perkSources).toContain(perk.source);
      }
    }
  });
});

describe('expedition', () => {
  it('plays a full run, grants the reward, clears the zone and tracks corruption', () => {
    const state = strongState();
    const end = playToEnd(state, startExpedition(state, 'myrrhane-outskirts', 7));
    expect(end.status).toBe('won');

    const expectedCorruption = end.perkIds.reduce(
      (sum, id) => sum + PERKS.find((p) => p.id === id)!.corruption,
      0,
    );
    expect(end.corruptionGained).toBe(expectedCorruption);

    const { state: after, essence } = finishExpedition(state, end, NOW + 1);
    expect(essence).toBe(getZone('myrrhane-outskirts').essenceReward);
    expect(after.clearedZones).toContain('myrrhane-outskirts');
    expect(after.corruption).toBe(Math.max(0, expectedCorruption));
  });

  it('is deterministic for the same seed', () => {
    const state = strongState();
    const a = playToEnd(state, startExpedition(state, 'myrrhane-outskirts', 99));
    const b = playToEnd(state, startExpedition(state, 'myrrhane-outskirts', 99));
    expect(a.log).toEqual(b.log);
    expect(a.perkIds).toEqual(b.perkIds);
  });

  it('gives a partial reward on defeat', () => {
    const state = newGame(NOW);
    const exp: Expedition = {
      ...startExpedition(state, 'myrrhane-outskirts', 1),
      lastEvents: [],
      stageIndex: 2,
      status: 'lost',
    };
    const { essence, state: after } = finishExpedition(state, exp, NOW);
    expect(essence).toBe(Math.floor((30 * 0.5 * 2) / 5));
    expect(after.clearedZones).toHaveLength(0);
  });

  it('refuses locked zones', () => {
    expect(() => startExpedition(newGame(NOW), 'ur-sakkar', 1)).toThrow(/locked/);
  });

  it('meta upgrades raise hero stats', () => {
    const state = { ...newGame(NOW), metaLevels: { vigor: 2, edge: 1 } };
    const s = heroStats(state, []);
    expect(s.maxHp).toBe(120);
    expect(s.damage).toBe(12);
  });
});

describe('meta upgrades', () => {
  it('spends essence and raises the level; refuses when too poor', () => {
    const vigor = META_UPGRADES.find((u) => u.id === 'vigor')!;
    const rich = { ...newGame(NOW), essence: 100 };
    const after = buyUpgrade(rich, 'vigor')!;
    expect(after.metaLevels.vigor).toBe(1);
    expect(after.essence).toBe(100 - upgradeCost(vigor, 0));
    expect(buyUpgrade(newGame(NOW), 'vigor')).toBeNull();
  });
});

describe('idle', () => {
  it('earns nothing before any zone is cleared', () => {
    expect(computeOfflineGains(newGame(NOW), NOW + 3_600_000).essence).toBe(0);
  });

  it('caps offline gains at 8 hours', () => {
    const state = { ...newGame(NOW), clearedZones: ['myrrhane-outskirts'] };
    const gains = computeOfflineGains(state, NOW + 2 * OFFLINE_CAP_MS);
    expect(gains.capped).toBe(true);
    expect(gains.essence).toBeCloseTo(20 * 8);
    expect(applyOfflineGains(state, NOW + 1000).state.lastSeen).toBe(NOW + 1000);
  });
});

describe('save', () => {
  it('round-trips and rejects corrupt data', () => {
    const state = { ...newGame(NOW), essence: 12.5, clearedZones: ['road-east'] };
    expect(deserialize(serialize(state))).toEqual(state);
    expect(deserialize('not json')).toBeNull();
    expect(deserialize(JSON.stringify({ version: 999 }))).toBeNull();
    expect(deserialize(null)).toBeNull();
  });

  it('upgrades a version 1 save', () => {
    const v1 = { version: 1, essence: 5, corruption: 3, metaLevels: {}, clearedZones: [], lastSeen: NOW };
    expect(deserialize(JSON.stringify(v1))).toEqual({ ...v1, version: 2, seenScenes: [] });
  });
});

describe('evening star', () => {
  it('maps corruption to five levels', () => {
    expect([0, 19, 20, 59, 80, 100].map(starLevel)).toEqual([0, 0, 1, 2, 4, 4]);
  });
});

describe('content integrity', () => {
  it('has unique ids and valid references', () => {
    const ids = PERKS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const statKeys = Object.keys(BASE_STATS);
    for (const perk of PERKS) {
      expect(['vael', 'gods', 'haros']).toContain(perk.source);
      for (const e of perk.effects) {
        expect(statKeys).toContain(e.stat);
        expect(['add', 'mult']).toContain(e.op);
      }
    }
    for (const zone of ZONES) {
      expect(zone.stages.length).toBeGreaterThan(1);
      for (const stage of zone.stages) for (const id of stage) expect(() => getEnemy(id)).not.toThrow();
      if (zone.requires) expect(() => getZone(zone.requires!)).not.toThrow();
    }
  });
});
