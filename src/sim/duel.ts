import { getAbility, type Ability, type KitAbility } from './abilities';
import type { ActivePaths } from './combat';
import { Rng } from './rng';
import type { AbilityId, CombatEvent, Enemy, StatKey, Stats } from './types';

/**
 * A turn-based fight. Each round the player picks one action (a strike or
 * an ability) and a target; then the field answers: prayers, the companion, the
 * defenses, embers; then the enemies act on the intents they showed beforehand.
 *
 * Only the enemy at the front of the line attacks; the ones behind wait, or (zealots)
 * chant and heal it. A foe that steps up to the front only takes its place that
 * round, so what the player was shown is what happens.
 *
 * The whole state is plain data: it can be stored, copied and replayed.
 */

type Beat = CombatEvent extends infer E ? (E extends unknown ? Omit<E, 'round' | 'hp' | 'ward'> : never) : never;

export type IntentKind = 'strike' | 'heavy' | 'gather' | 'heal' | 'chant' | 'wait' | 'stunned' | 'advance';
export interface Intent {
  kind: IntentKind;
  /** Damage before armor and ward, for strikes. */
  damage?: number;
  /** HP restored, for heals. */
  amount?: number;
  /** A blow that cannot be parried (a violet tell): pressing to parry throws Aren off balance. */
  unblockable?: boolean;
  /** A grab: the player breaks free by mashing; held, it lands harder. */
  grab?: boolean;
  /** Line fights: a brute's blow lands on the foe at this index (the one ahead of it), not on Aren. */
  into?: number;
  /** Line fights: a shot from the back ranks at Aren. */
  ranged?: boolean;
  /** Line fights: put off a round by Not Yet (Sanctuary). */
  postponed?: boolean;
}

/**
 * How the player met a blow: not at all; a guard (the wide window: half damage);
 * a perfect parry (the narrow window at the moment of impact); or a misread (a parry
 * attempted against a blow that cannot be parried: it lands harder).
 */
export type ParryResult = 'none' | 'good' | 'perfect' | 'misread';
/** A guard (a parry in the wide window) halves the blow. */
export const GUARD_SHARE = 0.5;
/** A misread blow lands this much harder. */
export const MISREAD = 1.5;

export interface DuelFoe {
  def: Enemy;
  hp: number;
  marks: number;
  dead: boolean;
  embers: number;
  sundered: number;
  stunned: boolean;
  /** Rounds this foe has been on the field (drives brute and boss rhythms). */
  turn: number;
  /** Open Seam: it takes this much more from everything. */
  exposed: number;
  /** A boss shrugs off stuns for this many of its turns after one lands. */
  stunGuard?: number;
  /** Line fights: dragged or displaced this round, it does nothing until the round ends. */
  held?: boolean;
  /** Line fights: Not Yet put its move off; it does nothing this round and keeps its rhythm for the next. */
  postponed?: boolean;
  /** Line fights: the round after Not Yet, its blow lands at half strength (the moment has passed). */
  faded?: boolean;
  /** Mastered Blinding Flash: it takes 25% more from everything until this round ends. */
  dazzledUntil?: number;
  intent: Intent;
}

/**
 * Line fights: abilities come as a drawn hand, Aren has two actions a round, and where a
 * foe stands decides what it does. Absent in the old fights.
 */
export interface LineState {
  deck: AbilityId[];
  hand: AbilityId[];
  discard: AbilityId[];
  /** Played cards sitting out their cooldown; each rejoins the discard when it is ready. */
  resting: AbilityId[];
  actionsLeft: number;
  /** Blows aimed at Aren this round that the gods turn onto another foe (Desperate Plea). */
  turning: number;
}

export interface Duel {
  round: number;
  hp: number;
  ward: number;
  burden: number;
  devotion: number;
  prayers: number;
  strikes: number;
  momentum: number;
  secondWindUsed: boolean;
  firstHitBlocked: boolean;
  /** The shared resource every ability spends (the power orb). */
  resolve: number;
  /** Rounds until each ability can be used again. */
  cooldowns: Partial<Record<AbilityId, number>>;
  /** The abilities carried, with their mastery and their cost and cooldown after gifts. */
  kit: { id: AbilityId; mastery: number; cost: number; cooldown: number; mastered?: boolean }[];
  /** Turns left of High Noon, the Hymn of Mending and Counter Stance. */
  noon: number;
  hymn: number;
  counter: number;
  /** Blows still to glance off (Hold the Line, Sanctuary). */
  glance: number;
  /** Resolve's ceiling (Deep Well raises it). */
  resolveMax: number;
  /** The parry window, as a multiple of the usual one. */
  parryWindow: number;
  /** 'player': waiting for Aren's move. 'enemy': his move is done; the enemies have yet to act. */
  phase: 'player' | 'enemy';
  /** The enemy that may strike this round (the front one when the round began); null if none. */
  attacker: number | null;
  foes: DuelFoe[];
  line?: LineState;
  rngState: number;
  over: null | 'won' | 'lost';
  log: string[];
}

export type DuelAction =
  | { kind: 'strike'; target: number }
  /** Line fights: Aren's own way to move the board, always at hand: push the target back one rank. */
  | { kind: 'shove'; target: number }
  | { kind: 'ability'; id: AbilityId; target: number };

export const RESOLVE_MAX = 10;
/** Line fights: cards drawn each round, actions each round, and the deck's size. */
export const HAND_SIZE = 3;
export const LINE_ACTIONS = 2;
export const DECK_SIZE = 8;
/** Line fights: a cultist shoots from this rank back (0 is the front). */
const CULT_SHOOTS_FROM = 2;
/** Line fights: Shield Bash's collision, in Power, on both foes. Never chains. */
const BUMP = 1;
/** Hymn of Discord: Aren heals this share of what foes do to each other. */
const DISCORD = 0.5;
/** Loud Prayer: the Plea turns every blow this round. */
const TURN_ALL = 99;
/** Not Yet: the put-off blow lands at this strength. */
const FADED = 0.5;
/** Hymn of Discord: it still hums a little each round, at this share of the old Hymn. */
const DISCORD_HUM = 0.5;
/** Mastered Blinding Flash: extra damage taken by the blinded. */
const DAZZLE = 0.25;
/** Mastered Penance: Burden taken up. */
const PENANCE_BURDEN = 3;
/** Line fights: foes' HP multiplier, since Aren acts twice a round (a zone's `lineHp` overrides it). Tuned with scripts/balance.ts (CLASSIC=1 for the old fights). */
export const LINE_FOE_HP = 1.4;
export const RESOLVE_START = 3;
/** Resolve gained by a plain strike. */
export const STRIKE_RESOLVE = 2;
/** Bracing gathers more Resolve and halves the blows of that round. */
/** A round limit so an unbreakable fight ends as a loss. */
export const MAX_ROUNDS = 300;

const ABILITY_JUDGMENT = 1.6;
const ABILITY_UNCHAIN = 1.5;
const ABILITY_PRAYER = 2;
/** Desperate Plea's answer from the sky, through armor. */
const PLEA_SMITE = 2;
const STEADY_STRIKE = 2.2;
const SHIELD_BASH = 2;
const SHIELD_BASH_MOMENTUM = 3;
const SUNLANCE = 1;
const SUNLANCE_MARKS = 1;
const HIGH_NOON_TURNS = 3;
const PENANCE_HP = 0.1;
const CHAIN_STORM = 0.5;
const SANCTUARY_WARD = 0.12;
const HYMN_TURNS = 3;
const HYMN_HEAL = 0.04;
const LAST_RITES_BELOW = 0.25;
const LAST_RITES_SMITE = 2;
const COUNTER_BLOCK = 0.5;
const SUNDER = 2.5;
const BRENNOS_STRIKES = 3;
const BRENNOS_EACH = 1.2;
/** Judgment adds this share of the target's Max HP. */
const JUDGMENT_HP_SHARE = 0.05;
const HOLLOW_JUDGMENT_BONUS = 1.25;
const ZEALOT_HEAL = 0.08;
/** Zealots chant for two rounds, then heal on the third. */
const ZEALOT_EVERY = 3;
const UNCHAIN_LASH = 0.2;
/** The chains slip between plates: Unchain counts only half of an enemy's armor. */
const UNCHAIN_ARMOR = 0.5;
const HEAVY_BLOW = 0.2;
const RELENTLESS_STEP = 0.1;
const RELENTLESS_EVERY = 10;
const CHAIN_SHARE = 0.5;
const MARTYR_BURDEN = 2;
const MARTYR_HEAL_PER_BURDEN = 0.02;
/** Brutes gather one round and land a blow twice as hard the next. */
const BRUTE_HEAVY = 2;
/** Bosses strike lighter twice, then a heavy blow on the third round. */
const BOSS_LIGHT = 0.75;
const BOSS_HEAVY = 1.8;
/** A grab that is not broken lands this much harder. */
const GRAB_DAMAGE = 1.3;
/** After a stun lands on a boss, its next two turns shrug stuns off (the stunned turn counts too). */
const BOSS_STUN_GUARD = 3;

