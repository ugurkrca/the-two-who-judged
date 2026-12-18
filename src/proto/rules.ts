/**
 * Throwaway prototype (open the game with ?proto): does a fight get fun when the enemy
 * line is a board you rearrange and your options are a drawn hand?
 *
 * Rules in one breath: each turn draw 3 cards and play up to 2. Foes show what they will
 * do, worked out from where they stand right now, so moving them changes it. Only the front
 * foe reaches Aren in melee; a brute slams whatever stands directly in front of it, Aren or
 * a foe. Nothing here touches the real game.
 */

export type FoeKind = 'hound' | 'zealot' | 'archer' | 'brute';
export type CardId = 'strike' | 'steady' | 'bash' | 'drag' | 'chains' | 'sunlance' | 'counter' | 'plea';

export interface Foe {
  id: number;
  kind: FoeKind;
  hp: number;
  max: number;
  /** Turns this foe has acted (drives brute and zealot rhythms). */
  turn: number;
  stunned: boolean;
}

export interface State {
  hp: number;
  maxHp: number;
  block: number;
  /** Counter Stance: a blow that hits Aren this round is answered for this much. */
  riposte: number;
  /** Index = rank; 0 is the front. No gaps. */
  line: Foe[];
  deck: CardId[];
  hand: CardId[];
  discard: CardId[];
  playsLeft: number;
  wave: number;
  turns: number;
  seed: number;
  nextId: number;
  log: string[];
  over: null | 'won' | 'lost';
}

/** Tuned with bots: a player who ignores the board wins ~19%, one who reads one turn ahead ~100%. */
export const MAX_HP = 22;
export const HAND = 3;
export const PLAYS = 2;
export const WAVE_HEAL = 8;
/** Shield Bash's collision: both foes take this, once. shortcut: a fixed bump, no chains, so pushes can't snowball. */
export const BUMP = 2;

export const FOES: Record<FoeKind, { name: string; hp: number; rule: string }> = {
  hound: { name: 'Hound', hp: 8, rule: 'Bites from the front (3). Behind, it runs one rank forward each turn.' },
  zealot: { name: 'Zealot', hp: 8, rule: 'Behind the front: chants, and every 3rd turn heals the front foe 5. In front: a weak strike (2).' },
  archer: { name: 'Archer', hp: 7, rule: 'From rank 3 or further back: shoots Aren (4). Closer in: a weak jab (1) only from the front.' },
  brute: { name: 'Brute', hp: 16, rule: 'Gathers, then SLAMS (9) whatever stands directly in front of it: Aren if it is first, else the foe ahead.' },
};

export const CARDS: Record<CardId, { name: string; text: string; target: 'none' | 'foe' | 'front' }> = {
  strike: { name: 'Strike', text: '3 to the front foe.', target: 'front' },
  steady: { name: 'Steady Strike', text: '6 to the front foe.', target: 'front' },
  bash: { name: 'Shield Bash', text: `2 to the front foe and push it back one rank. If it hits a foe, both take ${BUMP}.`, target: 'front' },
  drag: { name: 'Drag Forward', text: 'Pull any foe to the front (1 damage). The rest step back.', target: 'foe' },
  chains: { name: 'Shoulder the Chains', text: 'Swap a foe with the one behind it.', target: 'foe' },
  sunlance: { name: 'Sunlance', text: '4 to any foe.', target: 'foe' },
  counter: { name: 'Counter Stance', text: 'Block 6 this round; a blow that reaches you is answered for 3.', target: 'none' },
  plea: { name: 'Desperate Plea', text: 'Heal 4 and stun a foe: it loses its next action.', target: 'foe' },
};

export const STARTER_DECK: CardId[] = ['strike', 'strike', 'strike', 'steady', 'bash', 'drag', 'chains', 'sunlance', 'counter', 'plea'];

