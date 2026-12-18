import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, earnedFromExpedition, earnedFromStage, earnedFromState } from './achievements';
import { ABILITIES, LOADOUT_SLOTS, MASTERY_PER_STAR, abilityKit, getAbility, isAbilityUnlocked } from './abilities';
import {
  REENGRAVE_COST,
  TEMPER_ARMOR,
  TEMPER_HP,
  equipArmor,
  forgeArmor,
  getArmor,
  isArmorOffered,
  temperArmor,
  temperCost,
  makeLegendary,
} from './armory';
import { fightStage, type ActivePaths } from './combat';
import { PARRY_RESOLVE, RESOLVE_MAX, RESOLVE_START, STRIKE_RESOLVE, canUse, enemyPhase, pendingAttack, playerPhase, startDuel, stepDuel, takeTurn } from './duel';
import {
  canUnlight,
  constellationEffects,
  lightStar,
  resetConstellation,
  setActiveKeystone,
  starStatus,
  startingGiftSources,
  unlightStar,
  starCost,
} from './constellation';
import { ENEMIES, PERKS, STARS, ZONES, getEnemy, getPerk, getStar, getZone } from './content';
import {
  buildHero,
  choosePerk,
  fightNextStage,
  finishExpedition,
  isZoneUnlocked,
  isZoneVisible,
  pathCounts,
  rollPerkOffer,
  startExpedition,
  withdrawExpedition,
} from './expedition';
import { Rng } from './rng';
import { storyWhen, iliasStays } from './story';
import { cleanse, cleanseCost } from './silence';
import { dailyRoad } from './daily';
import { FORGE_TEMPER_COST, buyForgeTemper, lessonCost, takeLesson } from './spend';
import { beginStage, offeringCost, rerollCost, rerollOffer } from './expedition';
import { TRADER_PRICE, buyFromTrader, traderStock } from './trader';
import { SAVE_VERSION, deserialize, newGame, refundOldUpgrades, serialize, startNewGamePlus } from './state';
import { hireMerc, trainMerc } from './mercs';
import { starLevel, storyLean } from './star';
import { BASE_STATS, applyEffects } from './stats';
import { STAT_KEYS, type Enemy, type Expedition, type GameState, type Stats } from './types';

const NOW = 1_800_000_000_000;
const NONE: ActivePaths = { radiance: false, burden: false, prayer: false };
const dummy = (over: Partial<Enemy> = {}): Enemy => ({ id: 'dummy', name: 'Dummy', maxHp: 1000, damage: 5, tags: [], ...over });
const stats = (over: Partial<Stats> = {}): Stats => applyEffects({ ...BASE_STATS, ...over }, []);

/** A hero strong enough to clear any zone, so flow tests don't depend on balance. */
const strongState = (): GameState => ({
  ...newGame(NOW),
  seenScenes: ['a2-haros'],
  stars: ['core-first-light'],
});
const strongStats: Partial<Stats> = { power: 2000, maxHp: 100000 };

function playToEnd(state: GameState, exp: Expedition): Expedition {
  let e = exp;
  for (let guard = 0; guard < 100; guard++) {
    if (e.status === 'ready') e = fightNextStage(state, e);
    else if (e.status === 'choosing') e = choosePerk(state, e, e.offer[0]);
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
      { stat: 'power', op: 'mult', value: 2 },
      { stat: 'power', op: 'add', value: 5 },
    ]);
    expect(s.power).toBe(30);
  });

  it('keystone noCrit removes crits; burden reduction never reaches immunity', () => {
    const s = applyEffects(BASE_STATS, [
      { stat: 'noCrit', op: 'add', value: 1 },
      { stat: 'critChance', op: 'add', value: 0.5 },
      { stat: 'burdenReduction', op: 'add', value: 1 },
    ]);
    expect(s.critChance).toBe(0);
    expect(s.burdenReduction * s.burdenCap).toBeLessThanOrEqual(0.75);
  });
});

describe('combat', () => {
  it('armor reduces every hit but never below 1', () => {
    const r = fightStage(stats({ power: 3 }), 100, [dummy({ maxHp: 5, armor: 10 })], new Rng(1), NONE);
    const strikes = r.events.filter((e) => e.type === 'heroStrike');
    expect(strikes.every((e) => e.type === 'heroStrike' && e.damage === 1)).toBe(true);
  });

  it('Radiance builds marks and fires Judgment at the threshold', () => {
    const r = fightStage(stats({ critChance: 0 }), 100, [dummy()], new Rng(1), { ...NONE, radiance: true });
    const firstJudgment = r.events.findIndex((e) => e.type === 'judgment');
    const strikesBefore = r.events.slice(0, firstJudgment).filter((e) => e.type === 'heroStrike').length;
    expect(strikesBefore).toBe(BASE_STATS.radianceThreshold);
    const j = r.events[firstJudgment];
    // power x multiplier, plus 5% of the target's Max HP
    expect(j.type === 'judgment' && j.damage).toBe(Math.round(BASE_STATS.power * BASE_STATS.judgmentMultiplier + 0.05 * dummy().maxHp));
  });

  it('hollow enemies take more from Judgment', () => {
    const plain = fightStage(stats({ critChance: 0 }), 100, [dummy()], new Rng(1), { ...NONE, radiance: true });
    const hollow = fightStage(stats({ critChance: 0 }), 100, [dummy({ tags: ['hollow'] })], new Rng(1), { ...NONE, radiance: true });
    const dmg = (r: typeof plain) => r.events.find((e) => e.type === 'judgment')!;
    expect((dmg(hollow) as { damage: number }).damage).toBeGreaterThan((dmg(plain) as { damage: number }).damage);
  });

  it('Burden grows when hit, reduces damage and Unchains at the cap', () => {
    const r = fightStage(stats({ maxHp: 10000 }), 10000, [dummy({ damage: 20 })], new Rng(1), { ...NONE, burden: true });
    const strikes = r.events.filter((e) => e.type === 'enemyStrike') as Array<{ damage: number; burden: number }>;
    expect(strikes[0].damage).toBe(20);
    expect(strikes[5].damage).toBeLessThan(20);
    expect(r.events.some((e) => e.type === 'unchain')).toBe(true);
  });

  it('prayers fire every interval and heal', () => {
    const r = fightStage(stats({ maxHp: 200 }), 100, [dummy({ maxHp: 200, damage: 1 })], new Rng(1), { ...NONE, prayer: true });
    const prayers = r.events.filter((e) => e.type === 'prayer');
    const strikes = r.events.filter((e) => e.type === 'heroStrike').length;
    expect(prayers.length).toBe(Math.floor(strikes / BASE_STATS.prayerInterval));
    expect(prayers.some((p) => p.type === 'prayer' && p.heal > 0)).toBe(true);
  });

  it('penitent blocks healing', () => {
    const r = fightStage(stats({ maxHp: 200, penitent: 1 }), 100, [dummy({ maxHp: 200, damage: 1 })], new Rng(1), { ...NONE, prayer: true });
    expect(r.events.every((e) => e.type !== 'prayer' || e.heal === 0)).toBe(true);
  });

  it('zealots heal the enemy in front', () => {
    const r = fightStage(stats({ maxHp: 10000 }), 10000, [dummy({ maxHp: 500, damage: 1 }), dummy({ id: 'z', tags: ['zealot'] })], new Rng(1), NONE);
    expect(r.events.some((e) => e.type === 'zealotHeal')).toBe(true);
  });

  it('brutes strike every other round', () => {
    const r = fightStage(stats({ maxHp: 10000 }), 10000, [dummy({ maxHp: 200, damage: 3, tags: ['brute'] })], new Rng(1), NONE);
    const rounds = r.events.filter((e) => e.type === 'heroStrike').length;
    const strikes = r.events.filter((e) => e.type === 'enemyStrike').length;
    expect(strikes).toBeLessThanOrEqual(Math.ceil(rounds / 2));
  });

  it('emits deaths in order and a hero death on defeat', () => {
    const win = fightStage(BASE_STATS, 100, [getEnemy('hollowed-pilgrim'), getEnemy('silence-hound')], new Rng(5), NONE);
    expect(win.won).toBe(true);
    expect(win.events.filter((e) => e.type === 'enemyDeath').map((e) => e.enemyId)).toEqual(['hollowed-pilgrim', 'silence-hound']);
    const lose = fightStage(BASE_STATS, 100, [getEnemy('lapis-judge')], new Rng(5), NONE);
    expect(lose.events.at(-1)?.type).toBe('heroDeath');
  });

  it('prints labelled death lines for story enemies', () => {
    const r = fightStage(stats({ power: 1000 }), 100, [getEnemy('whisper-cultist')], new Rng(1), NONE);
    expect(r.log.join('\n')).toContain(`Whisper Cultist: "The Well... didn't he tell you?"`);
  });
});