const frontIndex = (d: Duel) => d.foes.findIndex((f) => !f.dead);
/** Indices of the living foes, front first. */
const ranks = (d: Duel) => d.foes.flatMap((f, i) => (f.dead ? [] : [i]));
const isBoss = (f: DuelFoe) => f.def.tags.includes('boss');

/** Line fights: what a foe behind the front does, given its rank. */
function lineIntentBehind(d: Duel, i: number): Intent | null {
  const f = d.foes[i];
  const tags = f.def.tags;
  const order = ranks(d);
  const rank = order.indexOf(i);
  if (tags.includes('brute')) {
    // a brute keeps its rhythm wherever it stands, and slams whatever is directly ahead
    if (f.turn % 2 === 0) return { kind: 'gather' };
    return { kind: 'heavy', damage: Math.round(f.def.damage * BRUTE_HEAVY), into: order[rank - 1] };
  }
  if (tags.includes('cult') && rank >= CULT_SHOOTS_FROM) return { kind: 'strike', damage: f.def.damage, ranged: true };
  // a swarm runs one rank forward (never past a boss)
  if (tags.includes('swarm') && !isBoss(d.foes[order[rank - 1]])) return { kind: 'advance' };
  return null;
}

/** What a foe will do this round, given where it stands (a faded blow at half strength). */
function planIntent(d: Duel, i: number): Intent {
  const it = planIntentRaw(d, i);
  if (d.foes[i].faded && it.damage !== undefined) return { ...it, damage: Math.round(it.damage * FADED) };
  return it;
}

function planIntentRaw(d: Duel, i: number): Intent {
  const f = d.foes[i];
  if (f.stunned) return { kind: 'stunned' };
  if (f.postponed) return { kind: 'wait', postponed: true };
  if (f.held) return { kind: 'wait' };
  const front = frontIndex(d);
  const tags = f.def.tags;
  if (i !== front && d.line) {
    const behind = lineIntentBehind(d, i);
    if (behind) return behind;
  }
  if (i !== front) {
    if (!tags.includes('zealot')) return { kind: 'wait' };
    const g = d.foes[front];
    if (f.turn % ZEALOT_EVERY === ZEALOT_EVERY - 1 && g && g.hp < g.def.maxHp) {
      return { kind: 'heal', amount: Math.min(g.def.maxHp - g.hp, Math.round(g.def.maxHp * ZEALOT_HEAL)) };
    }
    return { kind: 'chant' };
  }
  const raw = f.def.damage;
  if (tags.includes('boss') && tags.includes('brute')) {
    // a brute boss: a lighter blow while it gathers, then heavy; every other heavy cannot be parried
    if (f.turn % 2 === 0) return { kind: 'strike', damage: Math.round(raw * BOSS_LIGHT) };
    return { kind: 'heavy', damage: Math.round(raw * BRUTE_HEAVY), unblockable: Math.floor(f.turn / 2) % 2 === 1 };
  }
  if (tags.includes('brute')) {
    if (f.turn % 2 === 0) return { kind: 'gather' };
    return { kind: 'heavy', damage: Math.round(raw * BRUTE_HEAVY), unblockable: Math.floor(f.turn / 2) % 3 === 2 };
  }
  if (tags.includes('boss')) {
    return f.turn % 3 === 2
      ? { kind: 'heavy', damage: Math.round(raw * BOSS_HEAVY), unblockable: Math.floor(f.turn / 3) % 2 === 1 }
      : { kind: 'strike', damage: Math.round(raw * BOSS_LIGHT) };
  }
  if (tags.includes('relentless')) return { kind: 'strike', damage: Math.round(raw * (1 + RELENTLESS_STEP * Math.floor(d.round / RELENTLESS_EVERY))) };
  // the hollow reach for him: every third turn a grab, harder if he does not break free
  if (tags.includes('hollow') && f.turn % 3 === 2) return { kind: 'strike', damage: Math.round(raw * GRAB_DAMAGE), grab: true };
  return { kind: 'strike', damage: raw };
}

function planAll(d: Duel): void {
  d.foes.forEach((f, i) => {
    if (!f.dead) f.intent = planIntent(d, i);
  });
}

/** Rounds until an ability is ready (0 = ready). */
export function cooldownOf(d: Duel, id: AbilityId): number {
  return d.cooldowns[id] ?? 0;
}

/** An ability's cost in this fight (gifts can change it). */
export function costOf(d: Duel, id: AbilityId): number {
  return d.kit.find((k) => k.id === id)?.cost ?? getAbility(id).cost;
}

export function canUse(d: Duel, a: Ability): boolean {
  const k = d.kit.find((x) => x.id === a.id);
  if (d.line) return !d.over && d.phase === 'player' && !!k && d.line.actionsLeft > 0 && d.line.hand.includes(a.id) && d.resolve >= k.cost;
  return !d.over && d.phase === 'player' && !!k && d.resolve >= k.cost && cooldownOf(d, a.id) <= 0;
}

/** Line fights: whether Aren can shove the foe at `i` back (someone behind it, and no boss either side). */
export function canShove(d: Duel, i: number): boolean {
  const f = d.foes[i];
  if (!d.line || d.over || d.phase !== 'player' || d.line.actionsLeft <= 0 || !f || f.dead || isBoss(f)) return false;
  const order = ranks(d);
  const j = order[order.indexOf(i) + 1];
  return j !== undefined && !isBoss(d.foes[j]);
}

/** Line fights: whether an ability can be aimed at the foe at index `i` (bosses cannot be moved). */
export function canTarget(d: Duel, id: AbilityId | 'strike', i: number): boolean {
  const f = d.foes[i];
  if (!f || f.dead) return false;
  if (!d.line) return true;
  const front = d.foes[frontIndex(d)];
  if (id === 'drag-forward') return i !== frontIndex(d) && !isBoss(f) && !isBoss(front);
  return true;
}

/** Gifts that change what an ability costs or how long it rests. */
const COST_MOD: Partial<Record<AbilityId, StatKey>> = { 'dawn-spear': 'dawnSpearCost', 'shoulder-chains': 'chainsCost', sunder: 'sunderCost' };
const COOLDOWN_MOD: Partial<Record<AbilityId, StatKey>> = {
  'blinding-flash': 'flashCooldown',
  'drag-forward': 'dragCooldown',
  'take-penance': 'penanceCooldown',
  'desperate-plea': 'pleaCooldown',
  'counter-guard': 'counterCooldown',
};

/** Parry: Aren's answer to a blow, timed by the player. */
export const PARRY_RIPOSTE = 1;
/** Resolve a parry gives (on top of gifts). */
export const PARRY_RESOLVE = 2;

/** Whether this ability's whole tree is lit (it works its mastered way). */
const masteredIn = (d: Duel, id: AbilityId) => !!d.kit.find((k) => k.id === id)?.mastered;

/** Line fights: whom a blow from the foe at `i` is turned onto: the foe behind it, else the one ahead; null if none. */
function turnOnto(d: Duel, i: number): number | null {
  const order = ranks(d);
  const at = order.indexOf(i);
  return order[at + 1] ?? order[at - 1] ?? null;
}

/**
 * Line fights: the blows aimed at Aren this round, front to back, that the gods will
 * turn (attacker index → the foe it lands on, or null: it glances off).
 */
export function turnedBlows(d: Duel): Map<number, number | null> {
  const out = new Map<number, number | null>();
  if (!d.line) return out;
  const front = frontIndex(d);
  let turning = d.line.turning;
  for (const i of ranks(d)) {
    const it = d.foes[i].intent;
    if (!((it.kind === 'strike' || it.kind === 'heavy') && it.into === undefined && (i === front || it.ranged))) continue;
    const redirect = fadedOnto(d, i);
    if (redirect !== null) out.set(i, redirect);
    else if (turning > 0) {
      turning--;
      out.set(i, turnOnto(d, i));
    }
  }
  return out;
}

