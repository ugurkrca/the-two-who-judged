import { describe, expect, it } from 'vitest';
import { ABILITIES } from './abilities';
import { fightStage, type ActivePaths } from './combat';
import { DECK_SIZE, HAND_SIZE, LINE_ACTIONS, canShove, canTarget, canUse, enemyPhase, pendingAttacks, playerPhase, startDuel, turnedBlows, type Duel } from './duel';
import { getAbility } from './abilities';
import { ZONES, getEnemy, getZone } from './content';
import { Rng } from './rng';
import { BASE_STATS, applyEffects } from './stats';
import type { AbilityId, Enemy, Stats } from './types';

const NONE: ActivePaths = { radiance: false, burden: false, prayer: false };
const ALL = ABILITIES.map((a) => ({ ...a, mastery: 1 }));
const foe = (id: string, tags: string[], over: Partial<Enemy> = {}): Enemy => ({ id, name: id, maxHp: 100, damage: 5, tags, ...over });
const stats = (over: Partial<Stats> = {}): Stats => applyEffects({ ...BASE_STATS, maxHp: 1000, ...over }, []);

function lineDuel(enemies: Enemy[], st = stats()): Duel {
  return startDuel(st, st.maxHp, enemies, 1, NONE, ALL, { line: true }).duel;
}
/** Put these cards in hand, with Resolve to spend. */
function give(d: Duel, ...ids: AbilityId[]): void {
  d.line!.hand = ids;
  d.resolve = 10;
}
const order = (d: Duel) => d.foes.filter((f) => !f.dead).map((f) => f.def.id);