describe('paths and offers', () => {
  it('path bonuses switch on at 2 and 4 gifts', () => {
    const state = newGame(NOW);
    const two = buildHero(state, ['radiant-edge', 'envoys-grace']);
    expect(two.stats.radianceThreshold).toBe(BASE_STATS.radianceThreshold - 1);
    expect(two.paths.radiance).toBe(true);
    const four = buildHero(state, ['radiant-edge', 'envoys-grace', 'spreading-light', 'searing-gaze']);
    expect(four.stats.judgmentChain).toBe(1);
  });

  it('gifts level up: the good part grows by half a level, the cost does not', () => {
    const one = buildHero(newGame(NOW), ['lantern-of-the-envoy']).stats;
    const two = buildHero(newGame(NOW), ['lantern-of-the-envoy', 'lantern-of-the-envoy']).stats;
    expect(two.judgmentMultiplier - BASE_STATS.judgmentMultiplier).toBeCloseTo(1.5 * (one.judgmentMultiplier - BASE_STATS.judgmentMultiplier));
    expect(two.maxHp).toBe(one.maxHp);
  });

  it('ability gifts come only for carried abilities, one per offer; hidden gifts never', () => {
    const zone = getZone('ur-sakkar');
    for (let seed = 0; seed < 200; seed++) {
      const offer = rollPerkOffer(zone, [], new Rng(seed), 3, undefined, 0, ['dawn-spear', 'sunlance']);
      const abilityGifts = offer.filter((id) => getPerk(id).ability);
      expect(abilityGifts.length).toBeLessThanOrEqual(1);
      for (const id of abilityGifts) expect(['dawn-spear', 'sunlance']).toContain(getPerk(id).ability);
      expect(offer).not.toContain('cursed-bargain');
    }
  });

  it('offers distinct perks from the zone sources only; duo perks need both paths', () => {
    const zone = getZone('myrrhane-outskirts');
    for (let seed = 0; seed < 60; seed++) {
      // a gift at its last level is not offered again (below that it can come back to level up)
      const offer = rollPerkOffer(zone, ['radiant-edge', 'radiant-edge', 'radiant-edge'], new Rng(seed));
      expect(new Set(offer).size).toBe(offer.length);
      expect(offer).not.toContain('radiant-edge');
      for (const id of offer) {
        const p = getPerk(id);
        expect(p.source).not.toBe('haros');
        if (p.source === 'duo') expect(p.id).toBe('sanctified-judgment');
      }
    }
    const ur = getZone('ur-sakkar');
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) rollPerkOffer(ur, ['radiant-edge', 'penance'], new Rng(seed)).forEach((id) => seen.add(id));
    expect(seen.has('burning-chains')).toBe(true);
    expect(seen.has('martyrs-hymn')).toBe(false);
  });
});

describe('expedition', () => {
  it('gives one Starlight per stage cleared for the first time, never twice', () => {
    const state = strongState();
    const lost: Expedition = { ...startExpedition(state, 'myrrhane-outskirts', 7), status: 'lost', stageIndex: 2 };
    const first = finishExpedition(state, lost, NOW);
    expect(first.starlight).toBe(2);
    const again = finishExpedition(first.state, lost, NOW);
    expect(again.starlight).toBe(0);
    const won: Expedition = { ...startExpedition(state, 'myrrhane-outskirts', 7), status: 'won', stageIndex: 5 };
    const done = finishExpedition(first.state, won, NOW);
    expect(done.starlight).toBe(3);
    expect(done.state.starlight).toBe(state.starlight + 5);
  });

  it('a very strong hero clears the boss stage and the zone', () => {
    const hero = stats(strongStats);
    const r = fightStage(hero, hero.maxHp, [getEnemy('lapis-judge')], new Rng(3), NONE);
    expect(r.won).toBe(true);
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
    const exp: Expedition = { ...startExpedition(state, 'myrrhane-outskirts', 1), stageIndex: 2, status: 'lost' };
    const { essence, state: after } = finishExpedition(state, exp, NOW);
    expect(essence).toBe(Math.round((45 * 0.5 * 2) / 5));
    expect(after.clearedZones).toHaveLength(0);
  });

  it('refuses locked zones', () => {
    expect(() => startExpedition(newGame(NOW), 'ur-sakkar', 1)).toThrow(/locked/);
  });

  it('a lit branch grants a starting gift that does not skip a stage', () => {
    const state: GameState = { ...newGame(NOW), stars: ['core-first-light', 'pra-candle', 'pra-litany', 'pra-veil'] };
    expect(startingGiftSources(state)).toEqual(['gods']);
    const exp = startExpedition(state, 'myrrhane-outskirts', 4);
    expect(exp.status).toBe('choosing');
    expect(exp.offer.every((id) => getPerk(id).source === 'gods')).toBe(true);
    const chosen = choosePerk(state, exp, exp.offer[0]);
    expect(chosen.stageIndex).toBe(0);
    expect(chosen.status).toBe('ready');
  });
});