export const WAVES: FoeKind[][] = [
  ['hound', 'zealot', 'archer'],
  ['brute', 'hound', 'zealot'],
  ['zealot', 'brute', 'archer', 'hound'],
];

// ---------- randomness (seeded, so a run can be replayed) ----------

function rand(s: State): number {
  // mulberry32
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(s: State, xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

// ---------- intents ----------

export interface Intent {
  text: string;
  /** Who this lands on if the turn ended now. */
  hits: 'aren' | 'foe' | null;
  damage: number;
}

/** What the foe at `rank` will do, worked out from where it stands now. */
export function intentOf(s: State, rank: number): Intent {
  const f = s.line[rank];
  if (f.stunned) return { text: 'Stunned', hits: null, damage: 0 };
  switch (f.kind) {
    case 'hound':
      return rank === 0 ? { text: 'Bite 3', hits: 'aren', damage: 3 } : { text: 'Runs forward', hits: null, damage: 0 };
    case 'zealot':
      if (rank === 0) return { text: 'Strike 2', hits: 'aren', damage: 2 };
      return f.turn % 3 === 2 ? { text: 'Heals the front 5', hits: null, damage: 0 } : { text: 'Chants', hits: null, damage: 0 };
    case 'archer':
      if (rank >= 2) return { text: 'Shoot 4', hits: 'aren', damage: 4 };
      return rank === 0 ? { text: 'Jab 1', hits: 'aren', damage: 1 } : { text: 'Too close to shoot', hits: null, damage: 0 };
    case 'brute':
      if (f.turn % 2 === 0) return { text: 'Gathers…', hits: null, damage: 0 };
      return rank === 0 ? { text: 'SLAM 9', hits: 'aren', damage: 9 } : { text: `SLAM 9 into the ${FOES[s.line[rank - 1].kind].name}`, hits: 'foe', damage: 9 };
  }
}

// ---------- setup and flow ----------

function spawn(s: State, kinds: FoeKind[]): Foe[] {
  return kinds.map((kind) => ({ id: s.nextId++, kind, hp: FOES[kind].hp, max: FOES[kind].hp, turn: 0, stunned: false }));
}

function draw(s: State): void {
  for (let i = 0; i < HAND; i++) {
    if (!s.deck.length) {
      s.deck = shuffle(s, s.discard);
      s.discard = [];
    }
    const c = s.deck.pop();
    if (c) s.hand.push(c);
  }
}

function startTurn(s: State): void {
  s.block = 0;
  s.riposte = 0;
  s.playsLeft = PLAYS;
  s.turns++;
  draw(s);
}

export function newRun(seed = Date.now() | 0): State {
  const s: State = {
    hp: MAX_HP,
    maxHp: MAX_HP,
    block: 0,
    riposte: 0,
    line: [],
    deck: [],
    hand: [],
    discard: [],
    playsLeft: PLAYS,
    wave: 0,
    turns: 0,
    seed,
    nextId: 1,
    log: [],
    over: null,
  };
  s.deck = shuffle(s, [...STARTER_DECK]);
  s.line = spawn(s, WAVES[0]);
  startTurn(s);
  return s;
}

const name = (f: Foe) => FOES[f.kind].name;

function damage(s: State, f: Foe, n: number): void {
  f.hp -= n;
  s.log.push(`${name(f)} takes ${n}.`);
}

/** Remove the dead; the line closes up. */
function bury(s: State): void {
  for (const f of s.line) if (f.hp <= 0) s.log.push(`${name(f)} falls.`);
  s.line = s.line.filter((f) => f.hp > 0);
}

function afterLineChange(s: State): void {
  bury(s);
  if (s.line.length) return;
  if (s.wave === WAVES.length - 1) {
    s.over = 'won';
    s.log.push('The road is clear.');
    return;
  }
  s.wave++;
  s.hp = Math.min(s.maxHp, s.hp + WAVE_HEAL);
  s.log.push(`Wave ${s.wave + 1}. Aren catches his breath (+${WAVE_HEAL}).`);
  s.line = spawn(s, WAVES[s.wave]);
  s.discard.push(...s.hand);
  s.hand = [];
  startTurn(s);
}

/** Whether a card can be played now (and on that rank, for targeted cards). */
export function canPlay(s: State, handIndex: number, rank?: number): boolean {
  const c = s.hand[handIndex];
  if (s.over || s.playsLeft <= 0 || !c || !s.line.length) return false;
  const t = CARDS[c].target;
  if (t !== 'foe') return true;
  if (rank === undefined || !s.line[rank]) return false;
  if (c === 'chains') return rank < s.line.length - 1;
  return true;
}

/** Play the card at `handIndex`; `rank` is its target for cards that pick a foe. Mutates. */
export function play(s: State, handIndex: number, rank?: number): void {
  if (!canPlay(s, handIndex, rank)) throw new Error('illegal play');
  const c = s.hand.splice(handIndex, 1)[0];
  s.discard.push(c);
  s.playsLeft--;
  s.log.push(`Aren: ${CARDS[c].name}.`);
  const front = s.line[0];
  const target = rank === undefined ? undefined : s.line[rank];
  switch (c) {
    case 'strike':
      damage(s, front, 3);
      break;
    case 'steady':
      damage(s, front, 6);
      break;
    case 'bash': {
      damage(s, front, 2);
      const behind = s.line[1];
      if (behind) {
        damage(s, behind, BUMP);
        damage(s, front, BUMP);
        [s.line[0], s.line[1]] = [behind, front];
      }
      break;
    }
    case 'drag':
      s.line.splice(rank!, 1);
      s.line.unshift(target!);
      damage(s, target!, 1);
      break;
    case 'chains':
      [s.line[rank!], s.line[rank! + 1]] = [s.line[rank! + 1], s.line[rank!]];
      break;
    case 'sunlance':
      damage(s, target!, 4);
      break;
    case 'counter':
      s.block += 6;
      s.riposte = 3;
      break;
    case 'plea':
      s.hp = Math.min(s.maxHp, s.hp + 4);
      target!.stunned = true;
      break;
  }
  afterLineChange(s);
}

function hitAren(s: State, f: Foe, n: number): void {
  const taken = Math.max(0, n - s.block);
  s.block = Math.max(0, s.block - n);
  s.hp -= taken;
  s.log.push(`${name(f)} hits Aren for ${taken}${taken < n ? ` (${n - taken} blocked)` : ''}.`);
  if (s.riposte && f.hp > 0) damage(s, f, s.riposte);
}

/** End Aren's turn: the foes act front to back, each from where it stands when its turn comes. */
export function endTurn(s: State): void {
  if (s.over) return;
  s.discard.push(...s.hand);
  s.hand = [];
  const acting = [...s.line];
  for (const f of acting) {
    const rank = s.line.indexOf(f);
    if (rank < 0 || f.hp <= 0) continue; // died earlier this round
    const it = intentOf(s, rank);
    f.turn++;
    if (f.stunned) {
      f.stunned = false;
      continue;
    }
    if (f.kind === 'hound' && rank > 0) {
      [s.line[rank - 1], s.line[rank]] = [f, s.line[rank - 1]];
      s.log.push('The hound runs forward.');
    } else if (f.kind === 'zealot' && rank > 0 && it.text.startsWith('Heals')) {
      const g = s.line[0];
      g.hp = Math.min(g.max, g.hp + 5);
      s.log.push(`The zealot heals the ${name(g)}.`);
    } else if (it.hits === 'aren') hitAren(s, f, it.damage);
    else if (it.hits === 'foe') damage(s, s.line[rank - 1], it.damage);
    bury(s);
    if (s.hp <= 0) {
      s.over = 'lost';
      s.log.push('Aren falls.');
      return;
    }
  }
  afterLineChange(s);
  if (s.over || s.hand.length) return; // a new wave already dealt a hand
  startTurn(s);
}