describe('line fights', () => {
  it('deal a hand of 3 from a deck of 8, and two actions a round', () => {
    const d = lineDuel([foe('a', [])]);
    const l = d.line!;
    expect(l.hand).toHaveLength(HAND_SIZE);
    expect(l.hand.length + l.deck.length).toBe(Math.min(DECK_SIZE, ALL.length));
    expect(l.actionsLeft).toBe(LINE_ACTIONS);
  });

  it('a small kit is not padded: two abilities make a hand of two, every round', () => {
    const st = stats();
    const two = ALL.filter((a) => a.id === 'sunder' || a.id === 'sunlance');
    const d = startDuel(st, st.maxHp, [foe('a', [])], 1, NONE, two, { line: true }).duel;
    expect([...d.line!.hand].sort()).toEqual(['sunder', 'sunlance']);
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    enemyPhase(d, st, NONE);
    expect([...d.line!.hand].sort()).toEqual(['sunder', 'sunlance']);
  });

  it('a card played sits out its cooldown, then comes back', () => {
    const st = stats();
    const two = ALL.filter((a) => a.id === 'sunder' || a.id === 'sunlance');
    const d = startDuel(st, st.maxHp, [foe('a', [], { maxHp: 10000 })], 1, NONE, two, { line: true }).duel;
    d.resolve = 10;
    const rest = getAbility('sunder').cooldown;
    playerPhase(d, st, NONE, { kind: 'ability', id: 'sunder', target: 0 });
    const round = () => {
      playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      if (d.phase === 'player') playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      enemyPhase(d, st, NONE);
    };
    round();
    for (let r = 1; r < rest; r++) {
      expect(d.line!.hand).not.toContain('sunder');
      round();
    }
    expect(d.line!.hand).toContain('sunder');
  });

  it('the foes answer only after the second action; then a fresh hand', () => {
    const st = stats();
    const d = lineDuel([foe('a', [])], st);
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    expect(d.phase).toBe('player');
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    expect(d.phase).toBe('enemy');
    enemyPhase(d, st, NONE);
    expect(d.line!.hand).toHaveLength(HAND_SIZE);
    expect(d.line!.actionsLeft).toBe(LINE_ACTIONS);
  });

  it('a card must be in hand', () => {
    const st = stats();
    const d = lineDuel([foe('a', [])], st);
    give(d, 'shield-bash', 'shield-bash');
    expect(canUse(d, getAbility('sunder'))).toBe(false);
    playerPhase(d, st, NONE, { kind: 'ability', id: 'shield-bash', target: 0 });
    expect(canUse(d, getAbility('shield-bash'))).toBe(true);
  });

  it('a brute behind the front slams the foe ahead of it, not Aren', () => {
    const st = stats();
    const d = lineDuel([foe('cultist', ['cult'], { damage: 0 }), foe('brute', ['brute'], { damage: 10 })], st);
    d.foes[1].turn = 1; // its heavy round
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    expect(d.foes[1].intent).toMatchObject({ kind: 'heavy', into: 0 });
    expect(pendingAttacks(d).map((b) => b.foe.id)).toEqual(['cultist']);
    const before = d.foes[0].hp;
    const events = enemyPhase(d, st, NONE);
    expect(before - d.foes[0].hp).toBe(20);
    expect(events.some((e) => e.type === 'collide' && e.by === 'slam')).toBe(true);
  });

  it('a cultist shoots Aren from rank 3; dragged forward, it cannot', () => {
    const st = stats();
    const d = lineDuel([foe('a', []), foe('b', []), foe('cultist', ['cult'])], st);
    expect(d.foes[2].intent).toMatchObject({ kind: 'strike', ranged: true });
    give(d, 'drag-forward');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'drag-forward', target: 2 });
    expect(order(d)).toEqual(['cultist', 'a', 'b']);
    // dragged and displaced do nothing this round
    expect(d.foes.find((f) => f.def.id === 'cultist')!.intent.kind).toBe('wait');
    expect(d.foes.find((f) => f.def.id === 'a')!.intent.kind).toBe('wait');
  });

  it('Shield Bash pushes its target back one rank and both foes take the bump', () => {
    const st = stats({ power: 10 });
    const d = lineDuel([foe('a', []), foe('b', [])], st);
    give(d, 'shield-bash');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'shield-bash', target: 0 });
    expect(order(d)).toEqual(['b', 'a']);
    expect(d.foes[0].hp).toBe(d.foes[0].def.maxHp - 10);
  });

  it('Shove: anyone can push a foe back one rank, with the bump; not a boss, not the last in line', () => {
    const st = stats({ power: 10 });
    const d = lineDuel([foe('a', []), foe('b', []), foe('boss', ['boss'])], st);
    expect(canShove(d, 1)).toBe(false); // a boss behind it
    expect(canShove(d, 2)).toBe(false); // a boss, and nobody behind
    playerPhase(d, st, NONE, { kind: 'shove', target: 0 });
    expect(order(d)).toEqual(['b', 'a', 'boss']);
    expect(d.foes[0].hp).toBe(d.foes[0].def.maxHp - 10);
    expect(d.line!.actionsLeft).toBe(1);
  });

  it('bosses cannot be moved', () => {
    const st = stats();
    const d = lineDuel([foe('boss', ['boss']), foe('b', [])], st);
    expect(canTarget(d, 'drag-forward', 1)).toBe(false);
    give(d, 'shield-bash');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'shield-bash', target: 0 });
    expect(order(d)).toEqual(['boss', 'b']);
  });

  it('a swarm behind the front runs one rank forward', () => {
    const st = stats();
    const d = lineDuel([foe('a', [], { damage: 0 }), foe('hound', ['swarm'])], st);
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    enemyPhase(d, st, NONE);
    expect(order(d)).toEqual(['hound', 'a']);
  });

  it('the old fights are untouched: no hand, one action a round', () => {
    const st = stats();
    const d = startDuel(st, st.maxHp, [foe('a', [])], 1, NONE, ALL).duel;
    expect(d.line).toBeUndefined();
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    expect(d.phase).toBe('enemy');
  });

  it('the automatic player finishes every stage of a real zone', () => {
    const zone = getZone('ur-sakkar');
    const st = applyEffects({ ...BASE_STATS }, []);
    for (const stage of zone.stages) {
      const enemies = stage.map((id) => getEnemy(id));
      const r = fightStage(st, st.maxHp, enemies, new Rng(3), NONE, ALL, { line: true });
      expect(r.events.length).toBeGreaterThan(0);
    }
  });

  describe('Prayer: the gods turn blows', () => {
    it('Desperate Plea turns the front blow onto the foe behind it; no parry is asked for it', () => {
      const st = stats();
      const d = lineDuel([foe('a', [], { damage: 30 }), foe('b', [], { damage: 0 })], st);
      give(d, 'desperate-plea');
      playerPhase(d, st, NONE, { kind: 'ability', id: 'desperate-plea', target: 0 });
      playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      expect(turnedBlows(d).get(0)).toBe(1);
      expect(pendingAttacks(d)).toHaveLength(0);
      const hp = d.hp;
      const bHp = d.foes[1].hp;
      const events = enemyPhase(d, st, NONE);
      expect(d.hp).toBe(hp);
      expect(bHp - d.foes[1].hp).toBe(30);
      expect(events.some((e) => e.type === 'collide' && e.by === 'turned')).toBe(true);
    });

    it('with nobody to turn it onto, the blow glances off', () => {
      const st = stats();
      const d = lineDuel([foe('a', [], { damage: 30 })], st);
      give(d, 'desperate-plea');
      playerPhase(d, st, NONE, { kind: 'ability', id: 'desperate-plea', target: 0 });
      playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      const hp = d.hp;
      enemyPhase(d, st, NONE);
      expect(d.hp).toBe(hp);
    });

    it('Not Yet puts a brute off a round; it still slams the round after', () => {
      const st = stats();
      const d = lineDuel([foe('a', [], { damage: 0 }), foe('brute', ['brute'], { damage: 10 })], st);
      d.foes[1].turn = 1; // its heavy round
      give(d, 'sanctuary');
      playerPhase(d, st, NONE, { kind: 'ability', id: 'sanctuary', target: 1 });
      expect(d.foes[1].intent).toMatchObject({ kind: 'wait', postponed: true });
      playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      const before = d.foes[0].hp;
      enemyPhase(d, st, NONE);
      expect(d.foes[0].hp).toBe(before);
      // the moment has passed: it lands at half strength
      expect(d.foes[1].intent).toMatchObject({ kind: 'heavy', into: 0, damage: 10 });
    });

    it('Hymn of Discord heals Aren when foes hurt each other', () => {
      const st = stats();
      const d = lineDuel([foe('a', [], { damage: 0 }), foe('brute', ['brute'], { damage: 10 })], st);
      d.hp = 500;
      d.foes[1].turn = 1;
      give(d, 'hymn-of-mending');
      playerPhase(d, st, NONE, { kind: 'ability', id: 'hymn-of-mending', target: 0 });
      playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
      enemyPhase(d, st, NONE);
      // half of the 20 slam, the hum (2% of 1000), less the front foe's 1-damage poke
      expect(d.hp).toBe(500 + 10 + 20 - 1);
    });
  });
});