describe('abilities', () => {
  const ALL = ABILITIES.map((a) => ({ ...a, mastery: 1 }));
  const duelOf = (enemies: Enemy[], st = stats({ maxHp: 10000 }), hp = 10000) => startDuel(st, hp, enemies, 1, NONE, ALL).duel;

  it('abilities spend Resolve and then wait out their cooldown', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000, damage: 1 })], st);
    d.resolve = 10;
    const bash = getAbility('shield-bash');
    stepDuel(d, st, NONE, { kind: 'ability', id: 'shield-bash', target: 0 });
    expect(d.resolve).toBe(10 - bash.cost);
    expect(canUse(d, bash)).toBe(false);
    expect(() => stepDuel(d, st, NONE, { kind: 'ability', id: 'shield-bash', target: 0 })).toThrow();
    for (let i = 1; i < bash.cooldown; i++) stepDuel(d, st, NONE, { kind: 'strike', target: 0 });
    expect(canUse(d, bash)).toBe(true);
  });

  it('strikes and bracing gather Resolve; nothing is spent without enough of it', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000, damage: 1 })], st);
    expect(d.resolve).toBe(RESOLVE_START);
    stepDuel(d, st, NONE, { kind: 'strike', target: 0 });
    expect(d.resolve).toBe(RESOLVE_START + STRIKE_RESOLVE);
    stepDuel(d, st, NONE, { kind: 'strike', target: 0 });
    expect(d.resolve).toBe(Math.min(RESOLVE_MAX, RESOLVE_START + 2 * STRIKE_RESOLVE));
    const e = duelOf([dummy()], st);
    e.resolve = 0;
    expect(() => stepDuel(e, st, NONE, { kind: 'ability', id: 'dawn-spear', target: 0 })).toThrow();
  });

  it('each path ability triggers its mechanic even without the path', () => {
    const one = (id: Parameters<typeof getAbility>[0]) => {
      const st = stats({ maxHp: 10000 });
      const d = duelOf([dummy({ maxHp: 5000 })], st, 5000);
      d.resolve = 10;
      return stepDuel(d, st, NONE, { kind: 'ability', id, target: 0 });
    };
    expect(one('dawn-spear').some((e) => e.type === 'judgment')).toBe(true);
    expect(one('shoulder-chains').some((e) => e.type === 'unchain')).toBe(true);
    expect(one('desperate-plea').some((e) => e.type === 'prayer' && e.heal > 0)).toBe(true);
  });

  it('enemies show their intent and do what they showed', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000, damage: 10, tags: ['brute'] }), dummy({ id: 'back', maxHp: 5000, damage: 10 })], st);
    expect(d.foes[0].intent.kind).toBe('gather');
    expect(d.foes[1].intent.kind).toBe('wait');
    const quiet = stepDuel(d, st, NONE, { kind: 'strike', target: 0 });
    expect(quiet.some((e) => e.type === 'enemyStrike')).toBe(false);
    expect(d.foes[0].intent).toMatchObject({ kind: 'heavy', damage: 20 });
    // the heavy blow lands as shown
    const heavy = stepDuel(d, st, NONE, { kind: 'strike', target: 0 });
    const blow = heavy.find((e) => e.type === 'enemyStrike') as { damage: number; absorbed: number };
    expect(blow.damage + blow.absorbed).toBe(20);
  });

  it('a stunned foe loses its action, and one that steps up waits a round', () => {
    const st = stats({ maxHp: 10000, power: 1000 });
    const d = duelOf([dummy({ maxHp: 10 }), dummy({ id: 'next', maxHp: 5000 })], st);
    // the front dies; the one behind steps up and does not strike this round
    const first = stepDuel(d, st, NONE, { kind: 'strike', target: 0 });
    expect(first.some((e) => e.type === 'enemyStrike')).toBe(false);
    expect(d.foes[1].intent.kind).toBe('strike');
    const e = duelOf([dummy({ maxHp: 50000 })], stats({ maxHp: 10000 }));
    e.resolve = 10;
    const bashed = stepDuel(e, stats({ maxHp: 10000 }), NONE, { kind: 'ability', id: 'shield-bash', target: 0 });
    expect(bashed.some((x) => x.type === 'enemyStrike')).toBe(false);
  });

  it('the player may strike a foe behind the front', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000 }), dummy({ id: 'z', maxHp: 5000, tags: ['zealot'] })], st);
    const ev = stepDuel(d, st, NONE, { kind: 'strike', target: 1 });
    expect(ev.find((e) => e.type === 'heroStrike')?.slot).toBe(1);
    expect(d.foes[1].hp).toBeLessThan(5000);
  });

  it('a duel is plain data: a copied turn leaves the original untouched', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000 })], st);
    const before = JSON.stringify(d);
    const { duel } = takeTurn(d, st, NONE, { kind: 'strike', target: 0 });
    expect(JSON.stringify(d)).toBe(before);
    expect(duel.round).toBe(2);
  });

  it('deeper abilities need more stars; the capstone needs the keystone; the kit holds four', () => {
    const rad = STARS.filter((x) => x.branch === 'radiance');
    const base: GameState = { ...newGame(NOW), stars: rad.slice(0, 3).map((x) => x.id) };
    expect(isAbilityUnlocked(base, 'sunlance')).toBe(true);
    expect(isAbilityUnlocked(base, 'blinding-flash')).toBe(false);
    expect(isAbilityUnlocked(base, 'high-noon')).toBe(false);
    const all: GameState = { ...base, stars: rad.map((x) => x.id) };
    expect(isAbilityUnlocked(all, 'high-noon')).toBe(true);
    const kit = abilityKit(all);
    expect(kit).toHaveLength(LOADOUT_SLOTS);
    expect(kit[0].mastery).toBeCloseTo(1 + MASTERY_PER_STAR * rad.length);
    expect(abilityKit({ ...all, loadout: ['steady-strike', 'sunlance'] }).map((a) => a.id)).toEqual(['steady-strike', 'sunlance']);
  });

  it('a timed parry takes no damage, answers with a riposte and gathers Resolve', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000, damage: 40 })], st);
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    expect(pendingAttack(d)).toMatchObject({ slot: 0, heavy: false, unblockable: false });
    const before = d.resolve;
    const ev = enemyPhase(d, st, NONE, 'perfect');
    const blow = ev.find((e) => e.type === 'enemyStrike') as { damage: number; parried: boolean };
    expect(blow.damage).toBe(0);
    expect(blow.parried).toBe(true);
    expect(ev.some((e) => e.type === 'riposte')).toBe(true);
    expect(d.resolve).toBe(before + PARRY_RESOLVE);
  });

  it('a guard halves the blow; a parry against a violet blow is a misread and lands harder', () => {
    const st = stats({ maxHp: 10000 });
    const blowWith = (parry: 'none' | 'good' | 'misread' | 'perfect', tags: string[] = []) => {
      const d = duelOf([dummy({ maxHp: 50000, damage: 40, tags })], st);
      d.firstHitBlocked = true;
      playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      return (enemyPhase(d, st, NONE, parry).find((e) => e.type === 'enemyStrike') as { damage: number }).damage;
    };
    expect(blowWith('good')).toBe(20);
    expect(blowWith('misread')).toBe(60);
    // a boss's every other heavy blow cannot be parried: a perfect press is a misread
    const boss = duelOf([dummy({ maxHp: 90000, damage: 40, tags: ['boss'] })], st);
    boss.firstHitBlocked = true;
    const heavies: { unblockable: boolean; damage: number }[] = [];
    for (let i = 0; i < 12 && heavies.length < 2; i++) {
      playerPhase(boss, st, NONE, { kind: 'strike', target: 0 });
      const intent = { ...boss.foes[0].intent };
      const hit = enemyPhase(boss, st, NONE, intent.kind === 'heavy' ? 'perfect' : 'none').find((e) => e.type === 'enemyStrike') as { damage: number } | undefined;
      if (intent.kind === 'heavy') heavies.push({ unblockable: !!intent.unblockable, damage: hit?.damage ?? 0 });
    }
    expect(heavies.map((h) => h.unblockable)).toEqual([false, true]);
    expect(heavies[0].damage).toBe(0);
    expect(heavies[1].damage).toBeGreaterThan(40);
  });

  it('Drag Forward pulls a foe from the back; nobody strikes that turn', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ id: 'front', maxHp: 5000, damage: 10 }), dummy({ id: 'healer', maxHp: 5000, tags: ['zealot'] })], st);
    d.resolve = 10;
    const ev = stepDuel(d, st, NONE, { kind: 'ability', id: 'drag-forward', target: 1 });
    expect(d.foes[0].def.id).toBe('healer');
    expect(ev.some((e) => e.type === 'drag')).toBe(true);
    expect(ev.some((e) => e.type === 'enemyStrike')).toBe(false);
  });

  it('Sunder strips armor, Last Rites finishes the dying, Penance fills Resolve', () => {
    const st = stats({ maxHp: 10000 });
    const d = duelOf([dummy({ maxHp: 5000, armor: 4 })], st);
    d.resolve = 10;
    stepDuel(d, st, NONE, { kind: 'ability', id: 'sunder', target: 0 });
    expect(d.foes[0].sundered).toBe(4);
    const e = duelOf([dummy({ maxHp: 1000 })], st);
    e.foes[0].hp = 200;
    e.resolve = 10;
    stepDuel(e, st, NONE, { kind: 'ability', id: 'last-rites', target: 0 });
    expect(e.over).toBe('won');
    const f = duelOf([dummy({ maxHp: 5000, damage: 1 })], st);
    f.resolve = 0;
    playerPhase(f, st, NONE, { kind: 'ability', id: 'take-penance', target: 0 });
    expect(f.resolve).toBe(RESOLVE_MAX);
    expect(f.hp).toBe(10000 - 1000);
  });

  it('abilities not carried cannot be used', () => {
    const st = stats({ maxHp: 10000 });
    const d = startDuel(st, 10000, [dummy()], 1, NONE, []).duel;
    d.resolve = 10;
    expect(() => stepDuel(d, st, NONE, { kind: 'ability', id: 'sunder', target: 0 })).toThrow();
  });

  it('path abilities unlock with two stars in their branch', () => {
    const s: GameState = { ...newGame(NOW), stars: ['core-first-light', 'rad-lumen'] };
    expect(isAbilityUnlocked(s, 'steady-strike')).toBe(true);
    expect(isAbilityUnlocked(s, 'dawn-spear')).toBe(false);
    expect(isAbilityUnlocked({ ...s, stars: [...s.stars, 'rad-lingering'] }, 'dawn-spear')).toBe(true);
    expect(isAbilityUnlocked({ ...s, stars: ['bur-shackle', 'bur-endure'] }, 'shoulder-chains')).toBe(false);
    expect(ABILITIES).toHaveLength(17);
    for (const b of ['radiance', 'burden', 'prayer', 'steel']) expect(ABILITIES.filter((a) => a.branch === b).map((a) => a.tier)).toEqual([1, 2, 3, 4]);
  });
});

