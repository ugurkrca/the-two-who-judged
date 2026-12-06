import type { Ability } from './abilities';
import type { Rng } from './rng';
import type { CombatEvent, Enemy, Stats } from './types';

/** CombatEvent without its round; the round is added when the event is emitted. */
type Beat = CombatEvent extends infer E ? (E extends unknown ? Omit<E, 'round' | 'hp' | 'ward'> : never) : never;

export interface AbilityUse {
  ability: Ability;
  /** Rounds until ready at the start of the stage. */
  cooldown: number;
  /** Cast whenever ready (Auto mode). */
  auto: boolean;
  /** Rounds in which the player pressed the ability button. */
  casts: number[];
}

export interface ActivePaths {
  radiance: boolean;
  burden: boolean;
  prayer: boolean;
}

export interface CombatResult {
  won: boolean;
  heroHp: number;
  log: string[];
  events: CombatEvent[];
  /** Ability cooldown left at the end of the stage. */
  cooldown: number;
}

const ABILITY_JUDGMENT = 1.5;
const ABILITY_UNCHAIN = 1.5;
const ABILITY_PRAYER = 2;
const STEADY_STRIKE = 2;

const MAX_ROUNDS = 1500;
const HOLLOW_JUDGMENT_BONUS = 1.25;
const ZEALOT_HEAL = 0.08;
const ZEALOT_EVERY = 3;
/** Share of Unchain damage that lashes every other enemy. */
const UNCHAIN_LASH = 0.2;
/** A blow above this share of Max HP breaks Aren's momentum. */
const HEAVY_BLOW = 0.2;
const SHIELD_BASH = 1.2;
const SHIELD_BASH_MOMENTUM = 3;
const RELENTLESS_STEP = 0.1;
const RELENTLESS_EVERY = 10;
const CHAIN_SHARE = 0.5;
const MARTYR_BURDEN = 2;
const MARTYR_HEAL_PER_BURDEN = 0.02;

interface Foe {
  def: Enemy;
  hp: number;
  marks: number;
  dead: boolean;
  /** Embers burning on it; each burns every round, then one goes out. */
  embers: number;
  /** Armor stripped away by Aren's blade. */
  sundered: number;
}

/**
 * Auto-battles a stage. Enemies come forward one at a time; the ones behind
 * can still act (zealots heal the front one). Each round Aren strikes, prayers
 * may fire, then the front enemy strikes back.
 */