/** Mastered Not Yet: a put-off blow, when it comes, lands on the foe ahead of it (or behind, at the front); null if not. */
function fadedOnto(d: Duel, i: number): number | null {
  if (!d.foes[i].faded || !masteredIn(d, 'sanctuary')) return null;
  const order = ranks(d);
  const at = order.indexOf(i);
  return order[at - 1] ?? order[at + 1] ?? null;
}

export interface PendingBlow {
  slot: number;
  heavy: boolean;
  unblockable: boolean;
  grab: boolean;
  foe: Enemy;
}

/** The blow about to land this round, if any (for the parry window). */
export function pendingAttack(d: Duel): PendingBlow | null {
  return pendingAttacks(d)[0] ?? null;
}

/**
 * Every blow about to land on Aren this round, in the order they come (one parry each).
 * Old fights: only the front foe's. Line fights: the front's, and shots from the back.
 */
export function pendingAttacks(d: Duel): PendingBlow[] {
  if (d.over || d.phase !== 'enemy') return [];
  const blow = (i: number): PendingBlow => {
    const f = d.foes[i];
    return { slot: i, heavy: f.intent.kind === 'heavy', unblockable: !!f.intent.unblockable, grab: !!f.intent.grab, foe: f.def };
  };
  const strikes = (f: DuelFoe) => (f.intent.kind === 'strike' || f.intent.kind === 'heavy') && f.intent.into === undefined;
  if (d.line) {
    const front = frontIndex(d);
    const turned = turnedBlows(d);
    return ranks(d)
      .filter((i) => strikes(d.foes[i]) && (i === front || d.foes[i].intent.ranged) && !turned.has(i))
      .map(blow);
  }
  if (d.attacker === null) return [];
  const f = d.foes[d.attacker];
  if (!f || f.dead || frontIndex(d) !== d.attacker || !strikes(f)) return [];
  return [blow(d.attacker)];
}