describe('armory', () => {
  // a tree needs 3 stars before Brennos forges its armor
  const met: GameState = { ...newGame(NOW), essence: 500, seenScenes: ['smith-meet'], stars: ['stl-grip', 'stl-shieldwork', 'stl-scars'] };

  it('offers armors as the story unlocks them', () => {
    expect(isArmorOffered(met, 'guards-cuirass')).toBe(true);
    expect(isArmorOffered(met, 'gilded-mail')).toBe(false);
    expect(isArmorOffered({ ...met, seenScenes: ['smith-meet', 'a1-end'] }, 'gilded-mail')).toBe(true);
    expect(isArmorOffered(newGame(NOW), 'guards-cuirass')).toBe(false);
  });

  it('forges, equips, re-engraves for a smaller fee, and applies the effects', () => {
    let s = forgeArmor(met, 'guards-cuirass', 'quick')!;
    expect(s.essence).toBe(500 - getArmor('guards-cuirass').cost);
    expect(s.armory.equipped).toBe('guards-cuirass');
    expect(buildHero(s, []).stats.armor).toBe(2);
    expect(buildHero(s, []).stats.critChance).toBeCloseTo(BASE_STATS.critChance + 0.08);
    s = forgeArmor(s, 'guards-cuirass', 'hold')!;
    expect(s.essence).toBe(500 - getArmor('guards-cuirass').cost - REENGRAVE_COST);
    expect(buildHero(s, []).stats.firstHitImmune).toBe(1);
    expect(buildHero(equipArmor(s, null), []).stats.armor).toBe(0);
  });

  it('Hold the Line blocks the first blow of a stage', () => {
    const r = fightStage(stats({ maxHp: 1000, firstHitImmune: 1 }), 1000, [dummy({ damage: 30 })], new Rng(1), NONE);
    const strikes = r.events.filter((e) => e.type === 'enemyStrike') as Array<{ damage: number; absorbed: number }>;
    expect(strikes[0].damage).toBe(0);
    expect(strikes[1].damage).toBe(30);
  });

});

describe('essence sinks', () => {
  it("an armor needs its tree trained; wearing it makes the tree's abilities cheaper; it can become legendary", () => {
    const bare: GameState = { ...newGame(NOW), essence: 5000, seenScenes: ['smith-meet'] };
    expect(forgeArmor(bare, 'guards-cuirass', 'quick')).toBeNull();
    const steel: GameState = { ...bare, stars: ['core-first-light', 'stl-grip', 'stl-shieldwork', 'stl-scars'] };
    const worn = forgeArmor(steel, 'guards-cuirass', 'quick')!;
    const bash = (s: GameState) => abilityKit({ ...s, loadout: ['shield-bash'] })[0];
    expect(bash(worn).cost).toBe(getAbility('shield-bash').cost - 1);
    expect(bash(worn).mastery).toBeGreaterThan(bash(steel).mastery);
    expect(makeLegendary(worn, 'guards-cuirass')).toBeNull();
    const keyed = { ...worn, stars: [...worn.stars, 'stl-edge', 'stl-unbroken'] };
    const legend = makeLegendary(keyed, 'guards-cuirass')!;
    expect(buildHero(legend, []).stats.blockChance).toBeGreaterThan(buildHero(keyed, []).stats.blockChance);
  });

  it('tempering hardens the worn armor and grows in cost', () => {
    let s: GameState = { ...newGame(NOW), essence: 5000, seenScenes: ['smith-meet'], stars: ['stl-grip', 'stl-shieldwork', 'stl-scars'] };
    s = forgeArmor(s, 'guards-cuirass', 'quick')!;
    const before = buildHero(s, []).stats;
    s = temperArmor(s, 'guards-cuirass')!;
    s = temperArmor(s, 'guards-cuirass')!;
    const after = buildHero(s, []).stats;
    expect(after.maxHp - before.maxHp).toBe(2 * TEMPER_HP);
    expect(after.armor - before.armor).toBeCloseTo(2 * TEMPER_ARMOR);
    expect(temperCost(1)).toBeGreaterThan(temperCost(0));
    expect(temperArmor(s, 'gilded-mail')).toBeNull();
  });

});

describe('no idle', () => {
  it('a v8 save drops the Night Watch and refunds it', () => {
    const v8 = { ...newGame(NOW), version: 8, essence: 10, watch: 2 };
    const up = deserialize(JSON.stringify(v8))!;
    expect(up.version).toBe(SAVE_VERSION);
    expect(up.essence).toBe(10 + 40 + 68);
    expect('watch' in up).toBe(false);
  });
});