describe('board gifts', () => {
  it('Crashing Wall: the bump is 2x Power', () => {
    const st = stats({ power: 10, bumpBonus: 1 });
    const d = lineDuel([foe('a', []), foe('b', [])], st);
    playerPhase(d, st, NONE, { kind: 'shove', target: 0 });
    expect(d.foes[0].hp).toBe(d.foes[0].def.maxHp - 20);
  });

  it('Weight of Others: a foe hurt by a foe gives Aren Burden', () => {
    const st = stats({ collideBurden: 1 });
    const burden = { ...NONE, burden: true };
    const d = startDuel(st, st.maxHp, [foe('a', []), foe('b', [])], 1, burden, ALL, { line: true }).duel;
    const before = d.burden;
    playerPhase(d, st, burden, { kind: 'shove', target: 0 });
    expect(d.burden).toBe(before + 2); // two foes bumped
  });

  it('Light Through the Line: Judgment goes on into the foe behind', () => {
    const st = stats({ judgmentBehind: 0.5 });
    const rad = { ...NONE, radiance: true };
    const d = startDuel(st, st.maxHp, [foe('a', [], { maxHp: 5000 }), foe('b', [], { maxHp: 5000 })], 1, rad, ALL, { line: true }).duel;
    d.foes[0].marks = 99;
    const b = d.foes[1].hp;
    playerPhase(d, st, rad, { kind: 'strike', target: 0 });
    expect(d.foes[1].hp).toBeLessThan(b);
  });
});

describe('line fights everywhere', () => {
  it('every stage of every zone, and every boss, plays out with the automatic player', () => {
    // a sturdy Aren: this checks that nothing throws or hangs, not the balance
    const st = stats({ maxHp: 5000, power: 40 });
    for (const z of ZONES) {
      const packs = [...(z.lineStages ?? z.stages), ...(z.bosses ?? []).map((b) => [b])];
      for (const pack of packs) {
        const r = fightStage(st, st.maxHp, pack.map(getEnemy), new Rng(5), NONE, ALL, { line: true });
        expect(r.events.length).toBeGreaterThan(0);
      }
    }
  }, 60000);
});

describe('the deck', () => {
  it('is exactly what was chosen, not topped up with the rest', async () => {
    const { newGame } = await import('./state');
    const { abilityKit } = await import('./abilities');
    const s = { ...newGame(0), loadout: ['steady-strike'] as AbilityId[] };
    expect(abilityKit(s, DECK_SIZE).map((a) => a.id)).toEqual(['steady-strike']);
  });
});

