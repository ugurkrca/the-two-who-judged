import { describe, expect, it } from 'vitest';
import { CARDS, FOES, MAX_HP, endTurn, intentOf, newRun, play, type CardId, type FoeKind, type State } from './rules';

/** A run with this line and this hand, nothing random left to get in the way. */
function setup(kinds: FoeKind[], hand: CardId[]): State {
  const s = newRun(1);
  s.line = kinds.map((kind, i) => ({ id: 100 + i, kind, hp: FOES[kind].hp, max: FOES[kind].hp, turn: 0, stunned: false }));
  s.hand = [...hand];
  return s;
}

describe('proto: the line as a board', () => {
  it('a brute slams the foe in front of it, not Aren', () => {
    const s = setup(['zealot', 'brute'], []);
    s.line[1].turn = 1; // the slam round
    expect(intentOf(s, 1).hits).toBe('foe');
    endTurn(s);
    expect(s.hp).toBe(MAX_HP - 2); // only the zealot's front strike reached him
    expect(s.line.map((f) => f.kind)).toEqual(['brute']); // 8 hp zealot took 9
  });

  it('a brute at the front slams Aren', () => {
    const s = setup(['brute'], []);
    s.line[0].turn = 1;
    endTurn(s);
    expect(s.hp).toBe(MAX_HP - 9);
  });

  it('Shield Bash pushes the front back and both foes take the bump', () => {
    const s = setup(['hound', 'archer'], ['bash']);
    play(s, 0);
    expect(s.line.map((f) => f.kind)).toEqual(['archer', 'hound']);
    expect(s.line[1].hp).toBe(8 - 2 - 2);
    expect(s.line[0].hp).toBe(7 - 2);
  });

  it('Drag Forward pulls any foe to the front; the archer up close cannot shoot', () => {
    const s = setup(['hound', 'zealot', 'archer'], ['drag']);
    expect(intentOf(s, 2).hits).toBe('aren');
    play(s, 0, 2);
    expect(s.line.map((f) => f.kind)).toEqual(['archer', 'hound', 'zealot']);
    expect(intentOf(s, 0).damage).toBe(1);
  });

  it('a stunned foe loses one action, then acts again', () => {
    const s = setup(['hound'], ['plea']);
    play(s, 0, 0);
    endTurn(s);
    expect(s.hp).toBe(MAX_HP);
    endTurn(s);
    expect(s.hp).toBe(MAX_HP - 3);
  });

  it('every turn deals a fresh hand of 3 and allows 2 plays', () => {
    const s = newRun(7);
    for (let t = 0; t < 5 && !s.over; t++) {
      expect(s.hand.length).toBe(3);
      expect(s.playsLeft).toBe(2);
      endTurn(s);
    }
  });

  it('a simple greedy player finishes runs (the prototype never hangs)', () => {
    let wins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = newRun(seed);
      for (let guard = 0; guard < 500 && !s.over; guard++) {
        while (s.playsLeft > 0 && s.hand.length && !s.over) {
          const i = s.hand.findIndex((c) => CARDS[c].target !== 'foe' || c === 'sunlance');
          if (i < 0) break;
          play(s, i, s.hand[i] === 'sunlance' ? 0 : undefined);
        }
        endTurn(s);
      }
      expect(s.over).not.toBeNull();
      if (s.over === 'won') wins++;
    }
    // a player who ignores the board should not win every run
    expect(wins).toBeLessThan(200);
  });
});