describe('the sieges are gone', () => {
  it('a v14 save loses its defenses and sieges and gets back what the defenses cost', () => {
    const v14 = { ...newGame(NOW), version: 14, essence: 10, defenses: { walls: 2, towers: 1 }, siege: { sinceLast: 2, burned: ['forge'] }, achievements: ['walls-held', 'first-night'] };
    const up = deserialize(JSON.stringify(v14))!;
    expect(up.version).toBe(SAVE_VERSION);
    expect('defenses' in up).toBe(false);
    expect('siege' in up).toBe(false);
    expect(up.essence).toBe(10 + 40 + Math.round(40 * 1.6) + 50);
    expect(up.achievements).toEqual(['first-night']);
  });

  it('towers and stakes damage enemies in combat', () => {
    const r = fightStage(stats({ maxHp: 5000, towerDamage: 10, thorns: 5 }), 5000, [dummy({ maxHp: 300, damage: 5 })], new Rng(1), NONE);
    expect(r.events.some((e) => e.type === 'defense' && e.kind === 'tower')).toBe(true);
    expect(r.events.some((e) => e.type === 'defense' && e.kind === 'stakes')).toBe(true);
  });
});

describe('mercenaries', () => {
  const s0 = (): GameState => ({ ...newGame(NOW), essence: 5000, seenScenes: ['smith-meet', 'a1-cult'] });

  it('are hired once, join at once, and only after their story moment', () => {
    expect(hireMerc(s0(), 'spear')).toBeNull();
    const s = hireMerc(s0(), 'apprentice')!;
    expect(s.mercs.active).toBe('apprentice');
    expect(hireMerc(s, 'apprentice')).toBeNull();
    expect(buildHero(s, []).stats.armor).toBe(2);
    expect(buildHero(s, []).stats.mercDamage).toBe(2);
  });

  it('fight each round, train for more damage, and curses strip armor', () => {
    let s = hireMerc(s0(), 'whisperer')!;
    s = trainMerc(trainMerc(s, 'whisperer')!, 'whisperer')!;
    expect(buildHero(s, []).stats.mercDamage).toBeCloseTo(2 + 2 * 0.5);
    const r = fightStage(stats({ mercDamage: 3, armorShred: 3 }), 100, [dummy({ maxHp: 100, damage: 1, armor: 3 })], new Rng(1), NONE);
    expect(r.events.some((e) => e.type === 'merc' && e.damage === 3)).toBe(true);
    const first = r.events.find((e) => e.type === 'heroStrike') as { damage: number };
    expect(first.damage).toBeGreaterThanOrEqual(10);
  });

});

describe('entwined gifts', () => {
  it('every pair of paths has two', () => {
    for (const pair of [['vael', 'gods'], ['haros', 'gods'], ['vael', 'haros']])
      expect(PERKS.filter((p) => p.source === 'duo' && pair.every((s) => p.requires?.includes(s as never))).length).toBeGreaterThanOrEqual(2);
  });
  it('Penance Bell rings a prayer when the chains break', () => {
    const r = fightStage(stats({ maxHp: 5000, burdenCap: 3, unchainPrays: 1, prayerInterval: 99 }), 5000, [dummy({ maxHp: 2000, damage: 5 })], new Rng(1), {
      radiance: false,
      burden: true,
      prayer: true,
    });
    const i = r.events.findIndex((e) => e.type === 'unchain');
    expect(i).toBeGreaterThan(-1);
    expect(r.events.slice(i).some((e) => e.type === 'prayer')).toBe(true);
  });
});

describe('embers, riposte and omens', () => {
  const NO_PATHS = { radiance: false, burden: false, prayer: false };
  it('embers burn every round and go out one at a time', () => {
    const r = fightStage(stats({ maxHp: 5000, emberOnHit: 1, emberDamage: 2 }), 5000, [dummy({ maxHp: 400, damage: 1 })], new Rng(1), NO_PATHS);
    const burns = r.events.filter((e) => e.type === 'ember') as { damage: number; embers: number }[];
    expect(burns.length).toBeGreaterThan(2);
    expect(burns[0].damage).toBe(2);
  });
  it('riposte strikes back only when it rolls, and omens hit every enemy', () => {
    const none = fightStage(stats({ maxHp: 5000 }), 5000, [dummy({ maxHp: 200, damage: 5 })], new Rng(3), NO_PATHS);
    expect(none.events.some((e) => e.type === 'riposte' || e.type === 'omen')).toBe(false);
    const r = fightStage(stats({ maxHp: 5000, riposteChance: 0.5, riposteDamage: 1, omenDamage: 1, omenEvery: 3 }), 5000, [dummy({ maxHp: 300, damage: 5 }), dummy({ maxHp: 300, damage: 5 })], new Rng(3), NO_PATHS);
    expect(r.events.some((e) => e.type === 'riposte')).toBe(true);
    expect(r.events.some((e) => e.type === 'omen')).toBe(true);
  });
  it('mechanic duos need a gift of that mechanic', () => {
    const zone = getZone('ur-sakkar');
    const plain = ['radiant-edge', 'penance'];
    const offers = (owned: string[]) => new Set(Array.from({ length: 300 }, (_, i) => rollPerkOffer(zone, owned, new Rng(i))).flat());
    expect(offers(plain).has('molten-chains')).toBe(false);
    expect(offers([...plain, 'sunscorch']).has('molten-chains')).toBe(true);
  });
});

describe('the Wall', () => {
  const NO_PATHS = { radiance: false, burden: false, prayer: false };
  it('blocks, builds momentum, sunders armor and gets a second wind', () => {
    const r = fightStage(
      stats({ maxHp: 200, blockChance: 0.3, momentumPerHit: 0.1, sunder: 1, secondWind: 0.25 }),
      200,
      [dummy({ maxHp: 3000, damage: 12, armor: 3 })],
      new Rng(4),
      NO_PATHS,
    );
    expect(r.events.some((e) => e.type === 'block')).toBe(true);
    expect(r.events.some((e) => e.type === 'secondWind')).toBe(true);
    const strikes = r.events.filter((e) => e.type === 'heroStrike') as { damage: number; crit: boolean }[];
    // armor is stripped and momentum builds: later plain hits outdo the first
    expect(Math.max(...strikes.filter((s) => !s.crit).map((s) => s.damage))).toBeGreaterThan(strikes[0].damage);
  });
  it('its gifts never move the Evening Star', () => {
    for (const p of PERKS.filter((x) => x.source === 'wall')) expect(p.corruption).toBe(0);
  });
});

describe('the Steel branch', () => {
  it('opens after Brennos, moves no corruption, and unlocks Shield Bash', () => {
    const base: GameState = { ...newGame(NOW), starlight: 50, stars: ['core-first-light'] };
    expect(starStatus(base, 'stl-grip')).toBe('hidden');
    let s: GameState = { ...base, seenScenes: ['smith-meet'] };
    s = lightStar(lightStar(s, 'stl-grip')!, 'stl-rhythm')!;
    expect(isAbilityUnlocked(s, 'shield-bash')).toBe(true);
    expect(buildHero(s, []).stats.blockChance).toBeCloseTo(0.07);
  });
  it('Shield Bash stuns and builds momentum', () => {
    const r = fightStage(stats({ maxHp: 500, momentumPerHit: 0.1 }), 500, [dummy({ maxHp: 400, damage: 5 })], new Rng(1), {
      radiance: false, burden: false, prayer: false,
    }, [{ ...getAbility('shield-bash'), mastery: 1 }]);
    expect(r.events.some((e) => e.type === 'ability' && e.ability === 'shield-bash')).toBe(true);
  });
});