describe('mastered trees', () => {
  const MASTERED = ABILITIES.map((a) => ({ ...a, mastery: 1, mastered: true }));
  const RAD = { ...NONE, radiance: true };
  const BUR = { ...NONE, burden: true };
  const mduel = (enemies: Enemy[], st = stats(), paths = NONE) => startDuel(st, st.maxHp, enemies, 1, paths, MASTERED, { line: true }).duel;
  const round = (d: Duel, st: Stats, paths = NONE, parry: 'none' | 'perfect' = 'none') => {
    while (d.phase === 'player' && !d.over) playerPhase(d, st, paths, { kind: 'strike', target: d.foes.findIndex((f) => !f.dead) });
    enemyPhase(d, st, paths, parry);
  };

  it('Shield Bash pushes two ranks', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 999 }), foe('b', [], { maxHp: 999 }), foe('c', [], { maxHp: 999 })], st);
    give(d, 'shield-bash');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'shield-bash', target: 0 });
    expect(order(d)).toEqual(['b', 'c', 'a']);
  });

  it('Counter Stance: the riposte shoves the attacker back', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 999 }), foe('b', [], { maxHp: 999, damage: 0 })], st);
    give(d, 'counter-guard');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'counter-guard', target: 0 });
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    const ev = enemyPhase(d, st, NONE, 'perfect');
    expect(order(d)).toEqual(['b', 'a']);
    // b stepped up mid-round: it only takes its place, it does not strike
    expect(ev.filter((e) => e.type === 'enemyStrike')).toHaveLength(1);
  });

  it('Sunder strips the foe behind too; the Lesson strikes four times', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 999, armor: 4 }), foe('b', [], { maxHp: 999, armor: 4 })], st);
    give(d, 'sunder', 'brennos-lesson');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'sunder', target: 0 });
    expect(d.foes[1].sundered).toBe(4);
    d.resolve = 10;
    const ev = playerPhase(d, st, NONE, { kind: 'ability', id: 'brennos-lesson', target: 0 });
    expect(ev.filter((e) => e.type === 'ability' && e.ability === 'brennos-lesson')).toHaveLength(4);
  });

  it('Dawn Spear spills marks behind; Sunlance leaves two marks each', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 9999 }), foe('b', [], { maxHp: 9999 }), foe('c', [], { maxHp: 9999 })], st, RAD);
    give(d, 'dawn-spear', 'sunlance');
    playerPhase(d, st, RAD, { kind: 'ability', id: 'dawn-spear', target: 0 });
    expect(d.foes[1].marks).toBe(st.radianceThreshold - 1);
    playerPhase(d, st, RAD, { kind: 'ability', id: 'sunlance', target: 1 });
    expect(d.foes[2].marks).toBe(2);
  });

  it('Blinding Flash: the blinded take more until the next round ends', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 999 })], st);
    give(d, 'blinding-flash');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'blinding-flash', target: 0 });
    expect(d.foes[0].dazzledUntil).toBe(d.round + 1);
  });

  it('Shoulder the Chains drags its target to the front; Chain Storm drags the last', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 9999 }), foe('b', [], { maxHp: 9999 }), foe('c', [], { maxHp: 9999 })], st, BUR);
    give(d, 'shoulder-chains', 'chain-storm');
    playerPhase(d, st, BUR, { kind: 'ability', id: 'shoulder-chains', target: 1 });
    expect(order(d)).toEqual(['b', 'a', 'c']);
    d.resolve = 10;
    playerPhase(d, st, BUR, { kind: 'ability', id: 'chain-storm', target: 0 });
    expect(order(d)).toEqual(['c', 'b', 'a']);
  });

  it('Drag Forward swaps: the front is thrown back into the dragged one’s place', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 999 }), foe('b', [], { maxHp: 999 }), foe('c', [], { maxHp: 999 })], st);
    give(d, 'drag-forward');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'drag-forward', target: 2 });
    expect(order(d)).toEqual(['c', 'b', 'a']);
  });

  it('Penance takes up 3 Burden', () => {
    const st = stats();
    const d = mduel([foe('a', [])], st, BUR);
    give(d, 'take-penance');
    const before = d.burden;
    playerPhase(d, st, BUR, { kind: 'ability', id: 'take-penance', target: 0 });
    expect(d.burden).toBe(before + 3);
  });

  it('Turned Blow turns two; Not Yet sends the put-off blow into its own', () => {
    const st = stats();
    const d = mduel([foe('a', [], { maxHp: 999, damage: 30 }), foe('b', [], { maxHp: 999, damage: 0 })], st);
    give(d, 'desperate-plea', 'sanctuary');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'desperate-plea', target: 0 });
    expect(d.line!.turning).toBe(2);
    playerPhase(d, st, NONE, { kind: 'ability', id: 'sanctuary', target: 0 });
    enemyPhase(d, st, NONE);
    const hp = d.hp;
    const bHp = d.foes[1].hp;
    round(d, st);
    expect(d.hp).toBe(hp);
    expect(bHp - d.foes[1].hp).toBeGreaterThanOrEqual(15); // half of 30, into the foe behind (it is at the front)
  });

  it('Hymn of Discord heals all; Last Rites refunds on a kill', () => {
    const st = stats();
    const d = mduel([foe('a', [], { damage: 0 }), foe('brute', ['brute'], { damage: 10 })], st);
    d.hp = 500;
    d.foes[1].turn = 1;
    give(d, 'hymn-of-mending');
    playerPhase(d, st, NONE, { kind: 'ability', id: 'hymn-of-mending', target: 0 });
    playerPhase(d, st, NONE, { kind: 'strike', target: 0 });
    enemyPhase(d, st, NONE);
    expect(d.hp).toBe(500 + 20 + 20 - 1); // all of the 20 slam, the hum, less a 1-damage poke
    const e = mduel([foe('x', [], { maxHp: 100 })], st);
    e.foes[0].hp = 10;
    give(e, 'last-rites');
    playerPhase(e, st, NONE, { kind: 'ability', id: 'last-rites', target: 0 });
    expect(e.resolve).toBe(10);
  });
});