/** Everything a round needs, bound to one duel (mutated in place). */
function engine(d: Duel, stats: Stats, paths: ActivePaths, events: CombatEvent[]) {
  const rng = new Rng(d.rngState);
  const emit = (e: Beat, slot?: number): void => {
    const foeHp = slot !== undefined && d.foes[slot] ? Math.max(0, d.foes[slot].hp) : undefined;
    events.push({ ...e, round: d.round, hp: Math.max(0, d.hp), ward: d.ward, slot, resolve: d.resolve, foeHp } as CombatEvent);
  };
  const slotOf = (f: DuelFoe) => d.foes.indexOf(f);
  const gain = (n: number) => {
    d.resolve = Math.min(d.resolveMax, d.resolve + n);
  };
  const front = () => d.foes.find((f) => !f.dead);
  /** The penitent refuses every mercy but the chains' own. */
  const heal = (amount: number, fromChains = false) => {
    if (stats.penitent && !fromChains) return 0;
    const before = d.hp;
    d.hp = Math.min(stats.maxHp, d.hp + Math.round(amount));
    return d.hp - before;
  };
  /** `armorShare`: how much of the armor counts (the chains slip half of it). */
  const hit = (f: DuelFoe, raw: number, pierce = false, armorShare = 1) => {
    const armor = Math.max(0, (f.def.armor ?? 0) - stats.armorShred - f.sundered) * armorShare;
    const dazzled = (f.dazzledUntil ?? 0) >= d.round ? DAZZLE : 0;
    const dmg = Math.max(1, Math.round((raw - (pierce ? 0 : armor)) * (1 + f.exposed + dazzled)));
    f.hp -= dmg;
    return dmg;
  };
  const settle = (f: DuelFoe) => {
    if (f.dead || f.hp > 0) return;
    f.dead = true;
    emit({ type: 'enemyDeath', enemyId: f.def.id }, slotOf(f));
    d.log.push(`Aren slays ${f.def.name}.`);
    if (f.def.deathLine) d.log.push(`  ${f.def.name}: "${f.def.deathLine}"`);
    const next = front();
    if (next && stats.spreadingLight && f.marks > 0) next.marks += f.marks;
  };
  const stun = (f: DuelFoe) => {
    if (f.dead || f.stunned) return;
    // a boss cannot be held down: after a stun it shrugs off the next ones for a while
    if (f.def.tags.includes('boss')) {
      if ((f.stunGuard ?? 0) > 0) {
        emit({ type: 'resist', enemyId: f.def.id }, slotOf(f));
        return;
      }
      f.stunGuard = BOSS_STUN_GUARD;
    }
    f.stunned = true;
    f.intent = { kind: 'stunned' };
  };

  const pray = (boost = 1) => {
    d.prayers++;
    const potency = stats.prayerPotency * boost;
    const healBoost = stats.martyrsHymn ? 1 + MARTYR_HEAL_PER_BURDEN * d.burden : 1;
    const healed = heal(stats.maxHp * stats.prayerHeal * potency * healBoost);
    const warded = Math.round((stats.prayerWard + stats.prayerWardBonus) * potency);
    d.ward += warded;
    let smite = 0;
    const f = front();
    if (stats.prayerSmite > 0 && f) {
      // the gods strike from above: through any armor
      smite = hit(f, stats.power * stats.prayerSmite * potency, true);
    }
    if (stats.martyrsHymn && paths.burden) d.burden = Math.min(stats.burdenCap, d.burden + MARTYR_BURDEN);
    if (stats.prayerEmbers) for (const x of d.foes) if (!x.dead) x.embers += stats.prayerEmbers;
    if (stats.prayerMomentum) d.momentum = Math.min(stats.momentumMax, d.momentum + stats.prayerMomentum);
    if (stats.prayerMarks && paths.radiance) for (const x of d.foes) if (!x.dead) x.marks += stats.prayerMarks;
    // Answered in Kind: the gods strike someone too
    if (stats.prayerRandomSmite) {
      const alive = d.foes.filter((x) => !x.dead && x !== f);
      const r = alive.length ? alive[Math.floor(rng.next() * alive.length)] : f;
      if (r) {
        const dmg = hit(r, stats.power * stats.prayerRandomSmite, true);
        emit({ type: 'judgment', enemyId: r.def.id, damage: dmg, by: 'kind' }, slotOf(r));
        settle(r);
      }
    }
    // the Prayer path's way to Resolve: every answered prayer
    if (paths.prayer) gain(1);
    emit({ type: 'prayer', heal: healed, warded, smite }, f ? slotOf(f) : undefined);
    if (f) settle(f);
  };

  /** `through`: a share of it goes on into the foe behind (mastered High Noon), besides Light Through the Line. */
  const judgment = (f: DuelFoe, boost = 1, through = 0) => {
    if (stats.emberOnJudgment) f.embers += stats.emberOnJudgment;
    // Judgment keeps up with big enemies: a share of the target's Max HP on top
    const raw =
      stats.power * stats.judgmentMultiplier * boost * (f.def.tags.includes('hollow') ? HOLLOW_JUDGMENT_BONUS : 1) + JUDGMENT_HP_SHARE * f.def.maxHp * Math.min(1, boost);
    // Judgment is light: it ignores armor, and the blinded enemy loses its next action
    const dmg = hit(f, raw, true);
    f.marks = 0;
    stun(f);
    emit({ type: 'judgment', enemyId: f.def.id, damage: dmg }, slotOf(f));
    d.log.push(`Judgment falls on ${f.def.name} (${dmg}).`);
    // Light Through the Line: it goes on into the foe behind
    const behindShare = Math.max(stats.judgmentBehind, through);
    if (d.line && behindShare > 0) {
      const order = ranks(d);
      const b = d.foes[order[order.indexOf(slotOf(f)) + 1]];
      if (b) {
        const passed = hit(b, raw * behindShare, true);
        emit({ type: 'judgment', enemyId: b.def.id, damage: passed }, slotOf(b));
        settle(b);
      }
    }
    d.ward += stats.judgmentWard;
    if (stats.judgmentResolve) gain(stats.judgmentResolve);
    if (stats.judgmentHeal) heal(stats.maxHp * stats.judgmentHeal);
    if (stats.judgmentChain) {
      const other = d.foes.find((o) => !o.dead && o !== f);
      if (other) {
        const chained = hit(other, raw * CHAIN_SHARE, true);
        emit({ type: 'judgment', enemyId: other.def.id, damage: chained }, slotOf(other));
        settle(other);
      }
    }
    settle(f);
    if (stats.sanctifiedJudgment && paths.prayer) pray();
  };

  const unchain = (f: DuelFoe, boost = 1, lashShare = UNCHAIN_LASH) => {
    const searing = paths.radiance ? 1 + stats.unchainMarkBonus * f.marks : 1;
    if (stats.unchainMarkBonus && paths.radiance) f.marks = 0;
    const dmg = hit(f, d.burden * stats.power * stats.unchainMultiplier * boost * searing, false, UNCHAIN_ARMOR);
    const healed = heal(stats.maxHp * stats.unchainHealPerBurden * d.burden, true);
    emit({ type: 'unchain', enemyId: f.def.id, damage: dmg, healed }, slotOf(f));
    for (const other of d.foes) {
      if (other === f || other.dead) continue;
      const lash = hit(other, d.burden * stats.power * stats.unchainMultiplier * boost * lashShare, false, UNCHAIN_ARMOR);
      emit({ type: 'judgment', enemyId: other.def.id, damage: lash, by: 'lash' }, slotOf(other));
      settle(other);
    }
    d.log.push(`Aren breaks his chains on ${f.def.name} (${dmg}).`);
    d.burden = stats.burdenKeep;
    if (stats.unchainStun) stun(f);
    if (stats.unchainEmbers) for (const x of d.foes) if (!x.dead) x.embers += stats.unchainEmbers;
    settle(f);
    if (stats.unchainPrays && paths.prayer) pray();
  };

  const omenCheck = () => {
    d.strikes++;
    if (stats.omenDamage <= 0 || d.strikes % stats.omenEvery !== 0) return;
    let total = 0;
    for (const x of d.foes) {
      if (x.dead) continue;
      total += hit(x, stats.power * stats.omenDamage, true);
      if (stats.omenMarks && paths.radiance) x.marks += stats.omenMarks;
    }
    d.ward += stats.omenWard;
    if (stats.omenBurden && paths.burden) d.burden = Math.min(stats.burdenCap, d.burden + stats.omenBurden);
    emit({ type: 'omen', enemyId: '', damage: total, warded: stats.omenWard });
    d.log.push(`The old sky answers: thunder on every enemy (${total}).`);
    for (const x of d.foes) settle(x);
  };

  /** A blow of the blade, with everything that rides on it (marks, embers, momentum, omens). */
  const strike = (f: DuelFoe, mult = 1, ability?: AbilityId) => {
    const crit = rng.next() < stats.critChance;
    const surge = 1 + stats.momentumPerHit * d.momentum;
    const dmg = hit(f, stats.power * mult * (crit ? stats.critMultiplier : 1) * surge);
    if (stats.momentumPerHit) d.momentum = Math.min(stats.momentumMax, d.momentum + 1 + (crit ? stats.critMomentum : 0));
    if (stats.sunder) f.sundered = Math.min(f.def.armor ?? 0, f.sundered + stats.sunder);
    // Kindled: light catches more easily where it already burns
    if (paths.radiance) f.marks += (crit ? stats.critMarks : stats.marksPerHit) + (f.marks > 0 ? Math.round(stats.marksOnMarked) : 0);
    if (stats.emberOnHit) f.embers += stats.emberOnHit;
    // a plain strike gathers Resolve; the Radiance path gathers more from a crit
    if (!ability) gain(STRIKE_RESOLVE + Math.round(stats.strikeResolve));
    if (crit && paths.radiance) gain(1);
    if (ability) emit({ type: 'ability', ability, enemyId: f.def.id, damage: dmg }, slotOf(f));
    else emit({ type: 'heroStrike', enemyId: f.def.id, crit, damage: dmg, marks: paths.radiance ? f.marks : 0 }, slotOf(f));
    if (paths.radiance && f.hp > 0 && f.marks >= stats.radianceThreshold) judgment(f);
    else if (d.noon > 0 && f.hp > 0) judgment(f, 0.5, masteredIn(d, 'high-noon') ? 1 : 0);
    settle(f);
    omenCheck();
  };

  /** Line fights: a foe hurt another. The chains take on the weight (a Burden gift); Hymn of Discord heals Aren. */
  const discord = (dmg: number) => {
    if (!d.line || dmg <= 0) return;
    if (paths.burden && stats.collideBurden) d.burden = Math.min(stats.burdenCap, d.burden + Math.round(stats.collideBurden));
    if (d.hymn <= 0) return;
    const share = (masteredIn(d, 'hymn-of-mending') ? 1 : DISCORD) * Math.max(0.25, (HYMN_HEAL + stats.hymnDelta) / HYMN_HEAL);
    const healed = heal(dmg * share);
    if (healed > 0) emit({ type: 'mend', heal: healed });
  };

  /** Pull a foe to the front; the line shifts back behind it. Returns the foe that was in front (null if none moved). */
  const pullToFront = (f: DuelFoe): DuelFoe | null => {
    const front = frontIndex(d);
    const slot = slotOf(f);
    if (slot === front || f.dead) return null;
    const displaced = d.foes[front];
    d.foes.splice(slot, 1);
    d.foes.splice(front, 0, f);
    emit({ type: 'drag', from: slot }, front);
    return displaced;
  };

  /** Line fights: the foe trades places with the one behind it; both take the bump. Bosses do not move. */
  const push = (f: DuelFoe) => {
    if (f.dead || isBoss(f)) return;
    const order = ranks(d);
    const at = order.indexOf(slotOf(f));
    const j = order[at + 1];
    if (j === undefined || isBoss(d.foes[j])) return;
    const i = slotOf(f);
    const g = d.foes[j];
    [d.foes[i], d.foes[j]] = [g, f];
    emit({ type: 'move', from: i, to: j });
    d.log.push(`${f.def.name} is driven back into ${g.def.name}.`);
    for (const x of [g, f]) {
      const dmg = hit(x, stats.power * (BUMP + stats.bumpBonus), true);
      emit({ type: 'collide', enemyId: x.def.id, damage: dmg, by: 'bump' }, slotOf(x));
      discord(dmg);
    }
    settle(g);
    settle(f);
  };

  const cast = (a: Ability, f: DuelFoe) => {
    const k = d.kit.find((x) => x.id === a.id);
    d.resolve -= k?.cost ?? a.cost;
    d.cooldowns[a.id] = k?.cooldown ?? a.cooldown;
    const m = k?.mastery ?? 1;
    const slot = slotOf(f);
    const mark = (e: Beat, at = slot) => emit(e, at);
    switch (a.id) {
      case 'steady-strike':
        d.log.push(`Aren plants his feet: Steady Strike on ${f.def.name}.`);
        strike(f, STEADY_STRIKE * m, a.id);
        break;
      case 'dawn-spear':
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        judgment(f, ABILITY_JUDGMENT * m);
        // mastered: the light spills onto the foe behind, one hit short of its own Judgment
        if (k?.mastered && d.line) {
          const order = ranks(d);
          const b = d.foes[order[order.indexOf(slot) + 1]];
          if (b && paths.radiance) b.marks = Math.max(b.marks, stats.radianceThreshold - 1);
        }
        // Spear of the Morning: the light spills onto everyone else
        if (stats.dawnSpearSpread) for (const x of d.foes) if (!x.dead && x !== f) x.marks += Math.round(stats.dawnSpearSpread);
        break;
      case 'sunlance': {
        // the target and the one behind it
        const rest = d.foes.slice(slot + 1).filter((x) => !x.dead);
        // Lance Through Ranks: through every one of them
        const behind = rest[0];
        const line = stats.sunlanceAll ? [f, ...rest] : [f, behind];
        for (const x of line) {
          if (!x) continue;
          const dmg = hit(x, stats.power * (SUNLANCE + stats.sunlanceDelta) * m, true);
          x.marks += SUNLANCE_MARKS * (k?.mastered ? 2 : 1);
          mark({ type: 'ability', ability: a.id, enemyId: x.def.id, damage: dmg }, slotOf(x));
          if (paths.radiance && x.hp > 0 && x.marks >= stats.radianceThreshold) judgment(x);
          settle(x);
        }
        d.log.push(`A Sunlance pierces ${f.def.name}${behind ? ` and ${behind.def.name}` : ''}.`);
        break;
      }
      case 'blinding-flash':
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        for (const x of d.foes) {
          stun(x);
          if (stats.flashMarks && !x.dead) x.marks += Math.round(stats.flashMarks);
          // mastered: the blinded take more from everything until the next round ends
          if (k?.mastered && !x.dead) x.dazzledUntil = d.round + 1;
        }
        d.log.push('The field goes white. Nothing moves.');
        break;
      case 'high-noon':
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        d.noon = HIGH_NOON_TURNS + Math.round(stats.noonTurns);
        d.log.push('High Noon: the light stands behind Aren.');
        break;
      case 'shoulder-chains':
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        d.burden = stats.burdenCap;
        // Heavier Than It Looks: the others take it at full strength
        unchain(f, ABILITY_UNCHAIN * m, stats.chainsLash ? 1 : UNCHAIN_LASH);
        // the chains wrap what they struck: it loses its next action
        stun(f);
        // mastered: and haul it to the front (never a boss, never past one)
        if (k?.mastered && d.line && !f.dead && !isBoss(f) && !isBoss(d.foes[frontIndex(d)])) pullToFront(f);
        break;
      case 'drag-forward': {
        const front = frontIndex(d);
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        if (slot !== front && k?.mastered && d.line) {
          // mastered: a swap: the front one is thrown back into the dragged one's place, and both take the bump
          const displaced = d.foes[front];
          [d.foes[front], d.foes[slot]] = [f, displaced];
          emit({ type: 'move', from: slot, to: front });
          f.intent = { kind: 'wait' };
          d.log.push(`A chain hauls ${f.def.name} forward and throws ${displaced.def.name} back.`);
          f.held = displaced.held = true;
          for (const x of [f, displaced]) {
            const dmg = hit(x, stats.power * (BUMP + stats.bumpBonus), true);
            emit({ type: 'collide', enemyId: x.def.id, damage: dmg, by: 'bump' }, slotOf(x));
            discord(dmg);
          }
          settle(displaced);
          settle(f);
        } else if (slot !== front) {
          // the wave's order changes: the dragged one is now first
          const displaced = pullToFront(f)!;
          f.intent = { kind: 'wait' };
          d.log.push(`A chain drags ${f.def.name} to the front.`);
          if (d.line) f.held = displaced.held = true;
        }
        // Hooked Chain: it arrives dazed
        if (stats.dragStun) stun(f);
        // neither the dragged nor the displaced strikes this turn
        d.attacker = null;
        break;
      }
      case 'take-penance': {
        const cost = Math.min(d.hp - 1, Math.round(stats.maxHp * Math.max(0.02, PENANCE_HP + stats.penanceDelta)));
        d.hp -= cost;
        d.resolve = d.resolveMax;
        if (k?.mastered && paths.burden) d.burden = Math.min(stats.burdenCap, d.burden + PENANCE_BURDEN);
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        d.log.push(`Aren pulls the chains tight (-${cost} HP).`);
        break;
      }
      case 'chain-storm': {
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        const per = Math.max(1, d.burden * CHAIN_STORM) * stats.power * stats.unchainMultiplier * m;
        // Every Link Counts: twice, and the chains come back lighter
        for (let n = 0; n < 1 + Math.round(stats.stormHits); n++) {
          for (const x of d.foes) {
            if (x.dead) continue;
            const dmg = hit(x, per, false, UNCHAIN_ARMOR);
            emit({ type: 'unchain', enemyId: x.def.id, damage: dmg, healed: 0 }, slotOf(x));
            settle(x);
          }
        }
        if (stats.stormBurdenLoss) d.burden = Math.floor(d.burden * (1 - Math.min(1, stats.stormBurdenLoss)));
        d.log.push('The chains lash out at everything.');
        // mastered: and drag the rearmost to the front (never a boss, never past one)
        if (k?.mastered && d.line) {
          const order = ranks(d);
          const last = d.foes[order[order.length - 1]];
          if (last && order.length > 1 && !isBoss(last) && !isBoss(d.foes[order[0]])) pullToFront(last);
        }
        break;
      }
      case 'desperate-plea':
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        if (d.line) {
          // Turned Blow: the gods turn the next blow (Loud Prayer: every blow) onto another foe
          pray(ABILITY_PRAYER * m);
          d.line.turning = stats.pleaCancels ? TURN_ALL : k?.mastered ? 2 : 1;
          d.log.push('Aren shouts at the sky. The next blow will find someone else.');
          break;
        }
        pray(ABILITY_PRAYER * m);
        // the shout is heard: the next blow glances off, and the sky strikes through any armor
        d.glance = Math.max(d.glance, 1);
        if (!f.dead) {
          const dmg = hit(f, stats.power * PLEA_SMITE * m, true);
          emit({ type: 'judgment', enemyId: f.def.id, damage: dmg, by: 'plea' }, slot);
          settle(f);
        }
        // Loud Prayer: whatever they were winding up comes to nothing
        if (stats.pleaCancels) for (const x of d.foes) if (!x.dead && (x.intent.kind === 'heavy' || x.intent.kind === 'heal')) x.intent = { kind: 'wait' };
        break;
      case 'sanctuary': {
        if (d.line) {
          // Not Yet: the target's move is put off a round (Holy Ground: the foe beside it too)
          const order = ranks(d);
          const at = order.indexOf(slot);
          const near = [order[at + 1], order[at - 1]].filter((x) => x !== undefined);
          const off = [slot, ...near].slice(0, 1 + Math.round(stats.sanctuaryBlows));
          for (const x of off) d.foes[x].postponed = true;
          mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
          d.log.push(`Not yet: ${off.map((x) => d.foes[x].def.name).join(' and ')} must wait.`);
          break;
        }
        const warded = Math.round(stats.maxHp * SANCTUARY_WARD * m * Math.max(0, 1 + stats.sanctuaryWardDelta));
        d.ward += warded;
        // Holy Ground: two blows instead of one
        d.glance = Math.max(d.glance, 1 + Math.round(stats.sanctuaryBlows));
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        d.log.push(`Sanctuary: ${warded} Ward, and the next blow will glance off.`);
        break;
      }
      case 'hymn-of-mending':
        d.hymn = HYMN_TURNS + Math.round(stats.hymnTurns);
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        d.log.push('Aren hums the old hymn.');
        break;
      case 'last-rites': {
        const execute = f.hp < f.def.maxHp * (LAST_RITES_BELOW + stats.ritesDelta);
        const dmg = execute ? f.hp : hit(f, stats.power * (LAST_RITES_SMITE + stats.ritesSmiteDelta) * m, true);
        if (execute) f.hp = 0;
        // mastered: a kill gives the Resolve back
        if (k?.mastered && f.hp <= 0) gain(k.cost);
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: dmg });
        d.log.push(execute ? `Last Rites: ${f.def.name} is done.` : `Last Rites smite ${f.def.name} (${dmg}).`);
        settle(f);
        break;
      }
      case 'shield-bash':
        d.log.push(`Shield Bash staggers ${f.def.name}.`);
        d.momentum = Math.min(stats.momentumMax, d.momentum + SHIELD_BASH_MOMENTUM);
        strike(f, (SHIELD_BASH + stats.bashDelta) * m, a.id);
        stun(f);
        if (d.line) {
          push(f);
          // mastered: two ranks
          if (k?.mastered) push(f);
        }
        // Shield Wall
        if (stats.bashWard) d.ward += Math.round(stats.bashWard);
        break;
      case 'counter-guard':
        d.counter = 1 + Math.round(stats.counterTurns);
        mark({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        d.log.push('Aren settles into a counter stance.');
        break;
      case 'sunder':
        strike(f, SUNDER * m, a.id);
        f.sundered = f.def.armor ?? 0;
        // mastered: the foe behind loses its armor too
        if (k?.mastered && d.line) {
          const order = ranks(d);
          const b = d.foes[order[order.indexOf(slot) + 1]];
          if (b) b.sundered = b.def.armor ?? 0;
        }
        // Open Seam: it takes more from everything now
        if (stats.sunderExpose) f.exposed = Math.max(f.exposed, stats.sunderExpose);
        d.log.push(`Sunder: ${f.def.name}'s armor gives way.`);
        break;
      case 'brennos-lesson':
        d.log.push("Brennos's Lesson: arm, guard, man.");
        for (let i = 0; i < BRENNOS_STRIKES + Math.round(stats.lessonStrikes) + (k?.mastered ? 1 : 0); i++) {
          const t = f.dead ? front() : f;
          if (!t) break;
          strike(t, (BRENNOS_EACH + stats.lessonDelta) * m, a.id);
        }
        break;
    }
  };

  /** The front enemy's blow, with everything that answers it. */
  const attack = (g: DuelFoe, raw: number, parry: ParryResult = 'none') => {
    // a blow that cannot be parried turns any attempt into a misread
    if (g.intent.unblockable && (parry === 'good' || parry === 'perfect')) parry = 'misread';
    const parried = parry === 'perfect';
    // a timed parry first; failing that, the shield may still catch it
    const chance = Math.max(stats.blockChance, d.counter > 0 ? COUNTER_BLOCK : 0);
    const blocked = parried || (chance > 0 && rng.next() < chance);
    let incoming = blocked ? 0 : Math.max(1, Math.round(raw - stats.armor));
    if (paths.burden) incoming = Math.max(1, Math.round(incoming * (1 - d.burden * stats.burdenReduction)));
    // a guard halves the blow; a misread one lands harder
    if (parry === 'good' && !blocked) incoming = Math.max(1, Math.round(incoming * Math.max(0.1, GUARD_SHARE - stats.guardBonus)));
    if (parry === 'misread' && !blocked) incoming = Math.round(incoming * MISREAD);
    if (!d.firstHitBlocked) {
      d.firstHitBlocked = true;
      d.ward += incoming;
    } else if (d.glance > 0 && !blocked) {
      // Sanctuary: this blow glances off
      d.glance--;
      d.ward += incoming;
    }
    // Bearing It: a blow taken with the chains already full
    const fullBefore = paths.burden && d.burden >= stats.burdenCap;
    const absorbed = Math.min(d.ward, incoming);
    d.ward -= absorbed;
    d.hp -= incoming - absorbed;
    const slot = slotOf(g);
    if (parried) {
      // a parry is a perfect block (whose +1 Resolve is counted below), and more
      gain(PARRY_RESOLVE - 1 + Math.round(stats.parryResolve));
      // Planted Feet: the turned blow builds momentum
      if (stats.parryMomentum) d.momentum = Math.min(stats.momentumMax, d.momentum + Math.round(stats.parryMomentum));
      // Perfect Timing, Riposte of Light, Chain Parry
      if (stats.parryMarks) g.marks += Math.round(stats.parryMarks);
      if (stats.parryBurden && paths.burden) d.burden = Math.min(stats.burdenCap, d.burden + Math.round(stats.parryBurden));
    }
    if (blocked) {
      emit({ type: 'block', enemyId: g.def.id }, slot);
      if (stats.blockMomentum) d.momentum = Math.min(stats.momentumMax, d.momentum + stats.blockMomentum);
      if (stats.blockHeal) heal(stats.maxHp * stats.blockHeal);
      if (stats.blockMarks && paths.radiance) g.marks += stats.blockMarks;
      if (stats.blockBurden && paths.burden) d.burden = Math.min(stats.burdenCap, d.burden + stats.blockBurden);
      // the Steel way to Resolve: a clean block (a parry's +1 is this one)
      gain(1);
    } else if (!stats.momentumKeep && incoming - absorbed > stats.maxHp * HEAVY_BLOW) {
      d.momentum = stats.momentumHalf ? Math.floor(d.momentum / 2) : 0;
    }
    if (d.hp <= 0) {
      emit({ type: 'heroDeath', enemyId: g.def.id }, slot);
      d.log.push(`${g.def.name} strikes Aren down.`);
      d.over = 'lost';
      return;
    }
    if (stats.thorns > 0) {
      const dmg = hit(g, stats.thorns, true);
      emit({ type: 'defense', kind: 'stakes', enemyId: g.def.id, damage: dmg, heal: 0 }, slot);
      settle(g);
    }
    if (paths.radiance) g.marks += stats.marksWhenHit + (stats.burningChains && paths.burden ? 1 : 0);
    if (paths.burden) {
      // a heavier blow, a heavier chain
      const heavyBlow = raw > g.def.damage * 1.5;
      d.burden = Math.min(stats.burdenCap, d.burden + stats.burdenPerHit * (heavyBlow ? 2 : 1));
      // the chains' way to Resolve: every blow taken
      if (!blocked) gain(1 + (fullBefore && stats.fullBurdenResolve ? Math.round(stats.fullBurdenResolve) : 0));
    }
    emit(
      {
        type: 'enemyStrike',
        blocked,
        parried,
        guard: parry === 'good' || parry === 'misread' ? parry : undefined,
        enemyId: g.def.id,
        heroHpRatio: d.hp / stats.maxHp,
        damage: incoming - absorbed,
        absorbed,
        burden: d.burden,
      },
      slot,
    );
    if (stats.secondWind && !d.secondWindUsed && d.hp > 0 && d.hp < stats.maxHp * 0.3) {
      d.secondWindUsed = true;
      const healed = heal(stats.maxHp * stats.secondWind);
      emit({ type: 'secondWind', enemyId: g.def.id, heal: healed }, slot);
    }
    // a parry always answers; so does a block in Counter Stance or with Counter Stance gifts
    if (!g.dead && (parried || (blocked && (stats.blockRiposte || d.counter > 0)) || (stats.riposteChance > 0 && rng.next() < stats.riposteChance))) {
      const back = hit(g, stats.power * Math.max(stats.riposteDamage, parried ? PARRY_RIPOSTE + stats.parryRiposte : 0));
      if (stats.riposteMarks && paths.radiance) g.marks += stats.riposteMarks;
      if (stats.riposteHeal) heal(stats.maxHp * stats.riposteHeal);
      if (!parried) gain(1);
      emit({ type: 'riposte', enemyId: g.def.id, damage: back }, slot);
      settle(g);
      // mastered Counter Stance: the riposte shoves the attacker back a rank
      if (d.line && d.counter > 0 && masteredIn(d, 'counter-guard') && !g.dead) push(g);
    }
    if (paths.burden && d.burden >= stats.burdenCap && !g.dead) unchain(g);
  };

  return { rng, emit, front, heal, hit, settle, pray, strike, cast, attack, slotOf, discord, stats, push, pullToFront };
}