describe('achievements', () => {
  it('are earned from the save, a stage and an expedition', () => {
    const s: GameState = { ...newGame(NOW), clearedZones: ['myrrhane-outskirts', 'road-east'], longNight: { best: 12 } };
    expect(earnedFromState(s)).toEqual(expect.arrayContaining(['first-night', 'salt-and-bones', 'long-night']));
    expect(earnedFromState(s)).not.toContain('where-it-began');
    expect(earnedFromStage([{ type: 'judgment', enemyId: 'x', damage: 120, round: 1, hp: 50, ward: 0 }], 50, 50, true)).toEqual(['judged', 'untouched']);
    const exp: Expedition = { ...startExpedition(s, 'road-east', 1), perkIds: ['radiant-edge', 'envoys-grace', 'searing-gaze'], status: 'won', heroHp: 5 };
    expect(earnedFromExpedition(exp, 100, false)).toEqual(['radiant', 'close-call']);
    for (const a of ACHIEVEMENTS) expect(ACHIEVEMENTS.filter((b) => b.id === a.id)).toHaveLength(1);
  });
});

describe('paths without a giver', () => {
  it('a trained Burden still works where Haros gives no gifts', () => {
    const s: GameState = { ...newGame(NOW), stars: ['core-first-light', 'bur-shackle', 'bur-endure'] };
    expect(buildHero(s, [], getZone('last-keepers')).paths.burden).toBe(true);
    expect(buildHero(s, [], getZone('ur-sakkar')).paths.burden).toBe(false);
    expect(buildHero({ ...s, stars: ['core-first-light', 'bur-shackle'] }, [], getZone('last-keepers')).paths.burden).toBe(false);
  });
});

describe('the Long Night', () => {
  it('goes on wave after wave until Aren falls, with gifts every third wave and bosses every fifth', () => {
    const s: GameState = { ...newGame(NOW), clearedZones: ['myrrhane-outskirts'] };
    let e = startExpedition(s, 'long-night', 5);
    let offers = 0;
    for (let guard = 0; guard < 500 && (e.status === 'ready' || e.status === 'choosing'); guard++) {
      if (e.status === 'choosing') {
        offers++;
        e = choosePerk(s, e, e.offer[0]);
      } else {
        e = fightNextStage(s, e);
        if ((e.stageIndex === 5 || e.status === 'lost') && e.lastWave.length === 1) expect(getEnemy(e.lastWave[0]).tags).toContain('boss');
      }
    }
    expect(e.status).toBe('lost');
    expect(e.stageIndex).toBeGreaterThan(3);
    expect(offers).toBeGreaterThan(0);
    const done = finishExpedition(s, e, NOW);
    expect(done.state.longNight.best).toBe(e.stageIndex);
    expect(done.essence).toBe(12 * e.stageIndex + e.stageIndex * e.stageIndex);
  });

  it('Aren can withdraw between waves and keep what he earned', () => {
    const s: GameState = { ...newGame(NOW), clearedZones: ['myrrhane-outskirts'] };
    let e = startExpedition(s, 'long-night', 2);
    expect(withdrawExpedition(e)).toBeNull();
    e = fightNextStage(s, e);
    e = fightNextStage(s, e);
    const out = withdrawExpedition(e)!;
    expect(out.status).toBe('won');
    const done = finishExpedition(s, out, NOW);
    expect(done.state.longNight.best).toBe(2);
    expect(done.essence).toBe(12 * 2 + 4);
    expect(withdrawExpedition({ ...startExpedition(s, 'myrrhane-outskirts', 1), stageIndex: 2 })).toBeNull();
  });
});

describe('story', () => {
  it('zones open with the story and the chosen path', () => {
    const s: GameState = { ...newGame(NOW), clearedZones: ['myrrhane-outskirts', 'road-east', 'ur-sakkar'] };
    expect(isZoneUnlocked(s, getZone('ashes'))).toBe(false);
    expect(isZoneUnlocked({ ...s, seenScenes: ['a2-catastrophe'] }, getZone('ashes'))).toBe(true);
    const end = { ...s, seenScenes: ['a4-end'], path: 'hero' as const };
    // the hero road goes down the Well's Stair first, then the Descent
    expect(isZoneUnlocked(end, getZone('wells-stair'))).toBe(true);
    expect(isZoneUnlocked(end, getZone('descent'))).toBe(false);
    expect(isZoneUnlocked({ ...end, clearedZones: [...end.clearedZones, 'wells-stair'] }, getZone('descent'))).toBe(true);
    expect(isZoneUnlocked(end, getZone('last-keepers'))).toBe(false);
  });

  it('New Game+ restarts the story but keeps progress, and enemies grow', () => {
    const s: GameState = { ...newGame(NOW), essence: 999, stars: ['core-first-light'], path: 'fallen', clearedZones: ['ashes'], stagesCleared: { ashes: 6 }, seenScenes: ['prologue', 'a4-end'] };
    const ng = startNewGamePlus(s, NOW);
    expect(ng.newGamePlus).toBe(1);
    expect(ng.stars).toEqual(['core-first-light']);
    expect(ng.essence).toBe(999);
    expect(ng.path).toBeNull();
    expect(ng.clearedZones).toEqual([]);
    // the stages give their Starlight again, and the brothers no longer exclude each other
    expect(ng.stagesCleared).toEqual({});
    const deep = { ...ng, starlight: 99, seenScenes: [...ng.seenScenes, 'a2-haros'], stars: ['core-first-light', 'rad-lumen', 'rad-lingering', 'rad-glare', 'bur-shackle', 'bur-iron'] };
    expect(starStatus(deep, 'bur-scarred')).toBe('available');
  });
});

describe('constellation', () => {
  it('lights stars in order and spends Starlight by tier', () => {
    let s: GameState = { ...newGame(NOW), starlight: 10 };
    expect(starStatus(s, 'rad-lumen')).toBe('locked');
    s = lightStar(s, 'core-first-light')!;
    s = lightStar(s, 'rad-lumen')!;
    expect(s.starlight).toBe(10 - starCost(getStar('core-first-light')) - starCost(getStar('rad-lumen')));
    expect(lightStar(s, 'rad-lumen')).toBeNull();
    expect(lightStar({ ...s, starlight: 0 }, 'core-hardened')).toBeNull();
  });

  it('hides the chain branch until the Well', () => {
    const s: GameState = { ...newGame(NOW), essence: 1000, stars: ['core-first-light'] };
    expect(starStatus(s, 'bur-shackle')).toBe('hidden');
    expect(starStatus({ ...s, seenScenes: ['a2-haros'] }, 'bur-shackle')).toBe('available');
  });

  const lightAll = (s: GameState, ids: string[]) => ids.reduce((acc, id) => lightStar(acc, id) ?? acc, s);
  const rich = (): GameState => ({ ...newGame(NOW), starlight: 999, seenScenes: ['a2-haros'] });

  it('forks: choosing one star excludes its twin', () => {
    const s = lightAll(rich(), ['core-first-light', 'rad-lumen', 'rad-lingering']);
    expect(starStatus(s, 'rad-searing')).toBe('excluded');
    expect(starStatus(s, 'rad-glare')).toBe('available');
  });

  it('only one keystone can ever be lit', () => {
    const path = ['core-first-light', 'rad-lumen', 'rad-lingering', 'rad-glare', 'rad-kindled', 'rad-blinding'];
    const s = lightAll(rich(), [...path, 'pra-candle', 'pra-litany', 'pra-veil', 'pra-wrath']);
    expect(s.stars).toContain('rad-blinding');
    expect(starStatus(s, 'pra-vigil')).toBe('excluded');
  });

  it('the brothers exclude each other past the second tier', () => {
    const s = lightAll(rich(), ['core-first-light', 'rad-lumen', 'rad-lingering', 'rad-glare', 'bur-shackle', 'bur-iron']);
    expect(s.stars).toContain('bur-iron');
    expect(starStatus(s, 'bur-scarred')).toBe('excluded');
  });

  it('putting a star out refunds its Starlight and respects dependencies', () => {
    const start = rich();
    const s = lightAll(start, ['core-first-light', 'rad-lumen', 'rad-lingering']);
    expect(canUnlight(s, 'rad-lumen')).toBe(false);
    const back = unlightStar(unlightStar(s, 'rad-lingering')!, 'rad-lumen')!;
    expect(back.starlight).toBe(start.starlight - starCost(getStar('core-first-light')));
    expect(starStatus(back, 'rad-searing')).toBe('locked');
    const reset = resetConstellation(s);
    expect(reset.stars).toEqual([]);
    expect(reset.starlight).toBe(start.starlight);
  });

  it('only the active keystone applies', () => {
    const s: GameState = { ...newGame(NOW), stars: ['rad-blinding', 'pra-vigil'], activeKeystone: 'rad-blinding' };
    const fx = constellationEffects(s);
    expect(fx.some((e) => e.stat === 'noCrit')).toBe(true);
    expect(fx.some((e) => e.stat === 'prayerPotency')).toBe(false);
    expect(constellationEffects(setActiveKeystone(s, 'pra-vigil')).some((e) => e.stat === 'noCrit')).toBe(false);
  });
});