describe('the screen can follow the line', () => {
  it('replaying drag and move events the way the stage does always gives the fight’s own order', () => {
    const MASTERED = ABILITIES.map((a) => ({ ...a, mastery: 1, mastered: true }));
    const ALLP = { radiance: true, burden: true, prayer: true };
    const st = stats({ power: 6, maxHp: 3000 });
    for (let seed = 1; seed <= 60; seed++) {
      const kit = seed % 2 ? MASTERED : ALL;
      const pack = [foe('a', ['swarm']), foe('b', ['brute']), foe('c', ['cult']), foe('d', ['zealot'])].map((f, i) => ({ ...f, maxHp: 120 + i * 10 }));
      const start = startDuel(st, st.maxHp, pack, seed, ALLP, kit, { line: true });
      const d = start.duel;
      // the stage's copy of the line, moved only by events
      const shown = d.foes.map((f) => f.def.id);
      const follow = (events: { type: string; from?: number; to?: number; slot?: number }[]) => {
        for (const e of events) {
          if (e.type === 'drag') {
            const [m] = shown.splice(e.from!, 1);
            shown.splice(e.slot ?? 0, 0, m);
          } else if (e.type === 'move') [shown[e.from!], shown[e.to!]] = [shown[e.to!], shown[e.from!]];
        }
      };
      for (let g = 0; g < 200 && !d.over; g++) {
        const moves = d.line!.hand.filter((id) => canUse(d, getAbility(id)));
        const alive = d.foes.map((f, i) => (f.dead ? -1 : i)).filter((i) => i >= 0);
        const target = alive[(g * 7 + seed) % alive.length];
        const id = moves[(g + seed) % Math.max(1, moves.length)];
        let ev;
        try {
          ev = id && canTarget(d, id, target) ? playerPhase(d, st, ALLP, { kind: 'ability', id, target }) : canShove(d, target) && g % 3 === 0 ? playerPhase(d, st, ALLP, { kind: 'shove', target }) : playerPhase(d, st, ALLP, { kind: 'strike', target });
        } catch {
          ev = playerPhase(d, st, ALLP, { kind: 'strike', target: alive[0] });
        }
        follow(ev);
        expect(shown).toEqual(d.foes.map((f) => f.def.id));
        if (d.phase === 'enemy') {
          const windows = pendingAttacks(d).length;
          const ev2 = enemyPhase(d, st, ALLP, 'none');
          follow(ev2);
          expect(shown).toEqual(d.foes.map((f) => f.def.id));
          // every blow that hurt Aren had its own parry window
          const hurt = ev2.filter((x) => x.type === 'enemyStrike' && (x.damage > 0 || x.absorbed > 0)).length;
          expect(hurt).toBeLessThanOrEqual(windows);
        }
      }
    }
  });
});