/** Line fights: deal a fresh hand, shuffling the discard back in when the deck runs dry. */
function drawHand(d: Duel, rng: Rng): void {
  const l = d.line!;
  l.discard.push(...l.hand);
  l.hand = [];
  // a played card sits out its cooldown, then rejoins the discard
  l.discard.push(...l.resting.filter((id) => cooldownOf(d, id) <= 0));
  l.resting = l.resting.filter((id) => cooldownOf(d, id) > 0);
  for (let n = 0; n < HAND_SIZE; n++) {
    if (!l.deck.length) {
      l.deck = l.discard;
      l.discard = [];
      for (let i = l.deck.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        [l.deck[i], l.deck[j]] = [l.deck[j], l.deck[i]];
      }
    }
    const c = l.deck.pop();
    if (c) l.hand.push(c);
  }
  l.actionsLeft = LINE_ACTIONS;
}

/** Sets up a stage's fight. The returned events are what happens before the first move. */
export function startDuel(
  stats: Stats,
  startHp: number,
  enemies: Enemy[],
  rngState: number,
  paths: ActivePaths,
  kit: KitAbility[] = [],
  opts: { line?: boolean } = {},
): { duel: Duel; events: CombatEvent[] } {
  // line fights: the kit is the deck as it is (fewer than a hand's worth: the same few every round)
  const deck: AbilityId[] = kit.slice(0, DECK_SIZE).map((k) => k.id);
  const d: Duel = {
    round: 1,
    hp: Math.min(startHp, stats.maxHp),
    ward: stats.ward,
    burden: paths.burden ? Math.min(stats.startBurden, stats.burdenCap - 1) : 0,
    devotion: 0,
    prayers: 0,
    strikes: 0,
    momentum: 0,
    secondWindUsed: false,
    firstHitBlocked: stats.firstHitImmune <= 0,
    resolve: Math.max(0, RESOLVE_START + Math.round(stats.resolveStart)),
    cooldowns: {},
    kit: kit.map((k) => ({
      id: k.id,
      mastery: k.mastery,
      cost: Math.max(0, k.cost + Math.round(COST_MOD[k.id] ? stats[COST_MOD[k.id]!] : 0)),
      cooldown: Math.max(0, k.cooldown + Math.round(COOLDOWN_MOD[k.id] ? stats[COOLDOWN_MOD[k.id]!] : 0)),
      ...(k.mastered ? { mastered: true } : {}),
    })),
    noon: 0,
    hymn: 0,
    counter: 0,
    glance: 0,
    resolveMax: RESOLVE_MAX + Math.round(stats.resolveMax),
    parryWindow: stats.parryWindow,
    phase: 'player',
    attacker: null,
    foes: enemies.map((def) => ({ def, hp: def.maxHp, marks: 0, dead: false, embers: 0, sundered: 0, stunned: false, turn: 0, exposed: 0, intent: { kind: 'wait' } })),
    rngState,
    over: null,
    log: [],
  };
  const events: CombatEvent[] = [];
  const e = engine(d, stats, paths, events);
  if (paths.prayer && stats.firstPrayerInstant) e.pray();
  if (opts.line) {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(e.rng.next() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    d.line = { deck, hand: [], discard: [], resting: [], actionsLeft: LINE_ACTIONS, turning: 0 };
    drawHand(d, e.rng);
  }
  d.rngState = e.rng.state;
  if (!e.front()) d.over = 'won';
  planAll(d);
  return { duel: d, events };
}

/**
 * Aren's half of a round, in place: his move, then the field's answer. The enemies
 * act in enemyPhase (the UI plays a parry window in between). Throws on a move that is
 * not allowed.
 */
export function playerPhase(d: Duel, stats: Stats, paths: ActivePaths, action: DuelAction): CombatEvent[] {
  if (d.over) throw new Error('The fight is over');
  if (d.phase !== 'player') throw new Error('Not Aren\'s turn');
  const events: CombatEvent[] = [];
  const e = engine(d, stats, paths, events);
  const targetOf = (i: number) => {
    const f = d.foes[i];
    return f && !f.dead ? f : e.front()!;
  };
  // the front at the start of the round: only it may strike this round
  d.attacker = frontIndex(d);

  // 1. Aren's move
  if (d.line && d.line.actionsLeft <= 0) throw new Error('No actions left');
  if (action.kind === 'strike') e.strike(targetOf(action.target));
  else if (action.kind === 'shove') {
    if (!canShove(d, action.target)) throw new Error(`Cannot shove ${action.target}`);
    const f = d.foes[action.target];
    d.log.push(`Aren shoves ${f.def.name} back.`);
    e.push(f);
  } else {
    const a = getAbility(action.id);
    if (!canUse(d, a)) throw new Error(`Cannot use ${a.id} now`);
    if (d.line && !canTarget(d, a.id, action.target)) throw new Error(`${a.id} cannot target ${action.target}`);
    e.cast(a, targetOf(action.target));
    if (d.line) {
      const l = d.line;
      l.hand.splice(l.hand.indexOf(a.id), 1);
      l.resting.push(a.id);
    }
  }
  if (d.line) {
    d.line.actionsLeft--;
    // the board changed: every intent is worked out again from where the foes now stand
    if (e.front()) planAll(d);
    if (!d.over && e.front() && d.line.actionsLeft > 0) {
      d.rngState = e.rng.state;
      return events;
    }
  }

  // 2. the field answers: prayers, the companion, the defenses, embers
  if (!d.over && e.front() && paths.prayer && ++d.devotion % stats.prayerInterval === 0) e.pray();
  const m = e.front();
  if (m && stats.mercDamage > 0) {
    const dmg = e.hit(m, stats.mercDamage, stats.mercPierce > 0);
    e.emit({ type: 'merc', enemyId: m.def.id, damage: dmg }, e.slotOf(m));
    e.settle(m);
  }
  const t = e.front();
  if (t && stats.towerDamage > 0) {
    const dmg = e.hit(t, stats.towerDamage, true);
    e.emit({ type: 'defense', kind: 'tower', enemyId: t.def.id, damage: dmg, heal: 0 }, e.slotOf(t));
    e.settle(t);
  }
  const alive = d.foes.filter((x) => !x.dead);
  if (alive.length && stats.archerDamage > 0) {
    const a = alive[Math.floor(e.rng.next() * alive.length)];
    const dmg = e.hit(a, stats.archerDamage, true);
    e.emit({ type: 'defense', kind: 'archer', enemyId: a.def.id, damage: dmg, heal: 0 }, e.slotOf(a));
    e.settle(a);
  }
  if (stats.bellHeal > 0 && d.round % 4 === 0) {
    const healed = e.heal(stats.maxHp * stats.bellHeal);
    e.emit({ type: 'defense', kind: 'bell', enemyId: '', damage: 0, heal: healed });
  }
  for (const x of d.foes) {
    if (x.dead || x.embers <= 0 || stats.emberDamage <= 0) continue;
    const burned = e.hit(x, x.embers * stats.emberDamage, true);
    e.emit({ type: 'ember', enemyId: x.def.id, damage: burned, embers: x.embers }, e.slotOf(x));
    if (!stats.emberKeep) x.embers--;
    e.settle(x);
  }

  d.rngState = e.rng.state;
  if (!d.over && !e.front()) {
    d.over = 'won';
    if (d.prayers > 0) d.log.push(`The old gods answered ${d.prayers} time${d.prayers > 1 ? 's' : ''}.`);
  }
  if (!d.over) d.phase = 'enemy';
  return events;
}

/** The enemies' half of a round, in place; `parried` = the player timed a parry on the blow. */
export function enemyPhase(d: Duel, stats: Stats, paths: ActivePaths, parry: ParryResult | ParryResult[] = 'none'): CombatEvent[] {
  if (d.over || d.phase !== 'enemy') return [];
  const events: CombatEvent[] = [];
  const e = engine(d, stats, paths, events);
  const attacker = d.attacker;
  const parries = Array.isArray(parry) ? [...parry] : [parry];
  // 3. the enemies act on what they showed
  if (d.line) lineEnemies(d, e, parries);
  else if (e.front()) {
    const parryOne = parries[0] ?? 'none';
    d.foes.forEach((f, i) => {
      if (f.dead || d.over) return;
      const intent = f.intent;
      if (intent.kind === 'stunned') {
        f.stunned = false;
        return;
      }
      if (intent.kind === 'heal') {
        const g = e.front();
        if (!g || g.hp >= g.def.maxHp) return;
        const amount = Math.min(g.def.maxHp - g.hp, intent.amount ?? 0);
        g.hp += amount;
        e.emit({ type: 'zealotHeal', enemyId: g.def.id, amount }, e.slotOf(g));
        return;
      }
      if ((intent.kind === 'strike' || intent.kind === 'heavy') && i === attacker && frontIndex(d) === i) e.attack(f, intent.damage ?? f.def.damage, parryOne);
    });
  }

  // 4. the round closes: the hymn, and what lasts only a turn
  if (!d.over && d.hymn > 0 && d.line) {
    // Hymn of Discord: mostly it heals as foes hurt each other; it still hums a little
    d.hymn--;
    const healed = e.heal(stats.maxHp * Math.max(0.01, HYMN_HEAL + stats.hymnDelta) * DISCORD_HUM * (d.kit.find((k) => k.id === 'hymn-of-mending')?.mastery ?? 1));
    e.emit({ type: 'mend', heal: healed });
  } else if (!d.over && d.hymn > 0) {
    d.hymn--;
    const healed = e.heal(stats.maxHp * Math.max(0.01, HYMN_HEAL + stats.hymnDelta) * (d.kit.find((k) => k.id === 'hymn-of-mending')?.mastery ?? 1));
    e.emit({ type: 'mend', heal: healed });
  }
  if (d.noon > 0) d.noon--;
  if (d.counter > 0) d.counter--;
  for (const f of d.foes) f.held = false;
  if (d.line) d.line.turning = 0;
  d.phase = 'player';
  d.attacker = null;
  for (const id of Object.keys(d.cooldowns) as AbilityId[]) d.cooldowns[id] = Math.max(0, (d.cooldowns[id] ?? 0) - 1);
  if (d.line && !d.over) drawHand(d, e.rng);
  d.rngState = e.rng.state;
  if (!d.over && !e.front()) {
    d.over = 'won';
    if (d.prayers > 0) d.log.push(`The old gods answered ${d.prayers} time${d.prayers > 1 ? 's' : ''}.`);
  }
  if (!d.over) {
    for (const f of d.foes) {
      if (f.dead) continue;
      // a foe put off by Not Yet keeps its place in its rhythm: next round it does what it meant to
      if (f.postponed) {
        f.postponed = false;
        f.faded = true;
      } else {
        f.faded = false;
        f.turn++;
      }
      if (f.stunGuard) f.stunGuard--;
    }
    d.round++;
    planAll(d);
    if (d.round > MAX_ROUNDS) {
      const s = e.front()!;
      e.emit({ type: 'heroDeath', enemyId: s.def.id }, e.slotOf(s));
      d.log.push(`${s.def.name} cannot be broken. Aren is overwhelmed.`);
      d.over = 'lost';
    }
  }
  return events;
}

type Engine = ReturnType<typeof engine>;

/**
 * Line fights: the foes act front to back, each worked out again from where it stands
 * when its moment comes (a foe ahead may have fallen meanwhile). Blows on Aren take the
 * parries in order.
 */
function lineEnemies(d: Duel, e: Engine, parries: ParryResult[]): void {
  // only the foe in front when the round began strikes in melee: one that steps up mid-round only takes its place
  const opener = d.foes[frontIndex(d)];
  for (const f of ranks(d).map((i) => d.foes[i])) {
    if (f.dead || d.over) continue;
    const i = d.foes.indexOf(f);
    f.intent = planIntent(d, i);
    const intent = f.intent;
    if (intent.kind === 'stunned') {
      f.stunned = false;
      continue;
    }
    if (intent.kind === 'heal') {
      const g = e.front();
      if (!g || g.hp >= g.def.maxHp) continue;
      const amount = Math.min(g.def.maxHp - g.hp, intent.amount ?? 0);
      g.hp += amount;
      e.emit({ type: 'zealotHeal', enemyId: g.def.id, amount }, e.slotOf(g));
      continue;
    }
    if (intent.kind === 'strike' || intent.kind === 'heavy') {
      const raw = intent.damage ?? f.def.damage;
      if (intent.into !== undefined) {
        const g = d.foes[intent.into];
        if (!g || g.dead) continue;
        const dmg = e.hit(g, raw, true);
        e.emit({ type: 'collide', enemyId: g.def.id, damage: dmg, by: 'slam', from: i }, intent.into);
        d.log.push(`${f.def.name} slams into ${g.def.name} (${dmg}).`);
        e.discord(dmg);
        e.settle(g);
      } else if ((f === opener && i === frontIndex(d)) || intent.ranged) {
        const faded = fadedOnto(d, i);
        if (faded !== null) {
          // mastered Not Yet: the moment has passed, and the blow finds its own
          const g = d.foes[faded];
          const dmg = e.hit(g, raw, true);
          e.emit({ type: 'collide', enemyId: g.def.id, damage: dmg, by: 'turned', from: i }, faded);
          d.log.push(`${f.def.name}'s blow, put off, lands on ${g.def.name} (${dmg}).`);
          e.discord(dmg);
          e.settle(g);
        } else if (d.line!.turning > 0) {
          // Turned Blow: the gods send it into the foe behind (or ahead); with nobody there, it glances off
          d.line!.turning--;
          const onto = turnOnto(d, i);
          if (onto === null) {
            d.glance = Math.max(d.glance, 1);
            e.attack(f, raw, 'none');
          } else {
            const g = d.foes[onto];
            const dmg = e.hit(g, raw * (1 + e.stats.turnedBonus), true);
            e.emit({ type: 'collide', enemyId: g.def.id, damage: dmg, by: 'turned', from: i }, onto);
            d.log.push(`The gods turn ${f.def.name}'s blow into ${g.def.name} (${dmg}).`);
            e.discord(dmg);
            e.settle(g);
          }
        } else e.attack(f, raw, parries.shift() ?? 'none');
      }
      continue;
    }
    if (intent.kind === 'advance') {
      const order = ranks(d);
      const j = order[order.indexOf(i) - 1];
      [d.foes[i], d.foes[j]] = [d.foes[j], f];
      e.emit({ type: 'move', from: i, to: j });
    }
  }
}

/** A whole round in place, with no parry (the automatic player, tests). */
export function stepDuel(d: Duel, stats: Stats, paths: ActivePaths, action: DuelAction): CombatEvent[] {
  const events = playerPhase(d, stats, paths, action);
  return [...events, ...enemyPhase(d, stats, paths, 'none')];
}

/** A copy-on-write round, for tests and tools. */
export function takeTurn(d: Duel, stats: Stats, paths: ActivePaths, action: DuelAction): { duel: Duel; events: CombatEvent[] } {
  const copy = structuredClone(d);
  const events = stepDuel(copy, stats, paths, action);
  return { duel: copy, events };
}

/** Copy-on-write halves of a round, for the UI. */
export function takePlayerPhase(d: Duel, stats: Stats, paths: ActivePaths, action: DuelAction): { duel: Duel; events: CombatEvent[] } {
  const copy = structuredClone(d);
  return { duel: copy, events: playerPhase(copy, stats, paths, action) };
}
export function takeEnemyPhase(d: Duel, stats: Stats, paths: ActivePaths, parry: ParryResult | ParryResult[]): { duel: Duel; events: CombatEvent[] } {
  const copy = structuredClone(d);
  return { duel: copy, events: enemyPhase(copy, stats, paths, parry) };
}

/**
 * A sensible player, for the Long Night and the balance tools: mend when low, answer
 * a heavy blow (stun or ward), pull a healer forward, spend Resolve on the
 * strongest ready ability, otherwise strike the front. It never parries.
 */
export function autoAction(d: Duel, stats: Stats, kit: Ability[], paths?: ActivePaths): DuelAction {
  if (d.line && paths) return lineAutoAction(d, stats, kit, paths);
  return ruleAction(d, stats, kit);
}

/**
 * Line fights: try every move (each card and the strike, at each foe it may aim at),
 * finish the round with the rule-based player, let the foes answer, and keep the move
 * that leaves Aren best off. It reads one round ahead, never parries.
 */
function lineAutoAction(d: Duel, stats: Stats, kit: Ability[], paths: ActivePaths): DuelAction {
  const alive = ranks(d);
  const moves: DuelAction[] = alive.map((i) => ({ kind: 'strike', target: i }));
  for (const i of alive) if (canShove(d, i)) moves.push({ kind: 'shove', target: i });
  for (const id of new Set(d.line!.hand)) {
    const a = kit.find((k) => k.id === id);
    if (!a || !canUse(d, a)) continue;
    for (const i of alive) if (canTarget(d, id, i)) moves.push({ kind: 'ability', id, target: i });
  }
  const worth = (x: Duel) =>
    x.over === 'lost' ? -1e9 : x.over === 'won' ? 1e6 + x.hp : 2 * x.hp + x.ward - x.foes.reduce((sum, f) => sum + (f.dead ? 0 : f.hp), 0);
  let best = moves[0];
  let bestWorth = -Infinity;
  for (const move of moves) {
    const x = structuredClone(d);
    try {
      playerPhase(x, stats, paths, move);
      if (!x.over && x.phase === 'player') playerPhase(x, stats, paths, ruleAction(x, stats, kit));
    } catch {
      continue;
    }
    enemyPhase(x, stats, paths, 'none');
    const w = worth(x);
    if (w > bestWorth) {
      bestWorth = w;
      best = move;
    }
  }
  return best;
}

/** The rule-based player (old fights, and the second move of a line round). */
function ruleAction(d: Duel, stats: Stats, kit: Ability[]): DuelAction {
  const alive = d.foes.map((f, i) => ({ f, i })).filter(({ f }) => !f.dead);
  const front = alive[0];
  const ready = (id: AbilityId) => kit.find((a) => a.id === id && canUse(d, a));
  const use = (id: AbilityId, target = front.i): DuelAction => ({ kind: 'ability', id, target });
  const hurt = d.hp / stats.maxHp;
  if (hurt < 0.45 && ready('desperate-plea')) return use('desperate-plea');
  if (hurt < 0.6 && d.hymn === 0 && ready('hymn-of-mending')) return use('hymn-of-mending');
  const heavy = front.f.intent.kind === 'heavy' && (front.f.intent.damage ?? 0) > stats.maxHp * 0.12;
  if (heavy) {
    // a stun that also hurts first; the whole-field flash only when there is a field
    const answers: AbilityId[] = ['shield-bash', 'dawn-spear', ...(alive.length >= 2 ? (['blinding-flash'] as AbilityId[]) : []), 'shoulder-chains', 'sanctuary', 'desperate-plea', 'counter-guard'];
    for (const id of answers) if (ready(id)) return use(id);
  }
  // a healer behind the line: drag it forward
  const healer = alive.find(({ f, i }) => i !== front.i && f.def.tags.includes('zealot'));
  if (healer && ready('drag-forward') && canTarget(d, 'drag-forward', healer.i)) return use('drag-forward', healer.i);
  // finish off with Last Rites
  const dying = alive.find(({ f }) => f.hp < f.def.maxHp * LAST_RITES_BELOW);
  if (dying && ready('last-rites')) return use('last-rites', dying.i);
  if (d.resolve <= 2 && hurt > 0.5 && ready('take-penance')) return use('take-penance');
  const damage = kit
    .filter((a) => canUse(d, a) && !['desperate-plea', 'hymn-of-mending', 'sanctuary', 'counter-guard', 'drag-forward', 'take-penance', 'blinding-flash'].includes(a.id))
    .filter((a) => a.id !== 'last-rites' || alive.length > 0)
    .sort((a, b) => b.cost - a.cost)[0];
  if (damage) return use(damage.id, healer && healer.f.hp <= stats.power * 3 ? healer.i : front.i);
  return { kind: 'strike', target: front.i };
}