describe('save', () => {
  it('round-trips and rejects corrupt data', () => {
    const state = { ...newGame(NOW), essence: 12.5, clearedZones: ['road-east'], stars: ['core-first-light'] };
    expect(deserialize(serialize(state))).toEqual(state);
    expect(deserialize('not json')).toBeNull();
    expect(deserialize(JSON.stringify({ version: 999 }))).toBeNull();
    expect(deserialize(null)).toBeNull();
  });

  it('upgrades v1 and v2 saves and refunds old upgrades', () => {
    const v2 = { version: 2, essence: 5, corruption: 3, metaLevels: { vigor: 2, edge: 1 }, clearedZones: [], lastSeen: NOW, seenScenes: ['prologue'] };
    const up = deserialize(JSON.stringify(v2))!;
    expect(up.version).toBe(SAVE_VERSION);
    expect(up.tutorial).toEqual(['skipped']);
    expect(up.longNight).toEqual({ best: 0 });
    expect(up.mercs).toEqual({ owned: [], active: null, levels: {} });
    expect(up.path).toBeNull();
    expect(up.armory).toEqual({ forged: {}, equipped: null, tempers: {} });
    expect(up.heardTopics).toEqual([]);
    expect(up.ability).toBe('steady-strike');
    expect(up.essence).toBe(5 + refundOldUpgrades({ vigor: 2, edge: 1 }));
    expect(up.essence).toBe(5 + 20 + 30 + 25);
    expect(up.stars).toEqual([]);
    const v1 = { version: 1, essence: 0, corruption: 0, metaLevels: {}, clearedZones: [], lastSeen: NOW };
    expect(deserialize(JSON.stringify(v1))?.seenScenes).toEqual([]);
  });
});

describe('evening star', () => {
  it('is read from the choices: dark answers brighten it, merciful ones dim it', () => {
    expect(starLevel({ choices: {} })).toBe(1);
    const dark = { 'a1-cult': 'a1.cult.finish', 'a3-ashes': 'a3.ilias.answer.lie', 'a4-village': '(Nod. Let it be done.)', 'f5-haros': 'f5.theia.judge' };
    expect(storyLean(dark)).toBeGreaterThan(6);
    expect(starLevel({ choices: dark })).toBe(4);
    const light = { 'a1-cult': '(Let him crawl away.)', 'a3-ilias': 'a3.ilias.ask.refuse', 'a4-village': 'a4.village.mercy' };
    expect(starLevel({ choices: light })).toBe(0);
  });

  it('a v15 save loses its meter and its lit stars, and is paid back in Essence and Starlight', () => {
    const v15 = { ...newGame(NOW), version: 15, essence: 10, corruption: 40, stars: ['core-first-light', 'rad-lumen'], clearedZones: ['myrrhane-outskirts', 'road-east'] } as Record<string, unknown>;
    delete v15.starlight;
    delete v15.stagesCleared;
    const up = deserialize(JSON.stringify(v15))!;
    expect(up.version).toBe(SAVE_VERSION);
    expect('corruption' in up).toBe(false);
    expect(up.stars).toEqual([]);
    expect(up.essence).toBe(10 + getStar('core-first-light').cost + getStar('rad-lumen').cost);
    expect(up.starlight).toBe(5 + 6);
  });
});