export function fightStage(
  stats: Stats,
  startHp: number,
  enemies: Enemy[],
  rng: Rng,
  paths: ActivePaths,
  use?: AbilityUse,
): CombatResult {
  const log: string[] = [];
  const events: CombatEvent[] = [];
  let round = 0;
  const emit = (e: Beat): void => {
    events.push({ ...e, round, hp: Math.max(0, hp), ward } as CombatEvent);
  };
  let cooldown = use?.cooldown ?? 0;
  const foes: Foe[] = enemies.map((def) => ({ def, hp: def.maxHp, marks: 0, dead: false, embers: 0, sundered: 0 }));

  let hp = Math.min(startHp, stats.maxHp);
  let ward = stats.ward;
  let burden = paths.burden ? Math.min(stats.startBurden, stats.burdenCap - 1) : 0;
  let devotion = 0;
  let prayers = 0;
  let strikes = 0;
  /** Momentum: strikes in a row without being hurt. */
  let momentum = 0;
  let secondWindUsed = false;
  let stunned = false;
  let firstHitBlocked = stats.firstHitImmune <= 0;

  const front = () => foes.find((f) => !f.dead);
  /** The penitent refuses every mercy but the chains' own. */
  const heal = (amount: number, fromChains = false) => {
    if (stats.penitent && !fromChains) return 0;
    const before = hp;
    hp = Math.min(stats.maxHp, hp + Math.round(amount));
    return hp - before;
  };
  const hit = (f: Foe, raw: number, pierce = false) => {
    const armor = Math.max(0, (f.def.armor ?? 0) - stats.armorShred - f.sundered);
    const dmg = Math.max(1, Math.round(raw - (pierce ? 0 : armor)));
    f.hp -= dmg;
    return dmg;
  };
  const settle = (f: Foe) => {
    if (f.dead || f.hp > 0) return;
    f.dead = true;
    emit({ type: 'enemyDeath', enemyId: f.def.id });
    log.push(`Aren slays ${f.def.name}.`);
    if (f.def.deathLine) log.push(`  ${f.def.name}: "${f.def.deathLine}"`);
    const next = front();
    if (next && stats.spreadingLight && f.marks > 0) next.marks += f.marks;
  };

  const pray = (boost = 1) => {
    prayers++;
    const potency = stats.prayerPotency * boost;
    const healBoost = stats.martyrsHymn ? 1 + MARTYR_HEAL_PER_BURDEN * burden : 1;
    const healed = heal(stats.maxHp * stats.prayerHeal * potency * healBoost);
    const warded = Math.round((stats.prayerWard + stats.prayerWardBonus) * potency);
    ward += warded;
    let smite = 0;
    const f = front();
    if (stats.prayerSmite > 0 && f) {
      smite = hit(f, stats.power * stats.prayerSmite * potency);
      settle(f);
    }
    if (stats.martyrsHymn && paths.burden) burden = Math.min(stats.burdenCap, burden + MARTYR_BURDEN);
    // Censer of Dawn: every prayer scatters embers
    if (stats.prayerEmbers) for (const x of foes) if (!x.dead) x.embers += stats.prayerEmbers;
    // Psalm of Steel: prayers steady the arm
    if (stats.prayerMomentum) momentum = Math.min(stats.momentumMax, momentum + stats.prayerMomentum);
    // Dawn Chorus: every prayer marks the whole field
    if (stats.prayerMarks && paths.radiance) for (const x of foes) if (!x.dead) x.marks += stats.prayerMarks;
    emit({ type: 'prayer', heal: healed, warded, smite });
  };

  const judgment = (f: Foe, boost = 1) => {
    if (stats.emberOnJudgment) f.embers += stats.emberOnJudgment;
    const raw = stats.power * stats.judgmentMultiplier * boost * (f.def.tags.includes('hollow') ? HOLLOW_JUDGMENT_BONUS : 1);
    // Judgment is light: it ignores armor, and the blinded enemy loses its next strike.
    const dmg = hit(f, raw, true);
    f.marks = 0;
    stunned = true;
    emit({ type: 'judgment', enemyId: f.def.id, damage: dmg });
    log.push(`Judgment falls on ${f.def.name} (${dmg}).`);
    ward += stats.judgmentWard;
    if (stats.judgmentChain) {
      const other = foes.find((o) => !o.dead && o !== f);
      if (other) {
        const chained = hit(other, raw * CHAIN_SHARE, true);
        emit({ type: 'judgment', enemyId: other.def.id, damage: chained });
        settle(other);
      }
    }
    settle(f);
    if (stats.sanctifiedJudgment && paths.prayer) pray();
  };

  const unchain = (f: Foe, boost = 1) => {
    // Searing Links: the chains burn through the light already on the enemy
    const searing = paths.radiance ? 1 + stats.unchainMarkBonus * f.marks : 1;
    if (stats.unchainMarkBonus && paths.radiance) f.marks = 0;
    const dmg = hit(f, burden * stats.power * stats.unchainMultiplier * boost * searing);
    const healed = heal(stats.maxHp * stats.unchainHealPerBurden * burden, true);
    emit({ type: 'unchain', enemyId: f.def.id, damage: dmg, healed });
    // the broken chains lash out at everything else on the field
    for (const other of foes) {
      if (other === f || other.dead) continue;
      const lash = hit(other, burden * stats.power * stats.unchainMultiplier * boost * UNCHAIN_LASH);
      emit({ type: 'judgment', enemyId: other.def.id, damage: lash });
      settle(other);
    }
    log.push(`Aren breaks his chains on ${f.def.name} (${dmg}).`);
    burden = stats.burdenKeep;
    if (stats.unchainStun) stunned = true;
    // Molten Chains: the broken links set the whole field alight
    if (stats.unchainEmbers) for (const x of foes) if (!x.dead) x.embers += stats.unchainEmbers;
    settle(f);
    // Penance Bell: breaking the chains rings a prayer
    if (stats.unchainPrays && paths.prayer) pray();
  };

  if (paths.prayer && stats.firstPrayerInstant) pray();

  const castAbility = (f: Foe) => {
    const a = use!.ability;
    cooldown = a.cooldown;
    switch (a.id) {
      case 'steady-strike': {
        const dmg = hit(f, stats.power * STEADY_STRIKE);
        emit({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: dmg });
        log.push(`Steady Strike hits ${f.def.name} (${dmg}).`);
        settle(f);
        break;
      }
      case 'dawn-spear':
        emit({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        judgment(f, ABILITY_JUDGMENT);
        break;
      case 'shoulder-chains':
        emit({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        burden = stats.burdenCap;
        unchain(f, ABILITY_UNCHAIN);
        break;
      case 'shield-bash': {
        // the shield, not the sword: a stunning blow that sets the rhythm
        const dmg = hit(f, stats.power * SHIELD_BASH);
        emit({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: dmg });
        log.push(`Shield Bash staggers ${f.def.name} (${dmg}).`);
        stunned = true;
        momentum = Math.min(stats.momentumMax, momentum + SHIELD_BASH_MOMENTUM);
        settle(f);
        break;
      }
      case 'desperate-plea':
        emit({ type: 'ability', ability: a.id, enemyId: f.def.id, damage: 0 });
        pray(ABILITY_PRAYER);
        break;
    }
  };

  for (round = 1; round <= MAX_ROUNDS; round++) {
    let f = front();
    if (!f) break;

    // the active ability fires at the start of the round
    if (use && cooldown <= 0 && (use.auto || use.casts.includes(round))) {
      castAbility(f);
      f = front();
      if (!f) break;
    }
    if (cooldown > 0) cooldown--;

    // Aren strikes
    const crit = rng.next() < stats.critChance;
    const surge = 1 + stats.momentumPerHit * momentum;
    const dmg = hit(f, stats.power * (crit ? stats.critMultiplier : 1) * surge);
    if (stats.momentumPerHit) momentum = Math.min(stats.momentumMax, momentum + 1 + (crit ? stats.critMomentum : 0));
    if (stats.sunder) f.sundered = Math.min(f.def.armor ?? 0, f.sundered + stats.sunder);
    if (paths.radiance) f.marks += crit ? stats.critMarks : stats.marksPerHit;
    if (stats.emberOnHit) f.embers += stats.emberOnHit;
    emit({ type: 'heroStrike', enemyId: f.def.id, crit, damage: dmg, marks: paths.radiance ? f.marks : 0 });
    if (paths.radiance && f.hp > 0 && f.marks >= stats.radianceThreshold) judgment(f);
    settle(f);

    // Omens: every few strikes the old sky answers with thunder on every enemy
    strikes++;
    if (stats.omenDamage > 0 && strikes % stats.omenEvery === 0) {
      let total = 0;
      for (const x of foes) {
        if (x.dead) continue;
        total += hit(x, stats.power * stats.omenDamage, true);
        if (stats.omenMarks && paths.radiance) x.marks += stats.omenMarks;
      }
      ward += stats.omenWard;
      if (stats.omenBurden && paths.burden) burden = Math.min(stats.burdenCap, burden + stats.omenBurden);
      emit({ type: 'omen', enemyId: '', damage: total, warded: stats.omenWard });
      log.push(`The old sky answers: thunder on every enemy (${total}).`);
      for (const x of foes) settle(x);
    }

    // prayers
    if (paths.prayer && ++devotion % stats.prayerInterval === 0) pray();

    // the companion strikes the front enemy
    const m = front();
    if (m && stats.mercDamage > 0) {
      const dmg = hit(m, stats.mercDamage, stats.mercPierce > 0);
      emit({ type: 'merc', enemyId: m.def.id, damage: dmg });
      settle(m);
    }

    // Myrrhane's defenses: towers shoot the front enemy, archers whoever they can see, the bell rings
    const t = front();
    if (t && stats.towerDamage > 0) {
      const dmg = hit(t, stats.towerDamage, true);
      emit({ type: 'defense', kind: 'tower', enemyId: t.def.id, damage: dmg, heal: 0 });
      settle(t);
    }
    const alive = foes.filter((x) => !x.dead);
    if (alive.length && stats.archerDamage > 0) {
      const a = alive[Math.floor(rng.next() * alive.length)];
      const dmg = hit(a, stats.archerDamage, true);
      emit({ type: 'defense', kind: 'archer', enemyId: a.def.id, damage: dmg, heal: 0 });
      settle(a);
    }
    if (stats.bellHeal > 0 && round % 4 === 0) {
      const healed = heal(stats.maxHp * stats.bellHeal);
      emit({ type: 'defense', kind: 'bell', enemyId: '', damage: 0, heal: healed });
    }

    // embers burn on every enemy, then one goes out
    for (const x of foes) {
      if (x.dead || x.embers <= 0 || stats.emberDamage <= 0) continue;
      const burned = hit(x, x.embers * stats.emberDamage, true);
      emit({ type: 'ember', enemyId: x.def.id, damage: burned, embers: x.embers });
      if (!stats.emberKeep) x.embers--;
      settle(x);
    }

    const g = front();
    if (!g) break;

    // zealots behind the line heal the front enemy
    if (round % ZEALOT_EVERY === 0) {
      for (const z of foes) {
        if (z.dead || !z.def.tags.includes('zealot') || g.hp >= g.def.maxHp) continue;
        const amount = Math.min(g.def.maxHp - g.hp, Math.round(g.def.maxHp * ZEALOT_HEAL));
        g.hp += amount;
        emit({ type: 'zealotHeal', enemyId: g.def.id, amount });
      }
    }

    // the front enemy strikes back
    if (stunned) {
      stunned = false;
      continue;
    }
    if (g.def.tags.includes('brute') && round % 2 === 1) continue;
    let raw = g.def.damage;
    if (g.def.tags.includes('relentless')) raw *= 1 + RELENTLESS_STEP * Math.floor(round / RELENTLESS_EVERY);
    // the shield: a clean block turns the blow aside entirely
    const blocked = stats.blockChance > 0 && rng.next() < stats.blockChance;
    let incoming = blocked ? 0 : Math.max(1, Math.round(raw - stats.armor));
    if (paths.burden) incoming = Math.max(1, Math.round(incoming * (1 - burden * stats.burdenReduction)));
    if (!firstHitBlocked) {
      // Hold the Line: the first blow of the stage glances off
      firstHitBlocked = true;
      ward += incoming;
    }
    const absorbed = Math.min(ward, incoming);
    ward -= absorbed;
    hp -= incoming - absorbed;
    if (blocked) {
      emit({ type: 'block', enemyId: g.def.id });
      if (stats.blockMomentum) momentum = Math.min(stats.momentumMax, momentum + stats.blockMomentum);
      if (stats.blockHeal) heal(stats.maxHp * stats.blockHeal);
      if (stats.blockMarks && paths.radiance) g.marks += stats.blockMarks;
      if (stats.blockBurden && paths.burden) burden = Math.min(stats.burdenCap, burden + stats.blockBurden);
    } else if (!stats.momentumKeep && incoming - absorbed > stats.maxHp * HEAVY_BLOW) {
      // only a heavy blow breaks his rhythm
      momentum = stats.momentumHalf ? Math.floor(momentum / 2) : 0;
    }
    if (hp <= 0) {
      emit({ type: 'heroDeath', enemyId: g.def.id });
      log.push(`${g.def.name} strikes Aren down.`);
      return { won: false, heroHp: 0, log, events, cooldown };
    }
    // the stakes bite whoever strikes at the walls
    if (stats.thorns > 0) {
      const dmg = hit(g, stats.thorns, true);
      emit({ type: 'defense', kind: 'stakes', enemyId: g.def.id, damage: dmg, heal: 0 });
      settle(g);
    }
    if (paths.radiance) g.marks += stats.marksWhenHit + (stats.burningChains && paths.burden ? 1 : 0);
    if (paths.burden) burden = Math.min(stats.burdenCap, burden + stats.burdenPerHit);
    emit({
      type: 'enemyStrike',
      blocked,
      enemyId: g.def.id,
      heroHpRatio: hp / stats.maxHp,
      damage: incoming - absorbed,
      absorbed,
      burden,
    });
    // second wind: once a stage, when Aren is close to falling
    if (stats.secondWind && !secondWindUsed && hp > 0 && hp < stats.maxHp * 0.3) {
      secondWindUsed = true;
      const healed = heal(stats.maxHp * stats.secondWind);
      emit({ type: 'secondWind', enemyId: g.def.id, heal: healed });
    }
    // Riposte: the chained strike back (a block always answers with Counter Stance)
    if (!g.dead && ((blocked && stats.blockRiposte) || (stats.riposteChance > 0 && rng.next() < stats.riposteChance))) {
      const back = hit(g, stats.power * stats.riposteDamage);
      if (stats.riposteMarks && paths.radiance) g.marks += stats.riposteMarks;
      if (stats.riposteHeal) heal(stats.maxHp * stats.riposteHeal);
      emit({ type: 'riposte', enemyId: g.def.id, damage: back });
      settle(g);
    }
    if (paths.burden && burden >= stats.burdenCap && !g.dead) unchain(g);
  }

  const survivor = front();
  if (survivor) {
    // Stalemate guard: an endless fight counts as a loss.
    emit({ type: 'heroDeath', enemyId: survivor.def.id });
    log.push(`${survivor.def.name} cannot be broken. Aren is overwhelmed.`);
    return { won: false, heroHp: 0, log, events, cooldown };
  }
  if (prayers > 0) log.push(`The old gods answered ${prayers} time${prayers > 1 ? 's' : ''}.`);
  return { won: true, heroHp: hp, log, events, cooldown };
}