describe('content integrity', () => {
  it('has unique ids and valid references', () => {
    for (const list of [PERKS, ENEMIES, ZONES, STARS]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const effects = [...PERKS.flatMap((p) => p.effects), ...STARS.flatMap((s) => s.effects)];
    for (const e of effects) {
      expect(STAT_KEYS).toContain(e.stat);
      expect(['add', 'mult']).toContain(e.op);
    }
    for (const p of PERKS) {
      expect(['vael', 'gods', 'haros', 'wall', 'duo']).toContain(p.source);
      if (p.source === 'duo' && !p.hidden) expect(p.requires).toHaveLength(2);
    }
    for (const s of STARS) for (const r of s.requires ?? []) expect(() => getStar(r)).not.toThrow();
    for (const zone of ZONES) {
      expect(zone.stages.length).toBeGreaterThan(1);
      for (const stage of zone.stages) for (const id of stage) expect(() => getEnemy(id)).not.toThrow();
      if (zone.lineStages) {
        expect(zone.lineStages.length).toBe(zone.stages.length);
        for (const stage of zone.lineStages) for (const id of stage) expect(() => getEnemy(id)).not.toThrow();
      }
      if (zone.requires) expect(() => getZone(zone.requires!)).not.toThrow();
    }
    expect(pathCounts(['radiant-edge', 'penance', 'burning-chains'])).toEqual({ vael: 1, haros: 1, gods: 0, wall: 0 });
  });
});

describe('choices that change the road', () => {
  const at = (choices: Record<string, string>, seen: string[] = []): GameState => ({
    ...newGame(NOW),
    choices,
    seenScenes: ['ilias-meet', ...seen],
    clearedZones: ['myrrhane-outskirts', 'road-east', 'ur-sakkar', 'ashes', 'keepers-hollow', 'shining-road'],
  });

  it('reads choices back as story conditions', () => {
    const lied = at({ 'a3-ashes': 'a3.ilias.answer.lie' });
    expect(storyWhen(lied, 'choice:a3-ashes=a3.ilias.answer.lie')).toBe(true);
    expect(storyWhen(lied, '!choice:a3-ashes=a3.ilias.answer.lie')).toBe(false);
    // the lie comes back once Ilias has learned the truth
    expect(iliasStays(lied)).toBe(true);
    expect(iliasStays({ ...lied, seenScenes: [...lied.seenScenes, 'a4-ilias'] })).toBe(false);
    expect(iliasStays(at({ 'a3-ilias': '(Look away.)' }))).toBe(false);
  });

  it('opens a side road only after its choice', () => {
    const sermon = getZone('sweepers-sermon');
    expect(isZoneVisible(at({}, ['a4-road']), sermon)).toBe(false);
    expect(isZoneVisible(at({ 'a3-ilias': '(Look away.)' }, ['a4-road']), sermon)).toBe(true);
    const gilded = getZone('gilded-village');
    expect(isZoneUnlocked(at({ 'a4-village': 'a4.village.mercy' }, ['a4-village']), gilded)).toBe(false);
    expect(isZoneUnlocked(at({ 'a4-village': '(Nod. Let it be done.)' }, ['a4-village']), gilded)).toBe(true);
  });

  it('the thief sells one gift a visit, and it rides along', () => {
    const s = { ...at({ 'a4-village': 'a4.village.mercy' }), essence: 500 };
    const lot = traderStock(s);
    expect(lot).toHaveLength(3);
    const bought = buyFromTrader(s, lot[0])!;
    expect(bought.essence).toBe(500 - TRADER_PRICE);
    expect(buyFromTrader(bought, lot[1])).toBeNull();
    expect(startExpedition(bought, 'myrrhane-outskirts', 1).perkIds).toEqual([lot[0]]);
    expect(traderStock(at({}))).toEqual([]);
  });

  it('Ilias, refused, keeps the fire: every stage starts with Ward', () => {
    const refused = at({ 'a3-ilias': 'a3.ilias.ask.refuse' });
    const ward = (st: GameState) => buildHero(st, [], getZone('myrrhane-outskirts')).stats.ward;
    expect(ward(refused)).toBeGreaterThan(ward(at({})));
  });
});

describe('Essence in the hub and at the fire', () => {
  const rich = (extra: Partial<GameState> = {}): GameState => ({ ...newGame(NOW), essence: 5000, clearedZones: ['myrrhane-outskirts'], ...extra });

  it('re-rolls a gift offer, dearer each time', () => {
    const s = rich();
    let e = startExpedition(s, 'myrrhane-outskirts', 3);
    while (e.status !== 'choosing') e = fightNextStage(s, e);
    const r = rerollOffer(s, e)!;
    expect(r.state.essence).toBe(5000 - 20);
    expect(r.exp.offer.length).toBe(e.offer.length);
    expect(rerollCost(r.exp)).toBe(40);
    expect(rerollOffer({ ...s, essence: 10 }, e)).toBeNull();
  });

  it('an offering at the shrine starts the road with a gift of that path', () => {
    const e = startExpedition(rich(), 'myrrhane-outskirts', 1, 'gods');
    expect(e.status).toBe('choosing');
    expect(e.offer.every((id) => getPerk(id).source === 'gods')).toBe(true);
    expect(offeringCost('myrrhane-outskirts')).toBeGreaterThan(0);
  });

  it("Ilias teaches only if he stayed; each lesson adds mastery and costs more", () => {
    const id = abilityKit(rich())[0].id;
    expect(takeLesson(rich(), id)).toBeNull();
    const withIlias = rich({ seenScenes: ['ilias-meet'] });
    expect(iliasStays(withIlias)).toBe(true);
    const once = takeLesson(withIlias, id)!;
    expect(abilityKit(once)[0].mastery).toBeGreaterThan(abilityKit(withIlias)[0].mastery);
    expect(lessonCost(once, id)!).toBeGreaterThan(lessonCost(withIlias, id)!);
  });

  it('a blade tempered at the forge rides along on the next road', () => {
    const s = rich();
    const id = abilityKit(s)[0].id;
    const paid = buyForgeTemper(s, id)!;
    expect(paid.essence).toBe(5000 - FORGE_TEMPER_COST);
    expect(buyForgeTemper(paid, id)).toBeNull();
    expect(startExpedition(paid, 'myrrhane-outskirts', 1).tempers?.[id]).toBe(1);
  });
});

describe('the road of the day', () => {
  it('is the same road and seed all day, among cleared roads only', () => {
    const st: GameState = { ...newGame(NOW), clearedZones: ['myrrhane-outskirts', 'road-east'] };
    const a = dailyRoad(st, '2026-12-14')!;
    expect(dailyRoad(st, '2026-12-14')).toEqual(a);
    expect(['myrrhane-outskirts', 'road-east']).toContain(a.zoneId);
    expect(dailyRoad({ ...st, clearedZones: [] }, '2026-12-14')).toBeNull();
    const days = new Set(Array.from({ length: 30 }, (_, i) => dailyRoad(st, `2026-11-${String(i + 1).padStart(2, '0')}`)!.seed));
    expect(days.size).toBe(30);
  });
});

describe('oaths', () => {
  const s = (): GameState => ({ ...newGame(NOW), essence: 0, clearedZones: ['myrrhane-outskirts'] });
  it('each oath makes the road harder and pays 25% more Essence', () => {
    const plain = startExpedition(s(), 'myrrhane-outskirts', 4);
    const sworn = startExpedition(s(), 'myrrhane-outskirts', 4, undefined, ['iron', 'bone']);
    const a = beginStage(s(), plain).duel!.foes[0].def;
    const b = beginStage(s(), sworn).duel!.foes[0].def;
    expect(b.maxHp).toBeGreaterThan(a.maxHp);
    expect(b.damage).toBeGreaterThan(a.damage);
    const won = (e: Expedition) => finishExpedition(s(), { ...e, status: 'won', stageIndex: 5 }, NOW).essence;
    expect(won(sworn)).toBe(Math.round(won(plain) * 1.5));
  });
});

describe('the Silence', () => {
  const at = (silence: number, cleansed = 0): GameState => ({ ...newGame(NOW), essence: 5000, silence, cleansed, clearedZones: ['myrrhane-outskirts'] });

  it('a death leaves a step; a win does not', () => {
    const s = at(0);
    const lost: Expedition = { ...startExpedition(s, 'myrrhane-outskirts', 1), status: 'lost' };
    const after = finishExpedition(s, lost, NOW).state;
    expect(after.silence).toBe(1);
    expect(after.silenceEver).toBe(true);
    const won: Expedition = { ...startExpedition(s, 'myrrhane-outskirts', 1), status: 'won', stageIndex: 5 };
    expect(finishExpedition(after, won, NOW).state.silence).toBe(1);
  });

  it('the Long Night is a trial: falling there leaves no step', () => {
    const s = { ...at(0), clearedZones: ['myrrhane-outskirts', 'road-east', 'ur-sakkar'] };
    const lost: Expedition = { ...startExpedition(s, 'long-night', 1), status: 'lost' };
    expect(finishExpedition(s, lost, NOW).state.silence).toBe(0);
  });

  it('weakens Aren step by step, thins the gifts, and pays more Essence', () => {
    const hp = (n: number) => buildHero(at(n), []).stats.maxHp;
    expect(hp(1)).toBe(hp(0));
    expect(hp(2)).toBeLessThan(hp(1));
    expect(hp(4)).toBeLessThan(hp(2));
    expect(buildHero(at(5), []).stats.power).toBeGreaterThan(buildHero(at(4), []).stats.power);
    const won = (n: number) => finishExpedition(at(n), { ...startExpedition(at(n), 'myrrhane-outskirts', 1), status: 'won', stageIndex: 5 }, NOW).essence;
    expect(won(3)).toBe(Math.round(won(0) * 1.3));
  });

  it('cleansing several steps at once costs what cleansing them one by one would', () => {
    const s = at(4);
    const once = cleanse(s, 4)!;
    let step = s;
    for (let i = 0; i < 4; i++) step = cleanse(step, 1)!;
    expect(once.silence).toBe(0);
    expect(once.essence).toBe(step.essence);
    // and each cleansing makes the next one dearer
    expect(cleanseCost(at(2, 4), 1)).toBeGreaterThan(cleanseCost(at(2, 0), 1));
    expect(cleanse({ ...s, essence: 0 }, 1)).toBeNull();
  });
});
