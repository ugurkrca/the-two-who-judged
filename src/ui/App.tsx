import { useCallback, useEffect, useRef, useState } from 'react';
import { ENEMIES, STARS, ZONES, getEnemy, getPerk, getStar, getZone } from '../sim/content';
import { iliasStays, storyWhen } from '../sim/story';
import { SILENCE_MAX, STEP_NAMES, cleanse, cleanseCost, companionsSilent, fireSilent, isHollow, silenceOf } from '../sim/silence';
import { TRADER_PRICE, buyFromTrader, nextTraderVisit, traderOpen, traderStock } from '../sim/trader';
import { isBranchOpen } from '../sim/constellation';
import { logRun, readRuns, runLogText } from './runLog';
import { K, useKeys } from './keys';
import { isCalm, setCalm } from './calm';
import { OATHS, OATH_ESSENCE, type OathId } from '../sim/oaths';
import { dailyRoad, today } from '../sim/daily';

const DAILY_KEY = 'the-two-who-judged:daily';
/** Best stage reached on the road of each day (kept in this browser). */
function readDaily(): Record<string, { zone: string; best: number; of: number }> {
  try {
    return JSON.parse(localStorage.getItem(DAILY_KEY) ?? '{}');
  } catch {
    return {};
  }
}
import { FORGE_TEMPER_COST, buyForgeTemper, lessonCost, takeLesson } from '../sim/spend';
import {
  PATH_BONUS_TEXT,
  buildHero,
  pathCounts,
  walkedPath,
  offeringCost,
  rerollCost,
  rerollOffer,
  choosePerk,
  fightNextStage,
  finishExpedition,
  isZoneUnlocked,
  isZoneVisible,
  startExpedition,
  withdrawExpedition,
  beginStage,
  actInStage,
  enemyTurn,
  giftLevel,
  MAX_GIFT_LEVEL,
  CURSE_ID,
  isLineFight,
} from '../sim/expedition';
import { DECK_SIZE, RESOLVE_MAX, STRIKE_RESOLVE, canShove, canTarget, canUse, cooldownOf, costOf, pendingAttacks, turnedBlows, type DuelAction, type Intent, type ParryResult } from '../sim/duel';
import { newGame, startNewGamePlus } from '../sim/state';
import { starLevel } from '../sim/star';
import type { AbilityId, CombatEvent, Expedition, GameState, PathSource, Perk, Zone } from '../sim/types';
import { ABILITIES, LOADOUT_SLOTS, MASTERY_PER_STAR, abilityKit, getAbility, isAbilityUnlocked, lockReason } from '../sim/abilities';
import { isLegendary, equippedArmor, newArmorWaiting } from '../sim/armory';
import { MERCS, activeMerc, isMercAvailable } from '../sim/mercs';
import { cancelPending, preloadVoices, isMuted, isSpeaking, later, pick, setLoop, setMuted, sfx, speak, whenVoiceIdle, getVolume, setVolume, type VolumeKind } from './audio';
import { SCENES, displayName, getLine, getScene, linesWithPrefix } from './lines';
import { CombatStage, parryWindowMs, type CombatStageApi, type StageMode } from './CombatStage';
import { ArmoryPanel } from './ArmoryPanel';
import { ICONS, ICON_AUTHORS } from './icons';
import { AchievementToasts, AchievementsPanel, type Toast } from './Achievements';
import { Tutorial, type TutorialGroup } from './Tutorial';
import { ACHIEVEMENTS, earnedFromExpedition, earnedFromStage, earnedFromState } from '../sim/achievements';
import { MercsPanel } from './MercsPanel';
import { ConstellationPanel } from './ConstellationPanel';
import { GLOSSARY, glossaryText } from './glossary';
import { hasNewTopic, openTopics, type Topic, type TopicChoice } from './topics';
import { HubScene } from './HubScene';
import { SceneView } from './SceneView';
import { clearSave, exportSave, importSave, isSandbox, loadGame, saveGame, setSandbox } from './storage';
import { SANDBOX_ESSENCE, sandboxGame } from '../sim/state';

// ---------- audio and voice tables ----------

const ZONE_AMBIENCE: Record<string, string> = {
  'myrrhane-outskirts': 'amb-myrrhane',
  'road-east': 'amb-road-east',
  'ur-sakkar': 'amb-ur-sakkar',
  ashes: 'amb-ashes',
  'keepers-hollow': 'amb-hollow',
  'shining-road': 'amb-shining-road',
  'gilded-village': 'amb-shining-road',
  'sweepers-sermon': 'amb-ashes',
  'under-seal': 'amb-under-seal',
  'wells-stair': 'amb-well',
  descent: 'amb-well',
  'last-keepers': 'amb-under-seal',
  'the-gate': 'amb-under-seal',
  'long-night': 'amb-ashes',
};
const ZONE_MUSIC: Record<string, string> = {
  'myrrhane-outskirts': 'music/combat',
  'road-east': 'music/road-east',
  'ur-sakkar': 'music/ur-sakkar',
  ashes: 'music/ashes',
  'keepers-hollow': 'music/hollow',
  'shining-road': 'music/shining-road',
  'gilded-village': 'music/shining-road',
  'sweepers-sermon': 'music/ashes',
  'under-seal': 'music/under-seal',
  'wells-stair': 'music/well',
  descent: 'music/vael-unbound',
  'last-keepers': 'music/under-seal',
  'the-gate': 'music/hesper',
  'long-night': 'music/combat',
};
const ZONE_ENTRY_LINE: Record<string, string> = {
  'myrrhane-outskirts': 'loc.outskirts.01',
  'road-east': 'loc.road.01',
  'ur-sakkar': 'loc.ursakkar.03',
};
const BOSS_LINE: Record<string, string> = {
  'temple-husk': 'boss.husk.01',
  'salt-colossus': 'boss.colossus.01',
  'lapis-judge': 'boss.lapis.02',
  'mourning-choir': 'boss.choir.01',
  'seal-warden': 'boss.warden.01',
  'gilded-prophet': 'boss.prophet.01',
  'ilias-sermon': 'boss.ilias.01',
  'hollow-mother': 'boss.mother.01',
  theia: 'boss.theia.01',
  'vael-unbound': 'h5.boss.intro',
  hesper: 'f5.boss.intro',
};
/** Scenes that play the first time Aren sets out for a zone. */
/** Scenes that play the first time a zone is cleared. */
const ZONE_CLEAR_SCENES: Record<string, string[]> = {
  ashes: ['a3-keepers', 'a3-letters', 'a3-vael', 'a3-cultist'],
  'keepers-hollow': ['a3-ilias'],
  // Ilias learns what the light was (if he is still at the fire), then the altar
  'shining-road': ['a4-ilias', 'a4-village'],
  // Nan's grave, then the point of no return
  'under-seal': ['a4-grave', 'a4-end'],
  descent: ['h5-chains'],
  'last-keepers': ['f5-haros'],
  'the-gate': ['f5-end'],
};
const ENDING_SCENES = ['h5-chains', 'f5-end'];

const ZONE_INTRO_SCENE: Record<string, string> = {
  'myrrhane-outskirts': 'a1-light',
  'road-east': 'a2-road',
  'ur-sakkar': 'a2-haros',
  ashes: 'a3-ashes',
  'shining-road': 'a4-road',
  'sweepers-sermon': 'a4-sermon',
  'gilded-village': 'a4-gilded',
  'under-seal': 'a4-haros',
  descent: 'h5-down',
  'last-keepers': 'f5-hand',
  'the-gate': 'f5-hesper',
};

/** Voice line prefix used when the smith first presents each armor. */
const ARMOR_LINE: Record<string, string> = {
  'guards-cuirass': 'cuirass',
  'gilded-mail': 'gilded',
  'temple-bronze': 'bronze',
  'penitents-links': 'links',
};

/** Who travels with Aren; set by the app, read by stage playback. */
const companions = { dog: false, merc: null as string | null };
/** In sieges and the Long Night, last words already spoken this expedition (so they don't repeat). */
const spokenThisRun = new Set<string>();

const ABILITY_SOUND: Record<AbilityId, string> = {
  'steady-strike': 'hit-crit',
  'dawn-spear': 'perk-vael',
  sunlance: 'perk-vael',
  'blinding-flash': 'perk-vael',
  'high-noon': 'perk-vael',
  'shoulder-chains': 'perk-haros',
  'drag-forward': 'perk-haros',
  'take-penance': 'perk-haros',
  'chain-storm': 'perk-haros',
  'desperate-plea': 'perk-gods',
  sanctuary: 'perk-gods',
  'hymn-of-mending': 'perk-gods',
  'last-rites': 'perk-gods',
  'shield-bash': 'perk-wall',
  'counter-guard': 'perk-wall',
  sunder: 'hit-crit',
  'brennos-lesson': 'hit-crit',
};

const range = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);

const SOUNDS = {
  strike: range('hit-sword-', 1, 6),
  clash: range('clash-', 1, 4),
  effort: range('hero-effort-', 1, 4),
  enemyHitsHero: range('enemy-hit-hero-', 1, 5),
  heroHurt: range('hero-hurt-', 1, 8),
  heroLowHp: range('hero-lowhp-', 1, 2),
  silenceHurt: range('enemy-hurt-silence-', 1, 3),
  cultHurt: range('enemy-hurt-cult-', 1, 2),
  bossHurt: range('boss-hurt-', 1, 2),
  silenceDeath: ['enemy-death-silence', ...range('enemy-death-silence-', 2, 4)],
  cultDeath: ['enemy-death-cult', ...range('enemy-death-cult-', 2, 4)],
};

/** Random pick from a list; undefined when the list is empty. */
const any = (list: string[]): string | undefined => (list.length ? pick(...list) : undefined);
/** Voice-line names of the companions. */
const MERC_VOICE: Record<string, string> = { apprentice: 'pelos', whisperer: 'nysa', spear: 'akhet', archer: 'lysa', sister: 'auria' };
/** A random ticked companion line for a moment (hire, out, kill, hurt, walls, fall). */
const mercLine = (mercId: string | null, moment: string) =>
  mercId && MERC_VOICE[mercId] ? any(linesWithPrefix(`merc.${MERC_VOICE[mercId]}.${moment}.`)) : undefined;

/** A random one of the voiced lines among ids. */
const anyLine = (ids: string[]) => any(ids.filter((id) => !!getLine(id)));

/** Who the Silence has quieted: companions at Hushed, the fire at Silent, Aren himself when Hollow. */
const FIRE_SPEAKERS = new Set(['NINE', 'THEIA', 'SMITH', 'ILIAS']);
const COMPANION_SPEAKERS = new Set(['PELOS', 'NYSA', 'AKHET', 'LYSA', 'AURIA']);
function silencedSpeaker(state: GameState, speaker: string, id: string): boolean {
  if (id.startsWith('sil.') || id.startsWith('cle.') || id.startsWith('hol.') || id.startsWith('tut.')) return false;
  if (COMPANION_SPEAKERS.has(speaker)) return companionsSilent(state);
  if (FIRE_SPEAKERS.has(speaker)) return fireSilent(state);
  if (speaker === 'AREN') return isHollow(state);
  return false;
}

const AUTO_FIGHT_MS = 700;
const BEAT_MS = 330;
const MAX_BEATS = 14;
const SUBTITLE_MIN_MS = 2500;

const SOURCE_LABEL: Record<Perk['source'], string> = {
  vael: 'Radiance · the Envoy',
  gods: 'Prayer · forgotten gods',
  haros: 'Burden · the Well',
  wall: "Steel · Aren's own",
  duo: 'Entwined gift',
};

type Say = (lineId: string | undefined, delayMs?: number, priority?: boolean) => void;

/** Long fights are thinned to a readable number of beats; deaths and crits always stay. */
export function thinEvents(events: CombatEvent[]): CombatEvent[] {
  if (events.length <= MAX_BEATS) return events;
  const important = (e: CombatEvent) =>
    // the line's order: dropping a move would leave the figures where the fight no longer has them (and a wind-up on the wrong one)
    e.type === 'move' ||
    e.type === 'drag' ||
    // a blow on Aren is always shown: it is what the parry was for
    e.type === 'enemyStrike' ||
    e.type === 'enemyDeath' ||
    e.type === 'heroDeath' ||
    e.type === 'judgment' ||
    e.type === 'unchain' ||
    (e.type === 'heroStrike' && e.crit);
  const others = events.filter((e) => !important(e));
  const budget = Math.max(1, MAX_BEATS - (events.length - others.length));
  const stride = others.length / budget;
  const keep = new Set(
    Array.from({ length: Math.min(budget, others.length) }, (_, i) => others[Math.floor(i * stride)]),
  );
  return events.filter((e) => important(e) || keep.has(e));
}

/**
 * Plays a resolved stage beat by beat with sounds and barks. Returns how long the
 * beats last and a finale (outcome sting, perk offer) that the caller plays once
 * nobody is speaking anymore, so voices are never cut off by the stage ending.
 */
/** The enemies a stage actually fought (sieges draw at random) and whether it is a boss. */
function stageWave(before: Expedition, after: Expedition) {
  const zone = getZone(before.zoneId);
  const wave = after.lastWave?.length ? after.lastWave : zone.stages[before.stageIndex];
  const isBoss = zone.endless ? (before.stageIndex + 1) % 5 === 0 : before.stageIndex === zone.stages.length - 1;
  return { wave, isBoss };
}

function playStage(
  before: Expedition,
  after: Expedition,
  say: Say,
  vaelCold: boolean,
  stage: CombatStageApi | null,
  onRound: (round: number) => void,
  fromRound = 0,
  onVitals: (hp: number, ward: number, resolve?: number) => void = () => {},
  /** The boss has already arrived and spoken: start fighting at once. */
  introDone = false,
): { duration: number; finale: () => void } {
  const zone = getZone(before.zoneId);
  // sieges and the Long Night draw their waves at random: show who was actually fought
  const { wave } = stageWave(before, after);
  /** Visual cue at the same moment as its sound. */
  /** The enemy the current beat happens to (its place in the wave). */
  let beatSlot: number | null = null;
  const show = (at: number, fn: (s: CombatStageApi) => void) => {
    const slot = beatSlot;
    later(() => {
      if (!stage) return;
      stage.focus(slot);
      fn(stage);
    }, Math.max(0, at));
  };
  // A replay after a mid-fight ability picks up where the fight was: no new entrance.
  const resumed = fromRound > 0 || introDone;
  if (!resumed) show(0, (s) => s.spawn(wave));
  if (!resumed && companions.dog && Math.random() < 0.6) sfx(pick('dog-bark-1', 'dog-bark-2', 'dog-bark-3'), 0.4, 500);
  let t = resumed ? 150 : 700;
  let lastRound = -1;
  // (a boss's entrance and words are played before the fight; see playback)
  let lowHpVoiced = false;
  let prevType = '';
  let cultCried = false;
  for (const e of thinEvents(after.lastEvents.filter((ev) => ev.round >= fromRound))) {
    if (e.round !== lastRound) {
      lastRound = e.round;
      const round = e.round;
      later(() => onRound(round), Math.max(0, t));
    }
    beatSlot = e.slot ?? null;
    if (e.slot !== undefined && e.foeHp !== undefined) {
      const sl = e.slot;
      const fh = e.foeHp;
      show(t + 60, (s) => s.foeHp(sl, fh));
    }
    // HP, Ward and Resolve follow the fight beat by beat
    const { hp: liveHp, ward: liveWard, resolve: liveResolve } = e;
    later(() => onVitals(liveHp, liveWard, liveResolve), Math.max(0, t + 90));
    if (e.type === 'drag') {
      const from = e.from;
      const to = e.slot ?? 0;
      show(t, (s) => s.drag(from, to));
      sfx('chains-break', 0.35, t);
      t += 520;
      continue;
    }
    if (e.type === 'resist') {
      show(t, (s) => s.resist());
      t += BEAT_MS;
      continue;
    }
    if (e.type === 'mend') {
      show(t, (s) => s.prayer(e.heal, 0, 0));
      sfx('perk-gods', 0.25, t);
      t += BEAT_MS;
      continue;
    }
    if (e.type === 'block') continue; // shown with the strike it turned aside
    if (e.type === 'secondWind') {
      show(t, (s) => s.secondWind(e.heal));
      sfx('perk-wall', 0.5, t);
      t += 400;
      continue;
    }
    if (e.type === 'ember') {
      show(t, (s) => s.ember(e.enemyId, e.damage, e.embers));
      if (Math.random() < 0.5) sfx('ember-burn', 0.25, t);
      t += 90;
      continue;
    }
    if (e.type === 'riposte') {
      show(t, (s) => s.riposte(e.damage));
      sfx(pick('clash-2', 'clash-4', 'hit-sword-4'), 0.45, t + 80);
      t += 260;
      continue;
    }
    if (e.type === 'omen') {
      show(t, (s) => s.omen(e.damage, e.warded));
      sfx('omen-thunder', 0.55, t);
      t += 500;
      continue;
    }
    if (e.type === 'merc') {
      prevType = 'merc';
      show(t + 40, (s) => s.merc(e.damage));
      sfx(companions.merc === 'archer' ? 'arrow-shot' : pick('hit-sword-2', 'clash-1', 'clash-3'), 0.3, t + 40);
      continue;
    }
    if (e.type === 'defense') {
      // Myrrhane fights beside Aren
      show(t, (s) => s.defense(e.kind, e.damage, e.heal));
      if (e.kind === 'tower' || e.kind === 'archer') {
        sfx('arrow-shot', 0.35, t);
        sfx('arrow-hit', 0.35, t + 160);
      } else if (e.kind === 'stakes') sfx(pick('hit-sword-1', 'hit-sword-3'), 0.3, t + 60);
      else sfx('perk-gods', 0.35, t);
      if (e.damage > 0 || e.heal > 0) t += 120;
      continue;
    }
    if (e.type === 'prayer') {
      // The old gods answer: a bell, light on Aren, and the smite if any.
      show(t, (s) => s.prayer(e.heal, e.warded, e.smite));
      sfx('perk-gods', 0.35, t);
      t += BEAT_MS;
      continue;
    }
    if (e.type === 'move') {
      const { from, to } = e;
      show(t, (s) => s.swap(from, to));
      sfx('chains-break', 0.2, t);
      t += 520;
      continue;
    }
    const enemy = getEnemy(e.enemyId);
    const cult = enemy.tags.includes('cult');
    const boss = enemy.tags.includes('boss');
    switch (e.type) {
      case 'heroStrike':
        show(t, (s) => s.heroStrike(e.crit, e.damage, e.marks));
        if (Math.random() < 0.3) sfx(any(SOUNDS.effort)!, 0.4, t);
        if (e.crit) {
          sfx('hit-crit', 0.65, t + 60);
          if (Math.random() < 0.25) say(any(linesWithPrefix('react.strike.')), t + 150);
        } else {
          sfx(any(Math.random() < 0.25 ? SOUNDS.clash : SOUNDS.strike)!, 0.5, t + 60);
        }
        if (Math.random() < 0.35) {
          sfx(any(boss ? SOUNDS.bossHurt : cult ? SOUNDS.cultHurt : SOUNDS.silenceHurt)!, 0.4, t + 200);
          if (!cult && !boss && Math.random() < 0.1) say(any(linesWithPrefix('enemy.silence.')), t + 250);
        }
        if (cult && !cultCried) {
          cultCried = true;
          if (Math.random() < (zone.siege ? 0.15 : 0.5)) say(any(linesWithPrefix('enemy.cult.cry.')), t);
        }
        break;
      case 'judgment':
        // a prayer's answer (the Plea, Answered in Kind) is the old sky's bolt, not Vael's beam
        if (e.by === 'plea' || e.by === 'kind') {
          show(t, (s) => s.prayer(0, 0, e.damage));
          sfx('perk-gods', 0.35, t);
          t += 250;
          break;
        }
        // Vael's light: a beam from above, the golden chord.
        show(t, (s) => s.judgment(e.damage));
        sfx('judgment-execute', 0.55, t);
        if (Math.random() < 0.3) say('react.judge.02', t + 300);
        t += 250;
        break;
      case 'unchain':
        // Haros's chains: the burden breaks loose onto the enemy.
        show(t, (s) => s.unchain(e.damage));
        sfx('perk-haros', 0.5, t);
        sfx('hit-crit', 0.6, t + 120);
        t += 300;
        break;
      case 'collide': {
        // a foe hurts a foe: the brute lunges into the one ahead (a slam), or two foes knock together (a bump); Aren does not swing
        const { slot: victim, damage: hurt, from } = e;
        if (victim !== undefined) show(t, (s) => s.foeHit(victim, hurt, from));
        sfx(e.by === 'bump' ? 'chains-break' : pick('clash-1', 'clash-3'), 0.5, t + (from !== undefined ? 240 : 0));
        if (e.by === 'turned') sfx('perk-gods', 0.3, t);
        t += from !== undefined ? 520 : 260;
        break;
      }
      case 'zealotHeal':
        show(t, (s) => s.zealotHeal(e.amount));
        break;
      case 'ability':
        show(t, (s) => s.ability(e.ability, e.damage));
        sfx(ABILITY_SOUND[e.ability], 0.6, t);
        sfx(any(SOUNDS.effort)!, 0.5, t);
        // an ability may have its own barks (ability.<id>.NN); otherwise a generic one
        if (Math.random() < 0.4) say(any(linesWithPrefix(`ability.${e.ability}.`)) ?? any(linesWithPrefix('react.strike.')), t + 200);
        t += 300;
        break;
      case 'enemyStrike':
        if (e.parried) {
          show(t - 140, (s) => s.parried());
          sfx('clash-3', 0.7, t - 140);
        } else if (e.guard === 'good') {
          show(t - 140, (s) => s.parryFeedback('Guarded'));
          sfx('clash-1', 0.5, t - 140);
        } else if (e.guard === 'misread') {
          show(t - 140, (s) => s.parryFeedback('Off balance!'));
        }
        show(t - 100, (s) => s.enemyStrike(e.damage, e.absorbed, e.burden, e.blocked));
        if (e.blocked) sfx(pick('clash-1', 'clash-3'), 0.5, t);
        sfx(any(SOUNDS.enemyHitsHero)!, 0.5, t);
        if (e.damage > 0 && Math.random() < 0.45) sfx(any(SOUNDS.heroHurt)!, 0.55, t + 90);
        if (!lowHpVoiced && e.heroHpRatio < 0.25) {
          lowHpVoiced = true;
          sfx(any(SOUNDS.heroLowHp)!, 0.5, t + 350);
          if (companions.dog) sfx('dog-whine', 0.45, t + 900);
          say('react.lowhp.01', t + 400, true);
          say(mercLine(companions.merc, 'hurt'), t + 1600);
        } else if (Math.random() < 0.12) {
          say(any(linesWithPrefix('react.hit.')), t + 150);
        }
        break;
      case 'enemyDeath':
        show(t + 120, (s) => s.enemyDeath());
        sfx(boss ? 'boss-death' : any(cult ? SOUNDS.cultDeath : SOUNDS.silenceDeath)!, 0.6, t + 120);
        // Story enemies always speak their last words, matching the log.
        // story zones always speak last words; endless waves only once per run
        if (enemy.deathVoice && (!zone.siege || !spokenThisRun.has(enemy.deathVoice))) {
          spokenThisRun.add(enemy.deathVoice);
          say(enemy.deathVoice, t + 200, true);
        }
        else if (prevType === 'merc' && Math.random() < 0.35) say(mercLine(companions.merc, 'kill'), t + 300);
        t += boss ? 1500 : 250;
        break;
      case 'heroDeath':
        show(t, (s) => s.heroDeath());
        sfx(any(SOUNDS.enemyHitsHero)!, 0.6, t);
        sfx('hero-death', 0.7, t + 200);
        t += 1400;
        break;
    }
    prevType = e.type;
    t += BEAT_MS;
  }
  const finale = () => {
    if (after.status === 'lost') {
      sfx('defeat-sting', 0.6);
      say(any(linesWithPrefix('react.lose.')), 900, true);
      if (Math.random() < 0.7) say(mercLine(companions.merc, 'fall'), 2600);
    } else if (after.status === 'won') {
      sfx('victory-sting', 0.6);
      say('react.win.03', 1200, true);
    } else if (after.status === 'choosing') {
      sfx('perk-offer', 0.6);
      const sources = after.offer.map((id) => getPerk(id).source);
      let offerLine: string | undefined;
      if (sources.includes('haros') && Math.random() < 0.5) offerLine = any(linesWithPrefix('perk.haros.'));
      else if (sources.includes('vael')) offerLine = any(linesWithPrefix(vaelCold ? 'perk.vael.cold.' : 'perk.vael.warm.'));
      else offerLine = any(linesWithPrefix('perk.gods.'));
      if (Math.random() < 0.75) say(offerLine, 400, true);
    }
  };
  return { duration: t, finale };
}

// ---------- app ----------

interface Subtitle {
  id: string;
  speaker: string;
  text: string;
}

interface Reveal {
  /** Number of log lines shown so far. */
  shown: number;
  /** HP shown until the stage finishes playing. */
  hp: number;
}

export function App() {
  const [initial] = useState(() => loadGame(Date.now()));
  const [state, setState] = useState<GameState>(initial.state);
  const [expedition, setExpedition] = useState<Expedition | null>(null);
  const expeditionRef = useRef<Expedition | null>(null);
  expeditionRef.current = expedition;
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [auto, setAuto] = useState(false);
  const [debug, setDebug] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastKey = useRef(0);
  const dismissToast = useCallback((key: number) => setToasts((t) => t.filter((x) => x.key !== key)), []);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [traderOpen_, setTraderOpen] = useState(false);
  const [mercsOpen, setMercsOpen] = useState(false);
  // a companion who can be hired and has not been looked at yet: a balloon at the fire
  const [mercsSeen, setMercsSeen] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ttwj:mercs-seen') ?? '[]');
    } catch {
      return [];
    }
  });
  const newCompanion = MERCS.some((m) => isMercAvailable(state, m) && !state.mercs.owned.includes(m.id) && !mercsSeen.includes(m.id));
  const openCompanions = () => {
    setMercsOpen(true);
    const seenNow = MERCS.filter((m) => isMercAvailable(state, m)).map((m) => m.id);
    setMercsSeen(seenNow);
    try {
      localStorage.setItem('ttwj:mercs-seen', JSON.stringify(seenNow));
    } catch {
      // ignore
    }
  };
  const [lastReward, setLastReward] = useState<string | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const [subtitle, setSubtitle] = useState<Subtitle | null>(null);
  const [expeditionKey, setExpeditionKey] = useState(0);
  const stageRef = useRef<CombatStageApi>(null);
  const [sceneQueue, setSceneQueue] = useState<string[]>(() =>
    initial.state.seenScenes.includes('prologue') ? [] : ['cold-open', 'prologue'],
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  companions.dog = state.seenScenes.includes('ash-join');
  companions.merc = activeMerc(state)?.id ?? null;
  const sceneRef = useRef(sceneQueue);
  sceneRef.current = sceneQueue;

  const activeScene = sceneQueue.length ? getScene(sceneQueue[0]) : undefined;

  /** Records achievements not yet earned and announces each one. */
  const announced = useRef(new Set<string>());
  const grant = (ids: string[]) => {
    // the sandbox has everything open: achievements there would mean nothing
    if (isSandbox()) return;
    const fresh = [...new Set(ids)].filter((id) => !stateRef.current.achievements.includes(id) && !announced.current.has(id));
    if (!fresh.length) return;
    fresh.forEach((id) => announced.current.add(id));
    setState((s) => ({ ...s, achievements: [...s.achievements, ...fresh.filter((id) => !s.achievements.includes(id))] }));
    sfx('achievement', 0.55);
    setToasts((t) => [...t, ...fresh.map((id) => ({ id, key: ++toastKey.current }))]);
  };
  // whatever the save itself proves is granted as soon as it is true
  useEffect(() => {
    grant(earnedFromState(state));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const seen = (id: string) => stateRef.current.seenScenes.includes(id) || sceneRef.current.includes(id);
  const queueScene = (id: string) => {
    const req = getScene(id)?.requires;
    if (req && !storyWhen(stateRef.current, req)) return;
    if (!seen(id)) setSceneQueue((q) => [...q, id]);
  };
  const [ending, setEnding] = useState<string | null>(null);
  const finishScene = () => {
    const id = sceneQueue[0];
    if (ENDING_SCENES.includes(id)) setEnding(id);
    // whoever had not met Ilias meets him in the ashes; from then on he is at the fire
    if (id === 'a3-ashes')
      setState((st) => (st.seenScenes.includes('ilias-meet') ? st : { ...st, seenScenes: [...st.seenScenes, 'ilias-meet'] }));
    setState((s) => (s.seenScenes.includes(id) ? s : { ...s, seenScenes: [...s.seenScenes, id] }));
    setSceneQueue((q) => q.slice(1));
  };
  const vaelCold = () => stateRef.current.seenScenes.includes('a2-haros');

  // Lines play one at a time. Important lines wait their turn; minor ones are
  // dropped if someone is already speaking. Leaving a screen cancels the queue.
  const voiceQueue = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(0);
  const generation = useRef(0);
  const cancelVoices = () => {
    generation.current++;
    queued.current = 0;
    voiceQueue.current = Promise.resolve();
    cancelPending();
    setSubtitle(null);
  };

  const playLine = async (lineId: string) => {
    const line = getLine(lineId)!;
    setSubtitle({ id: line.id, speaker: line.speaker, text: line.text });
    const shownAt = Date.now();
    await speak(line.id);
    const rest = Math.max(0, SUBTITLE_MIN_MS - (Date.now() - shownAt));
    setTimeout(() => setSubtitle((s) => (s?.id === line.id ? null : s)), rest + 400);
    await new Promise((r) => setTimeout(r, 250));
  };

  /** Speaks a line with a subtitle. */
  const say: Say = (lineId, delayMs = 0, important = false) => {
    const line = lineId ? getLine(lineId) : undefined;
    if (!line || line.silent) return;
    // the Silence quiets them, one by one (its own words, and Nan's lessons, still come)
    if (silencedSpeaker(stateRef.current, line.speaker, line.id)) return;
    const gen = generation.current;
    const run = () => {
      if (gen !== generation.current || sceneRef.current.length) return;
      if (!important) {
        if (isSpeaking() || queued.current > 0) return;
        void playLine(line.id);
        return;
      }
      if (queued.current >= 2) return; // never let a backlog build up
      queued.current++;
      voiceQueue.current = voiceQueue.current
        .then(() => whenVoiceIdle())
        .then(() => (gen === generation.current ? playLine(line.id) : undefined))
        .finally(() => {
          if (gen === generation.current) queued.current = Math.max(0, queued.current - 1);
        });
    };
    if (delayMs > 0) later(run, delayMs);
    else run();
  };

  /** Resolves when queued lines have been spoken and nobody is talking. */
  const whenQuiet = async () => {
    await voiceQueue.current;
    await whenVoiceIdle();
  };

  // Music and ambience follow the scene, the expedition or the hub.
  const zoneId = expedition?.zoneId;
  const choosing = expedition?.status === 'choosing' && !reveal;
  useEffect(() => {
    if (activeScene) {
      if (activeScene.music) setLoop('music', activeScene.music, 0.3);
      setLoop('base', activeScene.ambience ?? null, 0.3);
      setLoop('overlay', null);
    } else if (zoneId) {
      setLoop('music', ZONE_MUSIC[zoneId] ?? null, 0.22);
      setLoop('base', ZONE_AMBIENCE[zoneId] ?? null, 0.25);
      setLoop('overlay', choosing ? 'amb-campfire' : null, 0.35);
    } else {
      setLoop('music', 'music/town', 0.3);
      setLoop('base', 'amb-myrrhane', 0.2);
      setLoop('overlay', null);
    }
  }, [activeScene, zoneId, choosing]);


  useEffect(() => saveGame(state), [state]);
  // the sandbox: Essence never runs out
  const sandbox = isSandbox();
  // developer tools (Debug, Sandbox) show only in development, with ?dev, or inside the sandbox
  const devMode = import.meta.env.DEV || new URLSearchParams(location.search).has('dev') || sandbox;

  const [scenesOpen, setScenesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // development only: the playthrough bot wins the current road at once
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __win?: () => void }).__win = () =>
      setExpedition((e) => e && { ...e, status: 'won', stageIndex: getZone(e.zoneId).stages.length, duel: null, offer: [], temperOffer: [] });
  }, []);
  const [titleOpen, setTitleOpen] = useState(() => !new URLSearchParams(location.search).has('notitle'));
  useEffect(() => {
    if (sandbox && state.essence < SANDBOX_ESSENCE / 10) setState((s) => ({ ...s, essence: SANDBOX_ESSENCE }));
  }, [sandbox, state.essence]);
  const switchMode = (on: boolean) => {
    setSandbox(on);
    location.reload();
  };


  /** Aren's HP, Ward and Resolve while a round is playing. */
  const [vitals, setVitals] = useState<{ hp: number; ward: number; resolve?: number } | null>(null);
  /** Every event of the stage so far, and Aren's HP as it began (for the stage's feats). */
  const stageLog = useRef<{ events: CombatEvent[]; startHp: number }>({ events: [], startHp: 0 });

  /** Plays a resolved stage (from a given round) and reveals its log in step with it. */
  const playback = (before: Expedition, next: Expedition, fromRound: number, shownFrom: number, introDone = false, onDone?: () => void) => {
    // a boss arrives and has its say first; the fight begins only once the words are done
    const { wave, isBoss } = stageWave(before, next);
    if (isBoss && fromRound === 0 && !introDone) {
      const gen = generation.current;
      stageRef.current?.spawn(wave);
      sfx('boss-appear', 0.6);
      say(BOSS_LINE[wave[0]], 500, true);
      say('react.boss.03', 0, true);
      later(() => {
        void whenQuiet().then(() => {
          if (gen === generation.current) playback(before, next, fromRound, shownFrom, true, onDone);
        });
      }, 900);
      return;
    }
    const maxHp = buildHero(stateRef.current, before.perkIds, getZone(before.zoneId)).stats.maxHp;
    const { duration, finale } = playStage(before, next, say, vaelCold(), stageRef.current, () => {}, fromRound, (hp, ward, resolve) => {
      setVitals((v) => ({ hp, ward, resolve: resolve ?? v?.resolve }));
      // the edges of the strip pulse red when Aren is close to falling
      stageRef.current?.danger(hp / maxHp);
    }, introDone);
    const added = next.log.length - shownFrom;
    for (let i = 1; i < added; i++) {
      later(() => setReveal((r) => r && { ...r, shown: Math.max(r.shown, shownFrom + i) }), (duration * i) / added);
    }
    const gen = generation.current;
    later(() => {
      void Promise.all([whenQuiet(), stageRef.current?.settled() ?? Promise.resolve()]).then(() => {
        if (gen !== generation.current) return;
        if (onDone) {
          onDone();
          return;
        }
        setReveal(null);
        setVitals(null);
        finale();
      });
    }, duration);
  };

  const fight = (e: Expedition): Expedition => {
    const zone = getZone(e.zoneId);
    const stageHasCult = (zone.stages[e.stageIndex] ?? []).some((id) => getEnemy(id).tags.includes('cult'));
    if (stageHasCult && !seen('a1-cult')) {
      queueScene('a1-cult');
      return e;
    }
    cancelVoices();
    // the Long Night plays itself; everywhere else the enemies arrive and wait for Aren's move
    const next = zone.endless ? fightNextStage(stateRef.current, e) : beginStage(stateRef.current, e);
    const ward = buildHero(stateRef.current, e.perkIds, zone).stats.ward;
    stageLog.current = { events: [...next.lastEvents], startHp: e.heroHp };
    tallyDamage(next.lastEvents);
    setReveal({ shown: e.log.length, hp: e.heroHp });
    setVitals({ hp: e.heroHp, ward, resolve: next.duel?.resolve });
    playback(e, next, 0, e.log.length);
    if (zone.endless) {
      const feats = earnedFromStage(next.lastEvents, e.heroHp, next.heroHp, next.status !== 'lost');
      if (feats.length) later(() => grant(feats), 2500 + next.lastEvents.length * BEAT_MS);
    }
    return next;
  };

  /**
   * The player's move in a turn-based fight: Aren's half plays; then, if a blow is
   * coming, the enemy winds up and a parry window opens; then the enemies' half plays.
   */
  const act = (action: DuelAction) => {
    const e = expedition;
    if (!e || e.status !== 'fighting' || reveal) return;
    runTally.current.turns++;
    const gen = generation.current;
    const mine = actAt.current;
    const half = actInStage(stateRef.current, e, action);
    setExpedition(half);
    stageLog.current.events.push(...half.lastEvents);
    tallyDamage(half.lastEvents);
    setReveal({ shown: e.log.length, hp: e.heroHp });
    const enemies = (from: Expedition) => {
      if (gen !== generation.current || mine !== actAt.current) return;
      // every blow that will reach Aren, one parry window each, in order (line fights can bring more than one)
      const blows = from.duel ? pendingAttacks(from.duel) : [];
      const finish = (parry: ParryResult | ParryResult[]) => {
        if (gen !== generation.current) return;
        const next = enemyTurn(stateRef.current, from, parry);
        setExpedition(next);
        stageLog.current.events.push(...next.lastEvents);
        tallyDamage(next.lastEvents);
        playback(from, next, 0, e.log.length, true);
        if (next.status !== 'fighting') {
          const feats = earnedFromStage(stageLog.current.events, stageLog.current.startHp, next.heroHp, next.status !== 'lost');
          if (feats.length) later(() => grant(feats), 1500 + next.lastEvents.length * BEAT_MS);
        }
      };
      if (!blows.length) return finish('none');
      const results: ParryResult[] = [];
      const meet = (n: number): void => {
        if (gen !== generation.current) return;
        if (n >= blows.length) return finish(results);
        const attack = blows[n];
        void parryWindow(attack, from.duel?.parryWindow ?? 1).then((r) => {
          if (r === 'perfect') countParry();
          const tally = runTally.current;
          if (r === 'perfect') tally.perfect++;
          else if (r === 'good') tally.guard++;
          else if (r === 'misread') tally.misread++;
          else if (!attack.unblockable) tally.missed++; // letting a violet blow land is the right play
          const t = attack.foe.tags;
          if (!attack.unblockable)
            countMech(attack.grab ? 'mash' : attack.heavy && t.includes('boss') ? 'combo' : t.includes('brute') ? 'hold' : t.includes('swarm') || t.includes('hound') ? 'double' : 'tap');
          results.push(r);
          meet(n + 1);
        });
      };
      meet(0);
    };
    if (half.status !== 'fighting') {
      // the fight ended on Aren's move
      playback(e, half, 0, e.log.length, true);
      const feats = earnedFromStage(stageLog.current.events, stageLog.current.startHp, half.heroHp, half.status !== 'lost');
      if (feats.length) later(() => grant(feats), 1500 + half.lastEvents.length * BEAT_MS);
      return;
    }
    // a line round has two moves: after the first, Aren moves again before the enemies answer
    if (half.duel?.phase === 'player') {
      playback(e, half, 0, e.log.length, true);
      return;
    }
    playback(e, half, 0, e.log.length, true, () => enemies(half));
  };
  const actAt = useRef(0);
  const [offering, setOffering] = useState<PathSource | null>(null);
  const [oaths, setOaths] = useState<OathId[]>([]);
  /** This expedition's turns and parries, for the run log. */
  const runTally = useRef({ turns: 0, perfect: 0, guard: 0, missed: 0, misread: 0, dmg: 0, best: 0 });
  /** Aren's side's damage in these events, into the run's tally (for the summary at the end). */
  const tallyDamage = (events: CombatEvent[]) => {
    const t = runTally.current;
    for (const ev of events) {
      const d = ev.type === 'prayer' ? ev.smite : 'damage' in ev && ev.type !== 'enemyStrike' && ev.type !== 'defense' ? ev.damage : 0;
      if (d > 0) {
        t.dmg += d;
        t.best = Math.max(t.best, d);
      }
    }
  };

  /**
   * The enemy's blow, met with one button. How depends on the enemy:
   *   tap     most: press as the ring closes (wide window = guard, the moment = perfect);
   *           the cult often stops the ring half-way to catch the hasty
   *   hold    brutes: hold the key through the wind-up, release as the ring closes
   *   double  hounds and swarms: two quick bites, two rings, two presses
   *   combo   a boss's heavy blow: three rings in a row
   *   mash    the hollow's grab: press again and again to break free before it closes
   * A violet blow cannot be met at all: any press throws Aren off balance.
   * Too early spends the attempt; a key already held counts as too early.
   */
  const parryWindow = (
    attack: { slot: number; heavy: boolean; unblockable: boolean; grab: boolean; foe: { tags: string[] } },
    scale = 1,
  ) =>
    new Promise<ParryResult>((resolve) => {
      const { slot, heavy, unblockable, grab, foe } = attack;
      const tags = foe.tags;
      const mech: ParryMech = unblockable
        ? 'tap'
        : grab
          ? 'mash'
          : heavy && tags.includes('boss')
            ? 'combo'
            : tags.includes('brute')
              ? 'hold'
              : tags.includes('swarm') || tags.includes('hound')
                ? 'double'
                : 'tap';
      const t0 = performance.now();
      let settled = false;
      let spent = parryKeyHeld.current;
      const stage = () => stageRef.current;
      const say = (text: string) => stage()?.parryFeedback(text);
      // the rings of this blow: when each lands, its windows, and how it was met
      type Ring = { impact: number; open: number; close: number; pOpen: number; pClose: number; got: 'none' | 'good' | 'perfect' };
      const ring = (impact: number, win: number, perfect: number): Ring => ({
        impact,
        open: Math.max(100, impact - win * 0.7),
        close: impact + win * 0.3,
        pOpen: impact - perfect * 0.7,
        pClose: impact + perfect * 0.3,
        got: 'none',
      });
      const rings: Ring[] = [];
      let end = 0;
      const winOf = (h: boolean) => parryWindowMs(h) * scale;
      const perfOf = (h: boolean) => (h ? 120 : 160) * scale;
      // mash: presses needed before the grab closes
      const MASH_MS = 1500;
      const MASH_NEED = 8;
      let mashed = 0;
      const windupAt = (at: number, ms: number, opts: { pauseAt?: number; pause?: number; unblockable?: boolean } = {}, h = heavy) =>
        later(() => {
          // the wind-up is only a picture: if it fails, the blow must still come
          try {
            stage()?.windup(slot, h, ms, opts.unblockable ? undefined : Math.max(0, ms + (opts.pause ?? 0) - winOf(h) * 0.7), opts);
          } catch {
            // ignore
          }
        }, at);
      if (mech === 'mash') {
        end = MASH_MS;
        try {
          stage()?.grab(slot, MASH_MS);
        } catch {
          // ignore
        }
        sfx('dog-growl', 0.4);
      } else if (mech === 'double') {
        const a = 420;
        const b = a + 300;
        rings.push(ring(a, winOf(false) * 0.7, perfOf(false)), ring(b, winOf(false) * 0.7, perfOf(false)));
        windupAt(0, a);
        windupAt(a + 40, b - a - 40);
        end = b + winOf(false) * 0.3;
      } else if (mech === 'combo') {
        const first = 700;
        const gap = 420;
        for (let i = 0; i < 3; i++) rings.push(ring(first + i * gap, winOf(true), perfOf(true)));
        windupAt(0, first, {}, true);
        windupAt(first + 40, gap - 40, {}, true);
        windupAt(first + gap + 40, gap - 40, {}, true);
        end = first + 2 * gap + winOf(true) * 0.3;
      } else {
        const quick = tags.includes('swarm') || tags.includes('hound');
        const windup = (heavy || tags.includes('brute') ? 700 : quick ? 450 : 550) + (unblockable ? 300 : 0);
        // the cult lies: often the ring stops half-way, waits, then closes
        const feint = mech === 'tap' && !unblockable && tags.includes('cult') && Math.random() < 0.6;
        const pauseAt = feint ? windup * 0.5 : 0;
        const pause = feint ? 280 + Math.random() * 160 : 0;
        rings.push(ring(windup + pause, winOf(heavy), perfOf(heavy)));
        windupAt(0, windup, { pauseAt, pause, unblockable });
        end = rings[0].close;
      }
      if (unblockable) sfx('well-echo', 0.5);
      else for (const r of rings) later(() => sfx('star-pulse', 0.4), r.open);
      setParryCue({ heavy, unblockable, mech, mash: mech === 'mash' ? 0 : undefined });
      // dev only: lets the browser tests meet each kind of blow on time
      if (import.meta.env.DEV) (window as unknown as { __parry?: (m: string, impacts: number[]) => void }).__parry?.(mech, rings.map((r) => r.impact));

      const done = (r: ParryResult) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('keydown', onDown, true);
        window.removeEventListener('keyup', onUp, true);
        window.removeEventListener('pointerdown', onTapDown, true);
        window.removeEventListener('pointerup', onTapUp, true);
        setParryCue(null);
        if (import.meta.env.DEV) console.debug('PARRY', mech, r);
        resolve(r);
      };
      const tally = (): ParryResult => {
        if (!rings.length) return 'none';
        const perfect = rings.every((r) => r.got === 'perfect');
        const hits = rings.filter((r) => r.got !== 'none').length;
        if (perfect) return 'perfect';
        return hits >= Math.ceil(rings.length / 2) ? 'good' : 'none';
      };
      /** A moment of contact (a press, or for "hold" a release) at dt. */
      const contact = (dt: number) => {
        const r = rings.find((x) => x.got === 'none' && dt <= x.close);
        if (!r) return;
        if (dt >= r.pOpen && dt <= r.pClose) r.got = 'perfect';
        else if (dt >= r.open) r.got = 'good';
        else {
          // too early for this ring: it is lost
          spent = mech === 'tap' || mech === 'hold';
          say('Too early');
          r.got = 'none';
          r.close = -1;
        }
        if (mech === 'tap' || mech === 'hold' || rings.every((x) => x.got !== 'none' || x.close < 0)) done(tally());
      };
      let holding = false;
      const press = () => {
        if (settled) return;
        const dt = performance.now() - t0;
        if (unblockable) {
          if (dt <= end) done('misread');
          return;
        }
        if (mech === 'mash') {
          mashed++;
          setParryCue((c) => (c ? { ...c, mash: Math.min(1, mashed / MASH_NEED) } : c));
          stage()?.grabStruggle?.();
          if (mashed >= MASH_NEED) done('perfect');
          return;
        }
        if (spent) return;
        if (mech === 'hold') {
          holding = true;
          return;
        }
        contact(dt);
      };
      const release = () => {
        if (settled || mech !== 'hold' || !holding || spent) return;
        holding = false;
        contact(performance.now() - t0);
      };
      const isKey = (ev: KeyboardEvent) => ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyJ' || ev.code === 'KeyF';
      const onDown = (ev: KeyboardEvent) => {
        if (ev.repeat || !isKey(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
        press();
      };
      const onUp = (ev: KeyboardEvent) => {
        if (!isKey(ev)) return;
        ev.preventDefault();
        release();
      };
      const onScreen = (ev: PointerEvent) => ev.target instanceof Element && !!ev.target.closest('.fight-screen');
      const onTapDown = (ev: PointerEvent) => onScreen(ev) && press();
      const onTapUp = (ev: PointerEvent) => onScreen(ev) && release();
      window.addEventListener('keydown', onDown, true);
      window.addEventListener('keyup', onUp, true);
      window.addEventListener('pointerdown', onTapDown, true);
      window.addEventListener('pointerup', onTapUp, true);
      setTimeout(() => {
        if (settled) return;
        if (mech === 'mash') return done(mashed >= MASH_NEED / 2 ? 'good' : 'none');
        // held a brute's blow too long
        if (mech === 'hold' && holding) say('Too late');
        done(tally());
      }, end + 20);
    });
  const [parryCue, setParryCue] = useState<ParryCue | null>(null);
  // whether a parry key is held down right now (holding it must not parry)
  const parryKeyHeld = useRef(false);
  useEffect(() => {
    const isParryKey = (ev: KeyboardEvent) => ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyJ' || ev.code === 'KeyF';
    const down = (ev: KeyboardEvent) => {
      if (!isParryKey(ev)) return;
      parryKeyHeld.current = true;
      // in a fight, Space and Enter only ever parry: never "click" a focused button
      if (expeditionRef.current?.status === 'fighting' && (ev.code === 'Space' || ev.code === 'Enter')) ev.preventDefault();
    };
    const up = (ev: KeyboardEvent) => {
      if (!isParryKey(ev)) return;
      parryKeyHeld.current = false;
      if (expeditionRef.current?.status === 'fighting' && (ev.code === 'Space' || ev.code === 'Enter')) ev.preventDefault();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Auto advances stages; perk choices and scenes always wait for the player.
  useEffect(() => {
    if (!auto || !expedition || !getZone(expedition.zoneId).endless || expedition.status !== 'ready' || reveal || activeScene) return;
    const id = setTimeout(() => setExpedition(fight(expedition)), AUTO_FIGHT_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, expedition, reveal, activeScene]);

  const dailyRun = useRef<string | null>(null);
  const setOut = (zoneId: string, seed?: number, daily: string | null = null) => {
    dailyRun.current = daily;
    cancelVoices();
    // an offering left at the shrine: paid now, if Aren can, and only for a path this road gives
    const paid = offering && getZone(zoneId).perkSources.includes(offering) && state.essence >= offeringCost(zoneId) ? offering : undefined;
    if (paid) setState((s) => ({ ...s, essence: s.essence - offeringCost(zoneId) }));
    setLastReward(null);
    sfx('ui-open', 0.5);
    setExpeditionKey((k) => k + 1);
    setExpedition(startExpedition(state, zoneId, seed ?? Math.floor(Math.random() * 2 ** 32), paid, oaths));
    // Brennos's tempered blade has gone with him
    if (state.forgeTemper) setState((s) => ({ ...s, forgeTemper: null }));
    runTally.current = { turns: 0, perfect: 0, guard: 0, missed: 0, misread: 0, dmg: 0, best: 0 };
    // the thief's gift has been handed over
    if (state.trader?.pending) setState((s) => ({ ...s, trader: s.trader && { ...s.trader, pending: null } }));
    spokenThisRun.clear();
    const merc = activeMerc(state)?.id ?? null;
    // fetch every line the fight might speak now, so barks land on their blow
    {
      const z = getZone(zoneId);
      const foes = [...new Set([...z.stages.flat(), ...(z.bosses ?? [])])];
      preloadVoices([
        ZONE_ENTRY_LINE[zoneId],
        ...foes.map((id) => BOSS_LINE[id]),
        ...foes.map((id) => getEnemy(id).deathVoice),
        'react.boss.03',
        'react.lowhp.01',
        'react.win.03',
        ...linesWithPrefix('react.'),
        ...linesWithPrefix(`ability.${state.ability}.`),
        ...linesWithPrefix('perk.'),
        ...linesWithPrefix('aren.accept.'),
        ...(merc && MERC_VOICE[merc] ? linesWithPrefix(`merc.${MERC_VOICE[merc]}.`) : []),
      ]);
    }
    if (getZone(zoneId).siege) {
      sfx('war-horn', 0.6, 300);
      say(mercLine(merc, 'walls'), 1600);
      return;
    }
    const intro = ZONE_INTRO_SCENE[zoneId];
    if (intro && !seen(intro)) queueScene(intro);
    else {
      say(ZONE_ENTRY_LINE[zoneId], 900);
      if (Math.random() < 0.4) say(mercLine(merc, 'out'), 2200);
    }
  };

  const choose = (id: string) => {
    if (!expedition) return;
    // Brennos's offer: a blade to temper, not a gift
    if (expedition.temperOffer?.length) {
      sfx('perk-wall', 0.6);
      sfx('clash-1', 0.4, 300);
      setExpedition(choosePerk(state, expedition, id));
      return;
    }
    const source = getPerk(id).source;
    sfx(`perk-${source}`, 0.6);
    if (Math.random() < 0.5) say(any(linesWithPrefix(`aren.accept.${source}.`)), 700, true);
    setExpedition(choosePerk(state, expedition, id));
  };

  const returnHome = (override?: Expedition) => {
    const exp = override ?? expedition;
    if (!exp) return;
    cancelVoices();
    setReveal(null);
    const outcome = finishExpedition(state, exp, Date.now());
    sfx('ui-close', 0.5);
    const zoneDone = getZone(exp.zoneId);
    // the road of the day: keep the day's best
    if (dailyRun.current) {
      const reached = exp.status === 'won' ? zoneDone.stages.length : exp.stageIndex;
      const all = readDaily();
      const was = all[dailyRun.current];
      if (!was || reached > was.best) {
        all[dailyRun.current] = { zone: exp.zoneId, best: reached, of: zoneDone.stages.length };
        try {
          localStorage.setItem(DAILY_KEY, JSON.stringify(all));
        } catch {
          // the best lasts this visit
        }
      }
      dailyRun.current = null;
    }
    logRun({
      at: new Date().toISOString(),
      zone: exp.zoneId,
      path: walkedPath(state, pathCounts(exp.perkIds)) ?? 'mixed',
      result: exp.status === 'won' && !zoneDone.endless ? 'won' : exp.status === 'lost' ? 'lost' : 'withdrew',
      reached: exp.status === 'won' && !zoneDone.endless ? zoneDone.stages.length : exp.stageIndex,
      of: zoneDone.endless ? 0 : zoneDone.stages.length,
      turns: runTally.current.turns,
      perfect: runTally.current.perfect,
      guard: runTally.current.guard,
      missed: runTally.current.missed,
      misread: runTally.current.misread,
      gifts: exp.perkIds.length,
      oaths: exp.oaths?.length ?? 0,
      silence: silenceOf(state),
      ngPlus: state.newGamePlus,
      hpLeft: Math.round(exp.heroHp),
    });
    grant(earnedFromExpedition(exp, buildHero(state, exp.perkIds, zoneDone).stats.maxHp, !!zoneDone.siege));

    const starBefore = starLevel(state);
    const starAfter = starLevel(outcome.state);
    if (starAfter > starBefore) sfx('star-brighten', 0.6, 400);
    else if (starAfter < starBefore) sfx('star-dim', 0.6, 400);
    const newlyCleared = outcome.state.clearedZones.length > state.clearedZones.length;
    if (newlyCleared) sfx('zone-unlock', 0.5, 300);

    setState(nextTraderVisit(outcome.state));
    cleanseSpoke.current = false;
    // the Silence deepens: whoever keeps the fire says so (the first time each step comes)
    const stepAfter = silenceOf(outcome.state);
    if (stepAfter > silenceOf(state)) {
      const who = outcome.state.seenScenes.includes('a2-catastrophe') ? 'theia' : 'nan';
      if (stepAfter >= SILENCE_MAX) say(anyLine(['sil.aren.5a', 'sil.aren.5b', 'sil.aren.5c']), 700, true);
      else say(anyLine([`sil.${who}.${stepAfter}a`, `sil.${who}.${stepAfter}b`]), 700, true);
    }
    const zoneOf = getZone(exp.zoneId);
    if (zoneOf.endless) {
      const waves = exp.stageIndex;
      const best = waves > state.longNight.best && state.longNight.best > 0 ? ' A new best.' : '';
      setLastReward(
        exp.status === 'won'
          ? `Aren withdrew behind the walls. ${waves} waves held.${best} +${outcome.essence} Essence`
          : `The night ended at wave ${waves + 1}. ${waves} held.${best} +${outcome.essence} Essence`,
      );
    } else {
      const deeper = silenceOf(outcome.state) > silenceOf(state);
      setLastReward(
        `${exp.status === 'won' ? 'Victory' : 'Defeat'}: +${outcome.essence} Essence${outcome.starlight ? `, +${outcome.starlight} Starlight` : ''}` +
          (deeper
            ? isHollow(outcome.state)
              ? '. The fire is still burning. Aren can no longer feel it.'
              : `. The Silence deepens: ${STEP_NAMES[silenceOf(outcome.state)]}.`
            : ''),
      );
    }
    setExpedition(null);

    // Story beats on return.
    const scenes: string[] = [];
    if (exp.zoneId === 'myrrhane-outskirts') {
      if (!seen('a1-home')) scenes.push('a1-home');
      if (newlyCleared) scenes.push('a1-end');
    }
    // the stray follows Aren home after the first real victory
    if ((newlyCleared || seen('a1-end')) && !seen('ash-join')) scenes.push('ash-join');
    if (exp.zoneId === 'ur-sakkar') {
      if (!seen('a2-change')) scenes.push('a2-change');
      if (newlyCleared) scenes.push('a2-catastrophe');
    }
    if (newlyCleared) scenes.push(...(ZONE_CLEAR_SCENES[exp.zoneId] ?? []));
    // the smith, then Ilias, turn up at the fire on later, quieter homecomings
    if (scenes.length === 0 && seen('a1-home') && !seen('smith-meet')) scenes.push('smith-meet');
    // after the catastrophe it is too late for introductions: Ilias is met in the ashes instead
    else if (scenes.length === 0 && seen('ash-join') && seen('smith-meet') && !seen('ilias-meet') && !seen('a2-catastrophe'))
      scenes.push('ilias-meet');
    // scenes whose story condition does not hold (a choice not made) are skipped
    const playable = scenes.filter((id) => {
      const req = getScene(id)?.requires;
      return !req || storyWhen(stateRef.current, req);
    });
    playable.forEach(queueScene);
    if (playable.some((id) => !seen(id))) return;

    // A Hollow comes home to people speaking to him, not with him
    if (isHollow(outcome.state)) {
      const who = outcome.state.seenScenes.includes('a2-catastrophe') ? 'theia' : 'nan';
      say(anyLine([`hol.${who}.01`, `hol.${who}.02`]), 2600, true);
      return;
    }

    // Otherwise the hub greets Aren.
    const afterWell = vaelCold();
    let t = 500;
    if (afterWell && starAfter !== starBefore) {
      say(starAfter > starBefore ? 'react.star.up.01' : 'react.star.down.01', t, true);
      t += 3200;
    }
    const tookVael = exp.perkIds.some((id) => getPerk(id).source === 'vael');
    if (seen('a2-catastrophe')) {
      // Nan is gone; the survivors greet him instead
      say(any([...linesWithPrefix('smith.bark.04'), ...(iliasStays(stateRef.current) ? [...linesWithPrefix('ilias.bark.05'), ...linesWithPrefix('ilias.bark.06')] : [])]), t, true);
      return;
    }
    let nine: string | undefined;
    if (exp.status === 'lost') nine = any(linesWithPrefix('hub.nine.lose.'));
    else if (starAfter > starBefore) nine = any(linesWithPrefix('hub.nine.star.'));
    else if (!tookVael && exp.perkIds.length > 0) nine = any(linesWithPrefix('hub.nine.clean.'));
    else if (afterWell && Math.random() < 0.5) nine = any(linesWithPrefix('hub.nine.a2.'));
    else nine = any(linesWithPrefix('hub.nine.0'));
    say(nine, t, true);
    const roll = Math.random();
    if (iliasStays(stateRef.current) && roll < 0.35) {
      say(any(linesWithPrefix(afterWell ? 'ilias.bark.0' : 'ilias.bark.0').filter((id) => (afterWell ? id >= 'ilias.bark.05' : id < 'ilias.bark.05'))), t + 5000);
    } else if (roll < 0.7) {
      say(any(linesWithPrefix(afterWell ? 'hub.vael.a2.' : 'hub.vael.a1.')), t + 5000);
      // Ash does not trust the light
      if (seen('ash-join')) {
        later(() => sfx('dog-growl', 0.5), t + 5200);
        if (!stateRef.current.heardTopics.includes('ash-growl')) {
          say('ash.vael.03', t + 9000, true);
          setState((st) => ({ ...st, heardTopics: [...st.heardTopics, 'ash-growl'] }));
        }
      }
    }
  };

  // ---------- conversations ----------
  const [talk, setTalk] = useState<Talk | null>(null);
  const [cleanseOpen, setCleanseOpen] = useState(false);
  // the healer speaks once per visit to the fire, however many steps are burned away
  const cleanseSpoke = useRef(false);
  const talkGen = useRef(0);

  const openTalk = (speaker: Topic['speaker']) => {
    if (talk?.phase === 'speaking') return;
    // while the Silence is on him, no one at the fire talks: the healer only cleanses
    if (fireSilent(stateRef.current)) {
      if (speaker === 'NINE') setCleanseOpen(true);
      return;
    }
    cancelVoices();
    setTalk({ speaker, phase: 'menu' });
  };
  const closeTalk = () => {
    talkGen.current++;
    cancelVoices();
    setTalk(null);
  };
  /** Speaks lines one after another; stops if the conversation was closed. */
  const speakLines = async (ids: string[]) => {
    const gen = ++talkGen.current;
    for (const id of ids) {
      if (gen !== talkGen.current) return false;
      await playLine(id);
    }
    return gen === talkGen.current;
  };
  const runTopic = async (topic: Topic) => {
    setTalk({ speaker: topic.speaker, phase: 'speaking', topic });
    setState((st) => (st.heardTopics.includes(topic.id) ? st : { ...st, heardTopics: [...st.heardTopics, topic.id] }));
    // Aren asks the question aloud, then the answer follows.
    const asked = topic.ask && getLine(topic.ask) ? [topic.ask] : [];
    const done = await speakLines([...asked, ...topic.lines]);
    if (!done) return;
    const answered = stateRef.current.choices[topic.id];
    setTalk({ speaker: topic.speaker, phase: topic.choice && !answered ? 'choice' : 'menu', topic });
  };
  const chooseAnswer = async (topic: Topic, choice: TopicChoice) => {
    setState((st) => ({
      ...st,
      choices: { ...st.choices, [topic.id]: choice.id },
    }));
    setTalk({ speaker: topic.speaker, phase: 'speaking', topic });
    const done = await speakLines(choice.lines);
    if (done) setTalk({ speaker: topic.speaker, phase: 'menu' });
  };

  const resetGame = (ask = true) => {
    if (ask && !confirm('Erase all progress?')) return;
    cancelVoices();
    clearSave();
    setState(newGame(Date.now()));
    setExpedition(null);
    setReveal(null);
    setSceneQueue(['cold-open', 'prologue']);
  };

  /** Nan's tutorial: the group that fits the moment, if it has not been shown. */
  const tutorialDone = (g: string) => state.tutorial.includes(g) || state.tutorial.includes('skipped');
  const tutorialGroup: TutorialGroup | null = activeScene || ending || !state.seenScenes.includes('prologue')
    ? null
    : !expedition
      ? !tutorialDone('hub')
        ? 'hub'
        : state.seenScenes.includes('smith-meet') && !tutorialDone('camp')
          ? 'camp'
          : silenceOf(state) > 0 && !tutorialDone('silence') && !!getLine('tut.sil.01')
            ? 'silence'
            : null
      : reveal !== null
        ? null
        : expedition.status === 'ready' && !tutorialDone('fight') && !getZone(expedition.zoneId).endless
          ? 'fight'
          : expedition.status === 'fighting' && expedition.duel?.line && !tutorialDone('line')
            ? 'line'
            : expedition.status === 'fighting' && !expedition.duel?.line && !tutorialDone('turn')
            ? 'turn'
            : expedition.status === 'choosing' && !tutorialDone('gift')
            ? 'gift'
            : null;

  // ---- the hub by keyboard: a letter per place, arrows for the roads, Esc closes ----
  const [keyHints, setKeyHints] = useState(() => {
    try {
      return localStorage.getItem('the-two-who-judged:keyhints') !== 'off';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    document.body.classList.toggle('no-key-hints', !keyHints);
    try {
      localStorage.setItem('the-two-who-judged:keyhints', keyHints ? 'on' : 'off');
    } catch {
      // no storage: the choice lasts this visit
    }
  }, [keyHints]);
  const [keysOpen, setKeysOpen] = useState(false);
  const [loadoutOpen, setLoadoutOpen] = useState(false);
  const [starKeys, setStarKeys] = useState(false);
  const panelOpen = armoryOpen || cleanseOpen || codexOpen || achievementsOpen || mercsOpen || scenesOpen || traderOpen_ || keysOpen || settingsOpen || loadoutOpen;
  const hubKeys = !titleOpen && !expedition && !activeScene && !ending && !talk && !panelOpen && !tutorialGroup && !starKeys;
  const roads = ZONES.filter((z) => isZoneVisible(state, z) && isZoneUnlocked(state, z));
  const [roadAt, setRoadAt] = useState<string | null>(null);
  // the road under the cursor: the chosen one, or the first not yet cleared
  const road = roads.find((z) => z.id === roadAt) ?? roads.find((z) => !state.clearedZones.includes(z.id)) ?? roads[roads.length - 1];
  const stepRoad = (d: number) => {
    const i = Math.max(0, roads.indexOf(road!));
    setRoadAt(roads[(i + d + roads.length) % roads.length]?.id ?? null);
  };
  // the road chosen by the arrows scrolls into view in the road list
  useEffect(() => {
    if (roadAt) document.querySelector('.zone.kb-road')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [roadAt]);
  const ruinedHub = state.seenScenes.includes('a2-catastrophe');
  const offerPaths: (PathSource | null)[] = [null, 'vael', 'gods', ...(state.seenScenes.includes('a2-haros') ? ['haros' as const] : []), ...(state.seenScenes.includes('smith-meet') ? ['wall' as const] : [])];
  useKeys(
    {
      ArrowUp: () => stepRoad(-1),
      ArrowDown: () => stepRoad(1),
      Enter: () => road && setOut(road.id),
      c: () => setStarKeys(true),
      a: () => setLoadoutOpen(true),
      b: () => state.seenScenes.includes('smith-meet') && setArmoryOpen(true),
      n: () => (ruinedHub ? setCleanseOpen(true) : openTalk('NINE')),
      i: () => iliasStays(state) && openTalk('ILIAS'),
      h: () => MERCS.some((m) => isMercAvailable(state, m)) && openCompanions(),
      s: () => setCleanseOpen(true),
      o: () => state.clearedZones.length > 0 && setOffering(offerPaths[(offerPaths.indexOf(offering) + 1) % offerPaths.length]),
      l: () => state.clearedZones.includes('myrrhane-outskirts') && setOut('long-night'),
      d: () => {
        const road = dailyRoad(state, today());
        if (road) setOut(road.zoneId, road.seed, today());
      },
      t: () => traderOpen(state) && setTraderOpen(true),
      k: () => setCodexOpen(true),
      '?': () => setKeysOpen(true),
    },
    hubKeys,
  );
  // Esc closes whatever panel is open (conversations close themselves)
  useKeys(
    {
      Escape: () => {
        setArmoryOpen(false);
        setCleanseOpen(false);
        setCodexOpen(false);
        setAchievementsOpen(false);
        setMercsOpen(false);
        setScenesOpen(false);
        setTraderOpen(false);
        setKeysOpen(false);
        setSettingsOpen(false);
        setLoadoutOpen(false);
      },
    },
    panelOpen && !talk && !titleOpen,
  );
  // the screen changes (out on a road, home again, a scene begins or ends): a short fade from black
  const [fadeKey, setFadeKey] = useState(0);
  const screenNow = `${expedition ? 'road' : 'hub'}|${activeScene?.id ?? ''}|${ending ?? ''}`;
  const screenWas = useRef(screenNow);
  useEffect(() => {
    if (screenWas.current !== screenNow) setFadeKey((k) => k + 1);
    screenWas.current = screenNow;
  }, [screenNow]);

  // a panel that opens takes the keyboard: focus lands on its first button
  // (Tab moves on, Enter or Space presses, Esc closes)
  useEffect(() => {
    if (!panelOpen) return;
    const id = setTimeout(() => {
      const panel = document.querySelector('.codex-backdrop .codex');
      const first = panel?.querySelector<HTMLElement>('button:not(:disabled):not(.codex-head button), input, textarea') ?? panel?.querySelector<HTMLElement>('button');
      first?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(id);
  }, [panelOpen]);
  // Esc in the hub, with nothing open: the settings
  useKeys({ Escape: () => setSettingsOpen(true) }, hubKeys);

  return (
    <div className={`app ${expedition ? 'fighting' : ''}`}>
      <header className="header">
        <div>
          <h1>The Two Who Judged</h1>
          {sandbox && <p className="subtitle"><span className="sandbox-tag">SANDBOX</span></p>}
        </div>
        <div className="resources">
          <span className="essence">
            {Math.floor(state.essence)} Essence <span className="starlight" title="Starlight lights the Constellation. Every stage cleared for the first time gives one.">✦ {state.starlight ?? 0} Starlight</span>
          </span>
        </div>
      </header>

      {/* During an expedition the star lives in the combat strip instead. */}

      {lastReward && <div className="banner">{lastReward}</div>}

      {expedition ? (
        <ExpeditionView
          key={expeditionKey}
          debug={debug}
          stageRef={stageRef}
          state={state}
          exp={expedition}
          reveal={reveal}
          auto={auto}
          onAuto={setAuto}
          onFight={() => setExpedition(fight(expedition))}
          onAct={act}
          parryCue={parryCue}
          vitals={vitals}
          onChoose={choose}
          tally={runTally.current}
          onReroll={() => {
            const r = rerollOffer(state, expedition);
            if (!r) return;
            sfx('ui-open', 0.4);
            setState(r.state);
            setExpedition(r.exp);
          }}
          onReturn={() => returnHome()}
          onWithdraw={() => {
            const out = withdrawExpedition(expedition);
            if (out) returnHome(out);
          }}
        />
      ) : (
        <>
        <div className="hub-wrap" data-tut="hub">
        <SilenceOrb state={state} onOpen={() => setCleanseOpen(true)} />
        <HubScene
          starLevel={starLevel(state)}
          speaker={subtitle?.speaker ?? null}
          frail={state.seenScenes.includes('a2-change')}
          ruined={state.seenScenes.includes('a2-catastrophe')}
          hasTheia={state.seenScenes.includes('a3-keepers') && state.path !== 'fallen'}
          onNanClick={() => openTalk('NINE')}
          hasDog={state.seenScenes.includes('ash-join')}
          hasIlias={iliasStays(state)}
          onIliasClick={() => openTalk('ILIAS')}
          nanHasNews={hasNewTopic(state, 'NINE')}
          hasSmith={state.seenScenes.includes('smith-meet')}
          companions={state.mercs.owned.map((id) => ({ id, active: state.mercs.active === id }))}
          silence={silenceOf(state)}
          onTheiaClick={() => setCleanseOpen(true)}
          companionNews={newCompanion}
          onCompanionClick={() => openCompanions()}
          smithHasNews={newArmorWaiting(state) || hasNewTopic(state, 'SMITH')}
          onSmithClick={() => {
            cancelVoices();
            setArmoryOpen(true);
            if (Math.random() < 0.5) say(any(linesWithPrefix('smith.bark.0')), 300);
          }}
          iliasHasNews={iliasStays(state) && hasNewTopic(state, 'ILIAS')}
          onDogClick={() => {
            sfx(pick('dog-yip', 'dog-pant', 'dog-sniff'), 0.5);
            if (iliasStays(state) && !isSpeaking() && Math.random() < 0.25) say('ilias.bark.02');
          }}
        />
        {talk && (
          <TalkPanel
            talk={talk}
            state={state}
            seenScenes={state.seenScenes}
            onTopic={runTopic}
            onChoice={chooseAnswer}
            onClose={closeTalk}
            extra={
              talk.speaker === 'ILIAS' && iliasStays(state) ? (
                <AbilityShop
                  state={state}
                  title="Lessons"
                  note="Ilias drills one of your abilities with you: +10% mastery for good, three lessons each."
                  status={(id) => {
                    const c = lessonCost(state, id);
                    return c === null ? { label: 'Learned' } : { label: `Lesson ${(state.lessons?.[id] ?? 0) + 1} · ${c}`, cost: c };
                  }}
                  onBuy={(id) => {
                    const next = takeLesson(state, id);
                    if (next) {
                      setState(next);
                      sfx('upgrade-buy', 0.6);
                    }
                  }}
                />
              ) : null
            }
          />
        )}
        </div>
        <div className="columns">
          <section className="panel" data-tut="zones">
            <div className="panel-head">
              <h2>Expeditions</h2>
              <span className="panel-links">
                {state.clearedZones.includes('myrrhane-outskirts') && (
                  <button
                    className="link long-night-link"
                    title="No story, no dawn: endless waves at the walls. Your companion fights beside you; a gift every third wave."
                    onClick={() => setOut('long-night')}
                  >
                    Long Night{state.longNight.best ? ` · best ${state.longNight.best}` : ''} <K k="L" />
                  </button>
                )}
                {(() => {
                  const day = today();
                  const road = dailyRoad(state, day);
                  if (!road) return null;
                  const best = readDaily()[day];
                  return (
                    <button
                      className="link"
                      onClick={() => setOut(road.zoneId, road.seed, day)}
                      title={`Today's road is ${getZone(road.zoneId).name}, with the same gifts and fires for everyone today. A new road every day.`}
                    >
                      Road of the day{best ? ` · best ${best.best}/${best.of}` : ''} <K k="D" />
                    </button>
                  );
                })()}
                {traderOpen(state) && (
                  <button className="link" onClick={() => setTraderOpen(true)}>
                    The Thief's Stall <K k="T" />
                  </button>
                )}
              </span>
            </div>
            <div className="zone-list">
            {ZONES.filter((zone) => isZoneVisible(state, zone)).map((zone) => {
              const unlocked = isZoneUnlocked(state, zone);
              const cleared = state.clearedZones.includes(zone.id);
              return (
                <div key={zone.id} className={`zone ${unlocked ? '' : 'locked'} ${road?.id === zone.id ? 'kb-road' : ''}`}>
                  <div className="zone-text">
                    <div className="zone-head">
                      <strong>{zone.name}</strong>
                      <span className="muted">
                        Act {zone.act} · {zone.stages.length} stages{cleared ? ' · cleared' : ''}
                      </span>
                    </div>
                    <p className="muted">{unlocked ? zone.description : 'Locked.'}</p>
                    {unlocked && <ZoneLean zone={zone} />}
                  </div>
                  <ZoneDoor zoneId={zone.id} locked={!unlocked} disabled={false} onEnter={() => setOut(zone.id)} />
                </div>
              );
            })}
            </div>
            <AbilityPicker state={state} onChange={setState} open={loadoutOpen} setOpen={setLoadoutOpen} />
            {state.clearedZones.length > 0 && <OfferingRow state={state} value={offering} onChange={setOffering} />}
            {state.clearedZones.length > 0 && <OathsRow value={oaths} onChange={setOaths} />}
            <CompanionCard state={state} news={newCompanion} onOpen={openCompanions} />
          </section>

          <section className="panel" data-tut="constellation">
            <h2>
              The Constellation <span className="muted">· {state.starlight ?? 0} Starlight</span> <K k={starKeys ? 'Esc' : 'C'} />
            </h2>
            <ConstellationPanel
              state={state}
              keyboard={starKeys}
              onKeyboardDone={() => setStarKeys(false)}
              onChange={setState}
              onLight={(id) => sfx(getStar(id).group === 'keystone' ? 'star-clank-e' : 'star-clank-b', 0.7)} />
          </section>
        </div>
        </>
      )}

      <footer className="footer">
        {devMode && (
          <label>
            <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} /> Debug
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={!muted}
            onChange={(e) => {
              setMuted(!e.target.checked);
              setMutedState(!e.target.checked);
            }}
          />{' '}
          Sound
        </label>
        <button className="link" data-tut="codex" onClick={() => setCodexOpen(true)}>
          Codex <K k="K" />
        </button>
        <button className="link" onClick={() => setKeysOpen(true)}>
          Keys <K k="?" />
        </button>
        <button className="link" onClick={() => setAchievementsOpen(true)}>
          Achievements {state.achievements.length}/{ACHIEVEMENTS.length}
        </button>
        <button className="link" onClick={() => setState((s) => ({ ...s, tutorial: [] }))}>
          Tutorial
        </button>
        <button className="link" onClick={() => setSettingsOpen(true)}>
          Settings <K k="Esc" />
        </button>
        <CopyRunLog />
        {!devMode ? null : sandbox ? (
          <span className="sandbox-tools">
            <button className="link" onClick={() => setScenesOpen(true)}>
              Scenes
            </button>
            <button
              className="link"
              onClick={() => setState((s) => ({ ...s, path: s.path === 'fallen' ? 'hero' : 'fallen' }))}
              title="Switch which Act 5 road is open"
            >
              Path: {state.path ?? 'none'}
            </button>
            <button
              className="link"
              onClick={() => setState((s) => startNewGamePlus(s, Date.now()))}
              title="Start the next New Game+ cycle from here (sandbox only)"
            >
              NG+{state.newGamePlus ? ` (${state.newGamePlus})` : ''} →
            </button>
            <span className="sandbox-silence" title="Set the Silence to any step (sandbox only)">
              Silence
              {Array.from({ length: SILENCE_MAX + 1 }, (_, n) => (
                <button
                  key={n}
                  className={`link ${silenceOf(state) === n ? 'chosen' : ''}`}
                  onClick={() => setState((s) => ({ ...s, silence: n, silenceEver: s.silenceEver || n > 0 }))}
                >
                  {n === SILENCE_MAX ? 'H' : n}
                </button>
              ))}
            </span>
            <button className="link" onClick={() => setState(sandboxGame(Date.now(), state.path === 'fallen' ? 'fallen' : 'hero'))}>
              Reset sandbox
            </button>
            <button className="link" onClick={() => switchMode(false)}>
              Exit sandbox
            </button>
          </span>
        ) : (
          <button className="link" onClick={() => switchMode(true)} title="Every scene and zone open, endless Essence; a separate save">
            Sandbox
          </button>
        )}
      </footer>

      {subtitle && !activeScene && !tutorialGroup && (
        <div className="subtitle-bar">
          {displayName(subtitle.speaker, state.seenScenes) && (
            <span className={`speaker speaker-${subtitle.speaker.toLowerCase()}`}>
              {displayName(subtitle.speaker, state.seenScenes)}
            </span>
          )}
          {subtitle.text}
        </div>
      )}

      {codexOpen && <Codex state={state} onClose={() => setCodexOpen(false)} />}
      {keysOpen && <KeysHelp onClose={() => setKeysOpen(false)} />}
      {/* its own key space: a bare number would collide with the expedition view's key */}
      {fadeKey > 0 && <div key={`fade-${fadeKey}`} className="screen-fade" />}
      {settingsOpen && (
        <SettingsPanel
          state={state}
          muted={muted}
          onMuted={(m) => {
            setMuted(m);
            setMutedState(m);
          }}
          keyHints={keyHints}
          onKeyHints={setKeyHints}
          onLineCombat={(on) => setState((s) => ({ ...s, lineCombat: on }))}
          onImport={(next) => {
            cancelVoices();
            setExpedition(null);
            setState(next);
            setSettingsOpen(false);
          }}
          onReplayPrologue={() => {
            setSettingsOpen(false);
            setSceneQueue((q) => (q.length ? q : ['cold-open', 'prologue']));
          }}
          onReset={() => {
            setSettingsOpen(false);
            resetGame();
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {titleOpen && (
        <TitleScreen
          hasSave={state.seenScenes.length > 0 || state.clearedZones.length > 0}
          onContinue={() => setTitleOpen(false)}
          onNewGame={() => {
            if (state.seenScenes.length > 0 && !confirm('Start a new game? Your progress here will be erased.')) return;
            resetGame(false);
            setTitleOpen(false);
          }}
          onSettings={() => setSettingsOpen(true)}
        />
      )}
      {scenesOpen && (
        <div className="codex-backdrop" onClick={() => setScenesOpen(false)}>
          <div className="codex" onClick={(e) => e.stopPropagation()}>
            <div className="codex-head">
              <h2>Scenes</h2>
              <button className="link" onClick={() => setScenesOpen(false)}>
                Close
              </button>
            </div>
            <div className="scene-list">
              {SCENES.map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => {
                    setScenesOpen(false);
                    setSceneQueue([sc.id]);
                  }}
                >
                  <strong>{sc.title}</strong>
                  <span className="muted">{sc.id}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {achievementsOpen && <AchievementsPanel state={state} onClose={() => setAchievementsOpen(false)} />}
      <AchievementToasts toasts={toasts} onDone={dismissToast} />
      {tutorialGroup && (
        <Tutorial
          key={tutorialGroup}
          group={tutorialGroup}
          say={(id) => {
            cancelVoices();
            say(id, 0, true);
          }}
          onDone={() => setState((s) => ({ ...s, tutorial: [...s.tutorial, tutorialGroup] }))}
          onSkip={() => {
            cancelVoices();
            setState((s) => ({ ...s, tutorial: [...s.tutorial, 'skipped'] }));
          }}
        />
      )}
      {mercsOpen && (
        <MercsPanel
          state={state}
          onChange={(next, kind) => {
            setState(next);
            sfx(kind === 'pick' ? 'ui-click' : 'upgrade-buy', 0.5);
            if (kind === 'hire') say(mercLine(next.mercs.active, 'hire'), 400, true);
            // brought along: the companion says so, aloud
            const brought = next.mercs.active;
            if (kind === 'pick' && brought && MERC_VOICE[brought]) say(`merc.${MERC_VOICE[brought]}.pick.01`, 250, true);
          }}
          onClose={() => setMercsOpen(false)}
        />
      )}
      {cleanseOpen && (
        <CleansePanel
          state={state}
          onCleanse={(steps) => {
            const who = state.seenScenes.includes('a2-catastrophe') ? 'theia' : 'nan';
            const next = cleanse(state, steps);
            if (!next) {
              say(anyLine([`cle.${who}.poor`]), 0, true);
              return;
            }
            const fromHollow = isHollow(state) && silenceOf(next) === 0;
            setState(next);
            sfx('star-brighten', 0.5);
            if (fromHollow) say(anyLine([`cle.${who}.full`, 'cle.aren.full']), 200, true);
            else if (!cleanseSpoke.current) say(anyLine([1, 2, 3, 4].map((i) => `cle.${who}.0${i}`)), 200, true);
            cleanseSpoke.current = true;
            if (silenceOf(next) === 0) setCleanseOpen(false);
          }}
          onClose={() => setCleanseOpen(false)}
        />
      )}
      {traderOpen_ && (
        <div className="codex-backdrop" onClick={() => setTraderOpen(false)}>
          <div className="codex armory trader" onClick={(e) => e.stopPropagation()}>
            <div className="codex-head">
              <h2>The Thief's Stall</h2>
              <button className="link" onClick={() => setTraderOpen(false)}>
                Close
              </button>
            </div>
            <div className="muted">
              The man Aren untied at the golden altar. "Found these. Don't ask where." One a visit, {TRADER_PRICE} Essence; it rides along on the
              next road. ({Math.floor(state.essence)} Essence)
            </div>
            {state.trader?.pending ? (
              <div className="star-moral light">Bought: {getPerk(state.trader.pending).name}. It goes with you next time you set out.</div>
            ) : state.trader?.bought ? (
              <div className="muted">He's packing up. Come back after your next road.</div>
            ) : (
              <div className="gift-row">
                {traderStock(state).map((id, i) => {
                  const next = buyFromTrader(state, id);
                  return (
                    <GiftCard
                      key={id}
                      perk={getPerk(id)}
                      index={i}
                      state={next ? undefined : 'dimmed'}
                      onPick={() => {
                        if (!next) return;
                        setState(next);
                        sfx('upgrade-buy', 0.6);
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {armoryOpen && (
        <ArmoryPanel
          state={state}
          smithName={displayName('SMITH', state.seenScenes)}
          onForge={(next, firstTime) => {
            setState(next);
            sfx('upgrade-buy', 0.6);
            const armorId = Object.keys(next.armory.forged).find((id) => next.armory.forged[id] !== state.armory.forged[id]);
            const present = firstTime && armorId ? linesWithPrefix(`smith.${ARMOR_LINE[armorId] ?? 'none'}.`) : [];
            say(any(present.length ? present : linesWithPrefix(firstTime ? 'smith.engrave.' : 'smith.reforge.')), 200, true);
          }}
          onEquip={(next) => {
            setState(next);
            sfx('ui-click', 0.5);
          }}
          onLegendary={(next) => {
            setState(next);
            sfx('upgrade-buy', 0.7);
            sfx('clash-3', 0.5, 250);
          }}
          onTemper={(next) => {
            setState(next);
            sfx('upgrade-buy', 0.6);
            sfx(pick('hit-sword-1', 'hit-sword-2'), 0.4, 250);
          }}
          onTalk={() => {
            setArmoryOpen(false);
            openTalk('SMITH');
          }}
          onClose={() => setArmoryOpen(false)}
        >
          <AbilityShop
            state={state}
            title="Temper a blade for the road"
            note={
              state.forgeTemper
                ? `${getAbility(state.forgeTemper).name} is tempered: it goes with you on the next road.`
                : 'Brennos tempers one ability before you set out: stronger for the whole next road.'
            }
            status={(id) => (state.forgeTemper ? { label: state.forgeTemper === id ? 'Tempered' : '—' } : { label: `Temper · ${FORGE_TEMPER_COST}`, cost: FORGE_TEMPER_COST })}
            onBuy={(id) => {
              const next = buyForgeTemper(state, id);
              if (next) {
                setState(next);
                sfx('upgrade-buy', 0.6);
                sfx(pick('hit-sword-1', 'hit-sword-2'), 0.4, 250);
              }
            }}
          />
        </ArmoryPanel>
      )}

      {activeScene && !titleOpen && (
        <SceneView
          key={activeScene.id}
          scene={activeScene}
          seenScenes={state.seenScenes}
          choices={state.choices}
          starLevel={starLevel(state)}
          onChoice={(o) => {
            setState((st) => ({
              ...st,
              path: o.path ?? st.path,
              choices: { ...st.choices, [activeScene.id]: o.line ?? o.label ?? '' },
            }));
          }}
          onDone={finishScene}
        />
      )}
      {ending && !activeScene && (
        <div className="scene ending">
          <div className="scene-box ending-box">
            <h2>{ending === 'h5-chains' ? 'The Chained One' : 'The Judge'}</h2>
            <p className="scene-narration">
              {ending === 'h5-chains'
                ? 'Aren kept the tale in the dark. The Evening Star rests.'
                : 'Aren and Vael judge an empty sky, and a world that kneels.'}
            </p>
            <p className="muted">
              New Game+ begins the story again. Your Constellation, armor, companions and Essence stay. Enemies grow stronger,
              rewards grow richer, and the other path is waiting.
            </p>
            <div className="ending-actions">
              <button
                onClick={() => {
                  setState((st) => startNewGamePlus(st, Date.now()));
                  setEnding(null);
                }}
              >
                Begin New Game+
              </button>
              <button className="link" onClick={() => setEnding(null)}>
                Stay a while
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


interface ExpeditionViewProps {
  vitals: { hp: number; ward: number; resolve?: number } | null;
  onAct: (action: DuelAction) => void;
  /** A blow is winding up: the parry window is about to open. */
  parryCue?: ParryCue | null;
  stageRef: React.Ref<CombatStageApi>;
  state: GameState;
  exp: Expedition;
  reveal: Reveal | null;
  auto: boolean;
  onAuto: (on: boolean) => void;
  onFight: () => void;
  onChoose: (perkId: string) => void;
  /** Pay Essence for a fresh gift offer. */
  onReroll: () => void;
  /** This road's turns, parries and damage, for the summary at its end. */
  tally: { turns: number; perfect: number; guard: number; missed: number; misread: number; dmg: number; best: number };
  onReturn: () => void;
  onWithdraw: () => void;
  debug?: boolean;
}

function ExpeditionView({
  vitals,
  onAct,
  parryCue = null,
  stageRef,
  state,
  exp,
  reveal,
  auto,
  onAuto,
  onFight,
  onChoose,
  onReroll,
  tally,
  onReturn,
  onWithdraw,
  debug = false,
}: ExpeditionViewProps) {
  const zone = getZone(exp.zoneId);
  const stats = buildHero(state, exp.perkIds).stats;
  const busy = reveal !== null;
  const log = busy ? exp.log.slice(0, reveal.shown) : exp.log;
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log.length]);

  const over = exp.status === 'won' || exp.status === 'lost';
  const stage = zone.endless ? exp.stageIndex + 1 : Math.min(exp.stageIndex + 1, zone.stages.length);
  // A chosen card flares for a moment before the choice is applied.
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setPicked(null), [exp.stageIndex, exp.status]);
  const pick = (id: string) => {
    if (picked) return;
    setPicked(id);
    setTimeout(() => onChoose(id), 480);
  };
  const duel = exp.status === 'fighting' ? exp.duel ?? null : null;
  const mode: StageMode = busy || duel
    ? 'fight'
    : exp.status === 'lost'
      ? 'dead'
      : exp.status === 'choosing'
        ? 'rest'
        : exp.status === 'won'
          ? 'idle'
          : 'walk';
  const [chronicleOpen, setChronicleOpen] = useState(false);
  // a title over the stage as each fight begins: the stage or wave, or a boss's name
  const [banner, setBanner] = useState<{ title: string; sub?: string; boss: boolean } | null>(null);
  const stageStarting = zone.endless ? busy : exp.status === 'fighting';
  useEffect(() => {
    if (!stageStarting) return;
    const played = exp.status === 'lost' ? exp.stageIndex + 1 : exp.stageIndex;
    const bossId = exp.lastWave.length === 1 && getEnemy(exp.lastWave[0]).tags.includes('boss') ? exp.lastWave[0] : null;
    setBanner(
      bossId
        ? { title: getEnemy(bossId).name, sub: zone.name, boss: true }
        : { title: `${zone.siege ? 'Wave' : 'Stage'} ${Math.max(1, played)}`, sub: zone.endless ? undefined : `of ${zone.stages.length}`, boss: false },
    );
    const t = setTimeout(() => setBanner(null), 1700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageStarting]);
  const [statsOpen, setStatsOpen] = useState(false);
  const hp = vitals ? vitals.hp : duel ? duel.hp : exp.heroHp;
  const ward = vitals ? vitals.ward : duel ? duel.ward : stats.ward;
  const resolve = vitals?.resolve ?? duel?.resolve ?? 0;
  const kit = abilityKit(state);
  // the player's turn: the chosen target (defaults to the enemy in front)
  const yourTurn = !!duel && !busy && !zone.endless;
  const [target, setTarget] = useState(0);
  const liveTarget = duel ? (duel.foes[target] && !duel.foes[target].dead ? target : duel.foes.findIndex((f) => !f.dead)) : -1;
  // the plates over the enemies: name, HP and (on Aren's turn) what each means to do
  const stageApi = stageRef && 'current' in stageRef ? stageRef.current : null;
  useEffect(() => {
    if (!duel || over) {
      stageApi?.plates(null);
      return;
    }
    stageApi?.plates(
      duel.foes.map((f, i) => ({
        name: f.def.name,
        // while a round plays, the bars follow the blows (NaN = leave as shown)
        hp: busy ? NaN : Math.max(0, f.hp),
        maxHp: f.def.maxHp,
        // no words or numbers: only the big moves show, as a tell on the enemy
        tell: yourTurn ? (f.intent.unblockable ? 'unblockable' : f.intent.grab ? 'grab' : TELL[f.intent.kind]) : null,
        selected: yourTurn && i === liveTarget,
      })),
    );
  });
  const actions: { key: string; label: string; sub: string; short?: string; mastered?: boolean; icon?: string; ok: boolean; title: string; run: () => void }[] = duel
    ? [
        { key: 'strike', label: 'Strike', sub: `+${STRIKE_RESOLVE} Resolve`, short: duel.line ? 'A blow; gathers Resolve' : undefined, ok: true, title: 'A blow of the blade. Gathers Resolve.', run: () => onAct({ kind: 'strike', target: liveTarget }) },
        // line fights: Aren's own way to move the board, always at hand
        ...(duel.line
          ? [
              {
                key: 'shove',
                label: 'Shove',
                sub: canShove(duel, liveTarget) ? 'Free' : 'no room',
                short: 'Push it back one rank',
                ok: canShove(duel, liveTarget),
                title: 'Push the chosen foe back one rank. It and the foe it hits both take a bump. Bosses cannot be moved.',
                run: () => onAct({ kind: 'shove', target: liveTarget }),
              },
            ]
          : []),
        // line fights: the cards in hand (a card may come twice), each aimed at the chosen foe
        ...(duel.line
          ? duel.line.hand.map((id, n) => {
              const a = getAbility(id);
              const aimable = canTarget(duel, id, liveTarget);
              const mastered = !!duel.kit.find((k) => k.id === id)?.mastered;
              return {
                key: `${id}-${n}`,
                label: mastered ? `★ ${a.name}` : a.name,
                mastered,
                icon: a.id,
                sub: aimable ? `${costOf(duel, id)} Resolve` : 'not at this foe',
                short: mastered ? (a.masteredShort ?? a.lineShort ?? a.short) : (a.lineShort ?? a.short),
                ok: canUse(duel, a) && aimable,
                title: `${a.name} (${costOf(duel, id)} Resolve): ${a.lineDescription ?? a.description}${mastered && a.masteredText ? ` ${a.masteredText}` : ''}`,
                run: () => onAct({ kind: 'ability', id, target: liveTarget }),
              };
            })
          : []),
        ...(duel.line ? [] : kit).map((a) => {
          const cd = cooldownOf(duel, a.id);
          return {
            key: a.id,
            label: a.name,
            icon: a.id,
            sub: cd > 0 ? `ready in ${cd}` : `${costOf(duel, a.id)} Resolve`,
            short: a.short,
            ok: canUse(duel, a),
            title: `${a.name} (${costOf(duel, a.id)} Resolve): ${a.description}`,
            run: () => onAct({ kind: 'ability', id: a.id, target: liveTarget }),
          };
        }),
      ]
    : [];
  // keys: 1-9 for the actions, Tab (or arrows) to change the target
  useEffect(() => {
    if (!yourTurn || !duel) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement) return;
      const n = Number(ev.key);
      if (n >= 1 && n <= actions.length) {
        const a = actions[n - 1];
        if (a.ok) a.run();
        ev.preventDefault();
      } else if (ev.key === 'Tab' || ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        const alive = duel.foes.map((f, i) => (f.dead ? -1 : i)).filter((i) => i >= 0);
        const at = alive.indexOf(liveTarget);
        const step = ev.key === 'ArrowLeft' || ev.shiftKey ? -1 : 1;
        setTarget(alive[(at + step + alive.length) % alive.length]);
        ev.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const choosing = exp.status === 'choosing' && !busy;
  const canWithdraw = !!zone.endless && !over && !busy && exp.status === 'ready' && exp.stageIndex > 0;
  // keys between blows: 1-4 choose, R asks again, Space/Enter go on, W withdraws
  const offerIds: string[] = exp.temperOffer?.length ? exp.temperOffer : exp.offer;
  const choose = (i: number) => () => choosing && offerIds[i] && pick(offerIds[i]);
  const goOn = () => (over ? onReturn() : exp.status === 'ready' && !busy ? onFight() : undefined);
  useKeys(
    {
      '1': choose(0),
      '2': choose(1),
      '3': choose(2),
      '4': choose(3),
      r: () => choosing && !exp.temperOffer?.length && !picked && state.clearedZones.length > 0 && onReroll(),
      Enter: goOn,
      Space: goOn,
      w: () => canWithdraw && onWithdraw(),
    },
    !duel && (choosing || over || (exp.status === 'ready' && !busy)),
  );
  return (
    <div className="fight-screen">
      <CombatStage
        ref={stageRef}
        zoneId={exp.zoneId}
        starLevel={starLevel(state)}
        mode={mode}
        hasDog={state.seenScenes.includes('ash-join')}
        armorId={equippedArmor(state)?.armor.id ?? null}
        armorLegendary={!!state.armory.equipped && isLegendary(state, state.armory.equipped)}
        hollow={isHollow(state)}
        mercId={activeMerc(state)?.id ?? null}
        waiting={over ? [] : zone.endless ? [] : (zone.stages[exp.stageIndex + (duel ? 1 : 0)] ?? [])}
        onTarget={(slot) => yourTurn && setTarget(slot)}
      />

      {debug && <FrameMeter />}
      {banner && (
        <div className={`stage-banner ${banner.boss ? 'boss' : ''}`} key={banner.title}>
          <strong>{banner.title}</strong>
          {banner.sub && <span>{banner.sub}</span>}
        </div>
      )}

      {/* top left: where we are */}
      <div className="hud hud-tl">
        <strong>{zone.name}</strong>
        <span className="muted">
          {zone.endless ? `Wave ${stage}` : `${zone.siege ? 'Wave' : 'Stage'} ${stage}/${zone.stages.length}`}
        </span>
        <span className="hud-links">
          <button className="link" onClick={() => setChronicleOpen((o) => !o)}>
            Chronicle
          </button>
          <button className="link" onClick={() => setStatsOpen((o) => !o)}>
            Stats
          </button>
        </span>
      </div>

      {/* top right: the gifts carried */}
      <div className="hud hud-tr">
        {[...new Set(exp.perkIds)].map((id) => {
          const p = getPerk(id);
          const lv = giftLevel(exp.perkIds, id);
          return (
            <span key={id} className={`gift-pip perk-${p.source} ${id === CURSE_ID ? 'curse' : ''}`} tabIndex={0}>
              <GameIcon id={id} />
              {lv > 1 && <span className="gift-pip-level">{lv}</span>}
              <span className="gift-tip">
                <strong>{p.name}</strong>
                <span>{isLineFight(state, exp.zoneId) && p.lineDescription ? p.lineDescription : p.description}</span>
                {p.drawback && <span className="perk-drawback">Cost: {p.drawback}</span>}
              </span>
            </span>
          );
        })}
      </div>

      {/* bottom left: life, held up by the Envoy's wings */}
      <Orb kind="life" fill={hp / stats.maxHp} ring={Math.min(1, ward / stats.maxHp)} label={`${Math.max(0, Math.round(hp))}/${stats.maxHp}`} sub={ward > 0 ? `${Math.round(ward)} Ward` : undefined} />
      {/* bottom right: the ability, bound in the Chained One's links */}
      <Orb
        kind="power"
        fill={resolve / (duel?.resolveMax ?? RESOLVE_MAX)}
        ready={resolve >= (duel?.resolveMax ?? RESOLVE_MAX)}
        label={`${resolve}/${duel?.resolveMax ?? RESOLVE_MAX}`}
        sub="Resolve"
        title="Resolve: gathered by striking and bracing (and each path in its own way), spent on abilities."
      />

      {/* the enemies' plates are drawn over their heads on the stage; this marks the spot for the tutorial */}
      {duel && <span className="foe-anchor" data-tut="foes" />}

      {/* the parry prompt, while a blow winds up (until the player has the hang of it) */}
      {/* hints fade after a few meetings; a grab's break-free bar is not a hint, it always shows */}
      {parryCue && (parryCue.mech === 'mash' || parryHints() || parryCue.unblockable || (parryCue.mech && parryCue.mech !== 'tap' && mechHints(parryCue.mech))) && (
        <div className={`parry-cue ${parryCue.heavy ? 'heavy' : ''} ${parryCue.unblockable ? 'violet' : ''}`}>
          {parryCue.unblockable ? (
            <>
              <strong>DO NOT PARRY</strong> the violet blow
            </>
          ) : parryCue.mech === 'hold' ? (
            <>
              <kbd>Space</kbd> {MECH_HINT.hold.toLowerCase()}
            </>
          ) : (
            <>
              <kbd>Space</kbd> {MECH_HINT[parryCue.mech ?? 'tap']}
            </>
          )}
          {parryCue.mech === 'mash' && (
            <span className="mash-bar">
              <span style={{ width: `${Math.round((parryCue.mash ?? 0) * 100)}%` }} />
            </span>
          )}
        </div>
      )}

      {duel?.line && !over && <LineFoeCards duel={duel} target={liveTarget} enabled={yourTurn} onTarget={setTarget} />}

      {/* bottom centre: the few controls */}
      <div className="hud hud-bottom">
        {over && !busy ? (
          <>
            <RunSummary state={state} exp={exp} tally={tally} />
            <button className="hud-main" onClick={onReturn}>
              Return to Myrrhane <K k="Space" />
            </button>
          </>
        ) : duel ? (
          <div className={`action-bar ${yourTurn ? '' : 'waiting'}`} data-tut="ability">
            {duel.line && (
              <small className="actions-left">
                {duel.line.actionsLeft} action{duel.line.actionsLeft === 1 ? '' : 's'} left · {duel.line.deck.length} in deck
              </small>
            )}
            {actions.map((a, i) => (
              <button
                key={a.key}
                className={`action action-${a.key} ${a.mastered ? 'mastered' : ''}`}
                disabled={!yourTurn || !a.ok}
                onClick={(ev) => {
                  ev.currentTarget.blur();
                  a.run();
                }}
                title={a.title}
              >
                <kbd>{i + 1}</kbd>
                {a.icon && <GameIcon id={a.icon} />}
                <strong>{a.label}</strong>
                {a.short && <span className="action-short">{a.short}</span>}
                <small>{a.sub}</small>
              </button>
            ))}
          </div>
        ) : (
          <button className="hud-main" data-tut="fight" onClick={onFight} disabled={busy || exp.status !== 'ready'}>
            {busy ? 'Fighting...' : zone.siege ? 'Fight next wave' : 'Fight next stage'} {!busy && <K k="Space" />}
          </button>
        )}
        {zone.endless && !over && !busy && exp.status === 'ready' && exp.stageIndex > 0 && (
          <button className="withdraw" onClick={onWithdraw} title="Return to Myrrhane with the Essence earned so far.">
            Withdraw · +{finishExpedition(state, { ...exp, status: 'won' }, Date.now()).essence} <K k="W" />
          </button>
        )}
        {zone.endless && (
          <label data-tut="auto" className="hud-auto">
            <input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} /> Auto
          </label>
        )}
      </div>
      <span className="hud-ability-anchor" data-tut="resolve" />

      {/* the gift: the fight darkens and the offer appears in its place */}
      {choosing && (
        <div className="gift-overlay" data-tut="gifts">
          {exp.temperOffer?.length ? (
            <>
              <h2>Brennos holds out his hand</h2>
              <span className="muted">"Give me one of them. I'll put an edge back on it." (+25% for the rest of the road)</span>
              <div className="gift-row">
                {exp.temperOffer.map((id, i) => {
                  const a = getAbility(id);
                  const times = exp.tempers?.[id] ?? 0;
                  return (
                    <button
                      key={id}
                      className={`gift-card perk-wall temper ${picked ? (picked === id ? 'picked' : 'dimmed') : ''}`}
                      style={{ animationDelay: `${i * 110}ms` }}
                      onClick={() => pick(id)}
                    >
                      <K k={String(i + 1)} />
                      <span className="gift-card-icon">
                        <GameIcon id={id} />
                      </span>
                      <strong>{a.name}</strong>
                      <span className="perk-source">Tempered by Brennos{times ? ` · ${times + 1}x` : ''}</span>
                      <span className="gift-card-desc">{a.description}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <h2>Choose a gift</h2>
              <div className="gift-row">
                {exp.offer.map((id, i) => (
                  <GiftCard
                    key={id}
                    perk={getPerk(id)}
                    index={i}
                    level={giftLevel(exp.perkIds, id)}
                    kind={exp.cursed === id ? 'cursed' : exp.blessed?.includes(id) ? 'blessed' : undefined}
                    state={picked ? (picked === id ? 'picked' : 'dimmed') : undefined}
                    line={isLineFight(state, exp.zoneId)}
                    onPick={() => pick(id)}
                  />
                ))}
              </div>
              {!picked && state.clearedZones.length > 0 && (
                <button
                  className="link reroll"
                  disabled={state.essence < rerollCost(exp)}
                  onClick={onReroll}
                  title="Ask again: a new offer for Essence (dearer each time this road)"
                >
                  Ask again · {rerollCost(exp)} Essence <K k="R" />
                </button>
              )}
            </>
          )}
          {auto && <span className="muted">Auto waits for your choice.</span>}
        </div>
      )}

      {chronicleOpen && (
        <div className="hud-panel chronicle" ref={logRef}>
          <div className="hud-panel-head">
            <strong>Chronicle</strong>
            <button className="link" onClick={() => setChronicleOpen(false)}>
              Close
            </button>
          </div>
          {log.map((line, i) => (
            <div key={i} className={line.startsWith('  "') ? 'log-quote' : line.startsWith('--') ? 'log-stage' : ''}>
              {line}
            </div>
          ))}
        </div>
      )}
      {statsOpen && (
        <div className="hud-panel stats-panel">
          <div className="hud-panel-head">
            <strong>Aren</strong>
            <button className="link" onClick={() => setStatsOpen(false)}>
              Close
            </button>
          </div>
          <StatsBlock state={state} perkIds={exp.perkIds} />
        </div>
      )}
    </div>
  );
}

/** Which intents give themselves away on the stage; the rest are left to guess. */
/** Line fights: a foe's next move in a few words, and whom it hurts. */
function lineIntent(duel: NonNullable<Expedition['duel']>, i: number, turned: Map<number, number | null>): { text: string; who: 'aren' | 'foe' | 'none' } {
  const f = duel.foes[i];
  const it = f.intent;
  const n = it.damage ?? f.def.damage;
  switch (it.kind) {
    case 'stunned':
      return { text: 'Stunned', who: 'none' };
    case 'wait':
      return { text: it.postponed ? 'Put off a round' : 'Does nothing', who: 'none' };
    case 'gather':
      return { text: 'Gathers for a heavy blow', who: 'none' };
    case 'chant':
      return { text: 'Chants', who: 'none' };
    case 'advance':
      return { text: 'Runs forward', who: 'none' };
    case 'heal':
      return { text: `Heals the front ${it.amount ?? 0}`, who: 'none' };
    case 'strike':
    case 'heavy':
      if (it.into !== undefined) return { text: `Slams ${duel.foes[it.into]?.def.name ?? 'the foe ahead'} ${n}`, who: 'foe' };
      // Desperate Plea: the gods turn this blow
      if (turned.has(i)) {
        const onto = turned.get(i);
        return { text: onto === null || onto === undefined ? `Strikes ${n} · glances off` : `Turned into ${duel.foes[onto].def.name} ${n}`, who: onto == null ? 'none' : 'foe' };
      }
      return {
        text: `${it.ranged ? 'Shoots' : it.grab ? 'Grabs' : it.kind === 'heavy' ? 'Heavy blow' : 'Strikes'} ${n}${it.unblockable ? ' · no parry' : ''}`,
        who: 'aren',
      };
  }
}

/**
 * Line fights: one card per foe, front first: its HP, its next move (red if it reaches
 * Aren, amber if it hits another foe) and what is coming at it. Tap a card to aim.
 * Words and numbers, unlike the old fights' silent tells: a board has to be readable.
 */
function LineFoeCards({
  duel,
  target,
  enabled,
  onTarget,
}: {
  duel: NonNullable<Expedition['duel']>;
  target: number;
  enabled: boolean;
  onTarget: (slot: number) => void;
}) {
  const alive = duel.foes.map((f, i) => ({ f, i })).filter(({ f }) => !f.dead);
  // blows from other foes landing on each foe this round: slams, and blows the gods turn
  const turned = turnedBlows(duel);
  const incoming = new Map<number, number>();
  const add = (at: number, n: number) => incoming.set(at, (incoming.get(at) ?? 0) + n);
  for (const { f, i } of alive) {
    if (f.intent.into !== undefined) add(f.intent.into, f.intent.damage ?? 0);
    const onto = turned.get(i);
    if (onto !== undefined && onto !== null) add(onto, f.intent.damage ?? f.def.damage);
  }
  return (
    <div className={`line-cards ${enabled ? '' : 'waiting'}`} data-tut="foes">
      {alive.map(({ f, i }, rank) => {
        const { text, who } = lineIntent(duel, i, turned);
        const hurt = incoming.get(i);
        return (
          <button key={`${f.def.id}-${i}`} className={`line-card ${i === target ? 'selected' : ''}`} disabled={!enabled} onClick={() => onTarget(i)}>
            <small>{rank === 0 ? 'Front' : `Rank ${rank + 1}`}</small>
            <strong>{f.def.name}</strong>
            <span className="line-hp">
              <span className="foe-hp">
                <span style={{ width: `${Math.max(0, (100 * f.hp) / f.def.maxHp)}%` }} />
              </span>
              {Math.max(0, f.hp)} / {f.def.maxHp}
            </span>
            <span className={`line-intent ${who}`}>{text}</span>
            {hurt !== undefined && <span className="line-incoming">Hit by a foe: {hurt}</span>}
          </button>
        );
      })}
    </div>
  );
}

const TELL: Record<Intent['kind'], 'heavy' | 'heal' | 'stunned' | null> = {
  strike: null,
  heavy: 'heavy',
  gather: null,
  heal: 'heal',
  chant: null,
  wait: null,
  stunned: 'stunned',
  advance: null,
};

type ParryMech = 'tap' | 'hold' | 'double' | 'combo' | 'mash';
interface ParryCue {
  heavy: boolean;
  unblockable?: boolean;
  mech?: ParryMech;
  /** A grab: how far the struggle has got (0-1). */
  mash?: number;
}
/** What each kind of blow asks of the player, for the prompt. */
const MECH_HINT: Record<ParryMech, string> = {
  tap: 'as the ring closes to parry',
  hold: 'Hold, and release as the ring closes',
  double: 'twice: two bites, two rings',
  combo: 'three times: one for each ring',
  mash: 'again and again to break free',
};

/** The parry prompt shows until the player has landed a few parries. */
function parryHints(): boolean {
  try {
    return Number(localStorage.getItem('ttwj:parries') ?? 0) < 5;
  } catch {
    return true;
  }
}
/** A new kind of blow keeps its prompt for its first few meetings. */
function mechHints(mech: string): boolean {
  try {
    const key = `ttwj:mech:${mech}`;
    const seen = Number(sessionStorage.getItem(key) ?? 0);
    return seen < 4;
  } catch {
    return true;
  }
}
function countMech(mech: string): void {
  try {
    const key = `ttwj:mech:${mech}`;
    sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) ?? 0) + 1));
  } catch {
    // ignore
  }
}
function countParry(): void {
  try {
    localStorage.setItem('ttwj:parries', String(Number(localStorage.getItem('ttwj:parries') ?? 0) + 1));
  } catch {
    // ignore
  }
}

/**
 * The Silence as an orb: a glass of grey mist that swirls and rises one step at a
 * time; Hollow, it goes nearly black and two eyes open in it. Click to be cleansed.
 */
function SilenceOrb({ state, onOpen }: { state: GameState; onOpen: () => void }) {
  const n = silenceOf(state);
  return (
    <button
      className={`silence-orb step-${n}`}
      data-tut="silence"
      onClick={onOpen}
      title={n ? `The Silence · ${STEP_NAMES[n]}. Click to be cleansed.` : 'The Silence has not touched you.'}
    >
      <span className="so-glass">
        <span className="so-fill" style={{ height: `${(n / SILENCE_MAX) * 100}%` }}>
          <span className="so-wave a" />
          <span className="so-wave b" />
          <span className="so-swirl" />
        </span>
        {n >= SILENCE_MAX && <span className="so-eyes" />}
        <span className="so-shine" />
      </span>
      <span className="so-label">{n ? STEP_NAMES[n] : 'Silence'}</span>
    </button>
  );
}

const LEAN_NAME: Record<PathSource, string> = { vael: 'Radiance', gods: 'Prayer', haros: 'Burden', wall: 'Steel' };

/** Which paths this road favours or resists (only where the lean is marked). */
function ZoneLean({ zone }: { zone: Zone }) {
  const marked = Object.entries(zone.lean ?? {}).filter(([, k]) => Math.abs((k ?? 1) - 1) >= 0.1) as [PathSource, number][];
  if (!marked.length) return null;
  const up = marked.filter(([, k]) => k > 1).map(([p]) => LEAN_NAME[p]);
  const down = marked.filter(([, k]) => k < 1).map(([p]) => LEAN_NAME[p]);
  return (
    <p className="zone-favor" title="Aren is stronger or weaker here on these paths: every path should find each road about as hard.">
      {up.length > 0 && `Favours ${up.join(', ')}.`} {down.length > 0 && `Resists ${down.join(', ')}.`}
    </p>
  );
}

/** Copies the run log for a playtester to paste back. */
function CopyRunLog() {
  const [done, setDone] = useState(false);
  const runs = readRuns().length;
  if (!runs) return null;
  const copy = async () => {
    const text = runLogText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // no clipboard (http, old browser): hand over a file instead
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/tab-separated-values' }));
      a.download = 'two-who-judged-runs.tsv';
      a.click();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button className="link" onClick={copy} title="Every expedition you have played, to paste back to the developer">
      {done ? 'Copied' : `Copy run log (${runs})`}
    </button>
  );
}

/** Abilities Aren carries, each with something to buy for it (Ilias's lessons, Brennos's tempering). */
function AbilityShop({
  state,
  title,
  note,
  status,
  onBuy,
}: {
  state: GameState;
  title: string;
  note: string;
  status: (id: AbilityId) => { label: string; cost?: number };
  onBuy: (id: AbilityId) => void;
}) {
  return (
    <div className="ability-shop">
      <strong>{title}</strong>
      <p className="muted">{note}</p>
      {abilityKit(state).map((a) => {
        const st = status(a.id);
        return (
          <div key={a.id} className="ability-shop-row">
            <GameIcon id={a.id} className="ability-icon" />
            <span>{a.name}</span>
            {st.cost !== undefined ? (
              <button className="link" disabled={state.essence < st.cost} onClick={() => onBuy(a.id)}>
                {st.label}
              </button>
            ) : (
              <span className="muted">{st.label}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The shrine at the road's edge: leave Essence for a first gift of one path on the next road. */
function OfferingRow({ state, value, onChange }: { state: GameState; value: PathSource | null; onChange: (p: PathSource | null) => void }) {
  const open: PathSource[] = (['vael', 'gods', 'haros', 'wall'] as const).filter((p) =>
    p === 'haros' ? state.seenScenes.includes('a2-haros') : p === 'wall' ? state.seenScenes.includes('smith-meet') : true,
  );
  return (
    <div className="ability-picker-row offering-row" title="Paid when you set out: a quarter of what the road pays. Only for a path the road offers.">
      <span className="muted">Offering</span>
      <button className={`link ${value === null ? 'chosen' : ''}`} onClick={() => onChange(null)}>
        None
      </button>
      {open.map((p) => (
        <button key={p} className={`link ${value === p ? 'chosen' : ''}`} onClick={() => onChange(p)}>
          {LEAN_NAME[p]}
        </button>
      ))}
    </div>
  );
}

const KEY_HELP: [string, [string, string][]][] = [
  ['Myrrhane', [
    ['↑ ↓', 'choose a road'], ['Enter', 'set out'], ['O', 'change the offering'], ['L', 'the Long Night'], ['D', 'the road of the day'],
    ['C', 'the Constellation'], ['A', 'choose your abilities'], ['B', 'Brennos and the forge'], ['N', 'Nan (later Theia: cleansing)'], ['I', 'Ilias'],
    ['H', 'companions'], ['S', 'the Silence: cleansing'], ['T', "the thief's stall"], ['K', 'the Codex'], ['Esc', 'close a panel'],
  ]],
  ['The Constellation', [['← ↑ → ↓', 'move between stars'], ['Enter / Space', 'light the star'], ['Backspace', 'put it out'], ['Esc / C', 'back to the roads']]],
  ['Fights', [
    ['1-5', 'act (Strike and abilities)'], ['Tab / ← →', 'change the target'], ['Space / Enter / J / F', 'parry'],
    ['1-4', 'choose a gift or a blade to temper'], ['R', 'ask again for a gift'], ['Space / Enter', 'fight on, or go home'], ['W', 'withdraw (the Long Night)'],
  ]],
  ['Scenes and talk', [['Space / Enter', 'go on'], ['1-9', 'answer, or pick a topic'], ['Esc', 'skip a scene, or leave a talk']]],
];

/** Every key in one place. */
function KeysHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex keys-help" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>Keys</h2>
          <button className="link" onClick={onClose}>
            Close <K k="Esc" />
          </button>
        </div>
        {KEY_HELP.map(([title, rows]) => (
          <div key={title} className="keys-group">
            <strong>{title}</strong>
            {rows.map(([k, what]) => (
              <div key={title + k + what} className="keys-row">
                <kbd>{k}</kbd>
                <span>{what}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The first screen: the name, and the way in. */
function TitleScreen({ hasSave, onContinue, onNewGame, onSettings }: { hasSave: boolean; onContinue: () => void; onNewGame: () => void; onSettings: () => void }) {
  useKeys({ Enter: hasSave ? onContinue : onNewGame, Space: hasSave ? onContinue : onNewGame, n: onNewGame, o: onSettings });
  return (
    <div className="title-screen">
      <div className="title-glow" />
      <div className="title-inner">
        <h1>The Two Who Judged</h1>
        <p className="title-tag">Two brothers. One Well. A world gone silent.</p>
        <div className="title-buttons">
          {hasSave && (
            <button className="title-main" onClick={onContinue}>
              Continue <K k="Enter" />
            </button>
          )}
          <button className={hasSave ? '' : 'title-main'} onClick={onNewGame}>
            New game <K k={hasSave ? 'N' : 'Enter'} />
          </button>
          <button className="link" onClick={onSettings}>
            Settings <K k="O" />
          </button>
        </div>
        <p className="title-foot">Best with sound, keyboard or mouse. Progress is saved in this browser.</p>
      </div>
    </div>
  );
}

/** Sound, display, keys and the save. */
function SettingsPanel({
  state,
  muted,
  onMuted,
  keyHints,
  onKeyHints,
  onLineCombat,
  onImport,
  onReplayPrologue,
  onReset,
  onClose,
}: {
  state: GameState;
  muted: boolean;
  onMuted: (m: boolean) => void;
  keyHints: boolean;
  onKeyHints: (on: boolean) => void;
  onLineCombat: (on: boolean) => void;
  onImport: (s: GameState) => void;
  onReplayPrologue: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [vol, setVol] = useState(() => ({ music: getVolume('music'), voice: getVolume('voice'), sfx: getVolume('sfx') }));
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [calm, setCalmState] = useState(isCalm());
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const slider = (kind: VolumeKind, label: string) => (
    <label className="settings-row">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(vol[kind] * 100)}
        onChange={(e) => {
          const v = Number(e.target.value) / 100;
          setVolume(kind, v);
          setVol((o) => ({ ...o, [kind]: v }));
        }}
        onPointerUp={() => kind === 'sfx' && sfx('ui-click', 0.7)}
      />
      <span className="muted">{Math.round(vol[kind] * 100)}</span>
    </label>
  );
  const copyCode = async () => {
    const c = exportSave(state);
    try {
      await navigator.clipboard.writeText(c);
      setNote('Save code copied. Keep it somewhere safe.');
    } catch {
      setCode(c);
      setNote('Copy the code below and keep it somewhere safe.');
    }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportSave(state)], { type: 'text/plain' }));
    a.download = 'the-two-who-judged.save';
    a.click();
  };
  const load = (text: string) => {
    const next = importSave(text);
    if (!next) return setNote('That is not a save of this game.');
    if (!confirm('Load this save? The progress here will be replaced.')) return;
    onImport(next);
  };
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex settings" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>Settings</h2>
          <button className="link" onClick={onClose}>
            Close <K k="Esc" />
          </button>
        </div>
        <h3>Sound</h3>
        <label className="settings-row">
          <span>Sound on</span>
          <input type="checkbox" checked={!muted} onChange={(e) => onMuted(!e.target.checked)} />
        </label>
        {slider('music', 'Music and ambience')}
        {slider('voice', 'Voices')}
        {slider('sfx', 'Effects')}
        <h3>Display and keys</h3>
        <label className="settings-row">
          <span>Full screen</span>
          <input
            type="checkbox"
            checked={full}
            onChange={(e) => void (e.target.checked ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.())?.catch(() => {})}
          />
        </label>
        <label className="settings-row">
          <span>Reduce flashes and shake</span>
          <input type="checkbox" checked={calm} onChange={(e) => (setCalm(e.target.checked), setCalmState(e.target.checked))} />
        </label>
        <label className="settings-row">
          <span>Key hints on buttons</span>
          <input type="checkbox" checked={keyHints} onChange={(e) => onKeyHints(e.target.checked)} />
        </label>
        <h3>Combat</h3>
        <label className="settings-row">
          <span>Classic combat: the old fights (one move a round, a fixed ability bar), in place of the line</span>
          <input type="checkbox" checked={state.lineCombat === false} onChange={(e) => onLineCombat(!e.target.checked)} />
        </label>
        <h3>Your save</h3>
        <p className="muted">Progress lives in this browser. Clearing its data erases it: keep a copy.</p>
        <div className="settings-buttons">
          <button onClick={copyCode}>Copy save code</button>
          <button onClick={download}>Download save file</button>
          <label className="file-button">
            Load a save file
            <input type="file" accept=".save,.txt" onChange={(e) => void e.target.files?.[0]?.text().then(load)} />
          </label>
        </div>
        <textarea
          className="save-code"
          placeholder="…or paste a save code here"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={3}
        />
        <div className="settings-buttons">
          <button disabled={!code.trim()} onClick={() => load(code)}>
            Load this code
          </button>
          {note && <span className="muted">{note}</span>}
        </div>
        <h3>Story</h3>
        <div className="settings-buttons">
          <button onClick={onReplayPrologue}>Replay the prologue</button>
          <button className="danger" onClick={onReset}>
            Erase all progress
          </button>
        </div>
      </div>
    </div>
  );
}

/** The end of a road, in numbers: how far, how hard, and what it paid. */
function RunSummary({ state, exp, tally }: { state: GameState; exp: Expedition; tally: ExpeditionViewProps['tally'] }) {
  const zone = getZone(exp.zoneId);
  const out = finishExpedition(state, exp, Date.now());
  const won = exp.status === 'won';
  const title = zone.endless ? `The Long Night · ${exp.stageIndex} waves` : won ? `${zone.name} · cleared` : 'Aren falls';
  const parries = tally.perfect + tally.guard + tally.missed + tally.misread;
  const rows: [string, string][] = [
    ['Stages', zone.endless ? `${exp.stageIndex}` : `${won ? zone.stages.length : exp.stageIndex} / ${zone.stages.length}`],
    ['Turns', `${tally.turns}`],
    ['Damage dealt', `${tally.dmg}`],
    ['Best blow', `${tally.best}`],
    ['Parries', parries ? `${tally.perfect} perfect · ${tally.guard} guarded · ${tally.missed + tally.misread} missed` : '—'],
    ['Gifts', `${exp.perkIds.length}`],
    ...(exp.oaths?.length ? [['Oaths', exp.oaths.map((o) => OATHS.find((x) => x.id === o)!.name.replace('Oath of ', '').replace('the ', '')).join(', ')] as [string, string]] : []),
  ];
  return (
    <div className={`run-summary ${won || zone.endless ? 'won' : 'lost'}`}>
      <strong>{title}</strong>
      {rows.map(([k, v]) => (
        <div key={k} className="run-row">
          <span className="muted">{k}</span>
          <span>{v}</span>
        </div>
      ))}
      <div className="run-pay">
        +{out.essence} Essence{out.starlight > 0 ? ` · +${out.starlight} Starlight` : ''}
        {!won && !zone.endless ? ' · the Silence deepens' : ''}
      </div>
    </div>
  );
}

/** Oaths before the road: hardships sworn freely, each paying more Essence. */
function OathsRow({ value, onChange }: { value: OathId[]; onChange: (o: OathId[]) => void }) {
  return (
    <div className="ability-picker-row offering-row" title="Hardships sworn before the road. Each pays +25% Essence. They last until you unswear them.">
      <span className="muted">Oaths</span>
      {OATHS.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            className={`link ${on ? 'chosen' : ''}`}
            title={`${o.name}: ${o.text} (+${Math.round(OATH_ESSENCE * 100)}% Essence)`}
            onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}
          >
            {o.name.replace('Oath of ', '').replace('the ', '')}
          </button>
        );
      })}
      {value.length > 0 && <span className="muted">+{Math.round(OATH_ESSENCE * 100 * value.length)}% Essence</span>}
    </div>
  );
}

/** The healer at the fire (Nan, then Theia): one step at a time, or all at once for the same price. */
function CleansePanel({ state, onCleanse, onClose }: { state: GameState; onCleanse: (steps: number) => void; onClose: () => void }) {
  const n = silenceOf(state);
  const who = state.seenScenes.includes('a2-catastrophe') ? 'Theia' : 'Nan';
  const EFFECT = ['', 'Nothing yet but a look and a warning.', '-10% Max HP.', '-10% Max HP; gifts come two at a time; companions fall silent.', '-20% Max HP; Resolve starts each stage at 0; no one at the fire speaks.', 'Hollow: -30% Max HP, +50% Power; only Steel and Haros give gifts; Aren is silent.'];
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex armory cleanse" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>{who} burns the herbs</h2>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="muted">
          {Math.floor(state.essence)} Essence · each step carried also pays +10% Essence. Every cleansing makes the next one dearer.
        </div>
        <div className="silence-steps">
          {Array.from({ length: SILENCE_MAX }, (_, i) => (
            <div key={i} className={`silence-step ${i < n ? 'on' : ''}`}>
              <strong>{STEP_NAMES[i + 1]}</strong>
              <span>{EFFECT[i + 1]}</span>
            </div>
          ))}
        </div>
        {n > 0 ? (
          <div className="cleanse-actions">
            <button disabled={state.essence < cleanseCost(state, 1)} onClick={() => onCleanse(1)}>
              Cleanse one step · {cleanseCost(state, 1)}
            </button>
            {n > 1 && (
              <button disabled={state.essence < cleanseCost(state, n)} onClick={() => onCleanse(n)}>
                Cleanse all {n} · {cleanseCost(state, n)}
              </button>
            )}
          </div>
        ) : (
          <div className="star-moral light">Nothing to cleanse. Aren is himself.</div>
        )}
      </div>
    </div>
  );
}

/** Debug: frames per second and the longest frame of the last five seconds. */
function FrameMeter() {
  const [shown, setShown] = useState({ fps: 0, worst: 0 });
  useEffect(() => {
    let frames = 0;
    let worst = 0;
    let last = performance.now();
    let since = last;
    const recent: [number, number][] = [];
    let raf = 0;
    const tick = (now: number) => {
      const gap = now - last;
      last = now;
      frames++;
      recent.push([now, gap]);
      while (recent.length && recent[0][0] < now - 5000) recent.shift();
      if (now - since > 500) {
        worst = Math.max(...recent.map((r) => r[1]));
        setShown({ fps: Math.round((frames * 1000) / (now - since)), worst: Math.round(worst) });
        frames = 0;
        since = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="frame-meter">
      {shown.fps} fps · worst {shown.worst} ms
    </div>
  );
}

/**
 * A Diablo-style orb: living liquid behind glass, in a sculpted frame rendered in
 * Blender (art/scripts/render_orb_frames.py). Life is red, held in the Envoy's gold
 * wings, with Ward as an icy arc on the bezel. Power is the ability's charge,
 * violet, bound in the Chained One's iron; click it when it is full.
 * The orb reacts: a white flash when hit, a green shimmer when healed, a red
 * heartbeat when life runs low, a violet pulse when the ability is ready.
 */
function Orb({
  kind,
  fill,
  ring = 0,
  label,
  sub,
  icon,
  ready,
  onClick,
  title,
}: {
  kind: 'life' | 'power';
  fill: number;
  ring?: number;
  label: string;
  sub?: string;
  icon?: string;
  ready?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const f = Math.max(0, Math.min(1, fill));
  // the hole in the frame image is a circle of radius 150 in a 512 box
  const R = 150;
  const top = 256 - R + (1 - f) * 2 * R; // y of the liquid's surface
  const prev = useRef(f);
  const [pulse, setPulse] = useState<'' | 'hit' | 'heal'>('');
  useEffect(() => {
    if (kind === 'life' && Math.abs(f - prev.current) > 0.004) {
      setPulse(f < prev.current ? 'hit' : 'heal');
      const t = setTimeout(() => setPulse(''), 420);
      prev.current = f;
      return () => clearTimeout(t);
    }
    prev.current = f;
  }, [f, kind]);
  const low = kind === 'life' && f > 0 && f < 0.3;
  const circ = 2 * Math.PI * (R + 14);
  const id = `orb-${kind}`;
  return (
    <div
      className={`orb orb-${kind} ${ready ? 'ready' : ''} ${onClick ? 'clickable' : ''} ${pulse} ${low ? 'low' : ''}`}
      onClick={onClick}
      title={title}
    >
      <svg viewBox="0 0 512 512" className="orb-svg">
        <defs>
          <clipPath id={`${id}-clip`}>
            <circle cx="256" cy="256" r={R} />
          </clipPath>
          <linearGradient id={`${id}-liquid`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={kind === 'life' ? '#e0402c' : '#9a6ae8'} />
            <stop offset="45%" stopColor={kind === 'life' ? '#8a0c08' : '#4a24a0'} />
            <stop offset="100%" stopColor={kind === 'life' ? '#2a0202' : '#140838'} />
          </linearGradient>
          <radialGradient id={`${id}-shade`} cx="50%" cy="50%" r="50%">
            <stop offset="70%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.75" />
          </radialGradient>
          <radialGradient id={`${id}-shine`} cx="38%" cy="28%" r="42%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <filter id={`${id}-glow`}>
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        {/* the empty glass */}
        <circle cx="256" cy="256" r={R} fill="#0a0608" />
        <g clipPath={`url(#${id}-clip)`}>
          <g className="orb-liquid" style={{ transform: `translateY(${top}px)` }}>
            <path
              className="orb-wave"
              d="M-300 0 Q -250 -10 -200 0 T -100 0 T 0 0 T 100 0 T 200 0 T 300 0 T 400 0 T 500 0 T 600 0 T 700 0 T 800 0 V 520 H -300 Z"
              fill={`url(#${id}-liquid)`}
            />
            {/* slow currents: soft bright patches drifting (cheap, moved on the GPU) */}
            <ellipse className="orb-current a" cx="200" cy="120" rx="90" ry="40" fill={kind === 'life' ? '#ff6a4a' : '#b090ff'} opacity="0.22" />
            <ellipse className="orb-current b" cx="320" cy="200" rx="70" ry="30" fill={kind === 'life' ? '#ff8a60' : '#c8a8ff'} opacity="0.16" />
            {/* the bright line where the liquid meets the air */}
            <path className="orb-wave" d="M-300 0 Q -250 -10 -200 0 T -100 0 T 0 0 T 100 0 T 200 0 T 300 0 T 400 0 T 500 0 T 600 0 T 700 0 T 800 0" fill="none" stroke={kind === 'life' ? '#ff9a80' : '#d8c0ff'} strokeWidth="3" opacity="0.7" />
            {/* bubbles rising */}
            {[0, 1, 2, 3, 4].map((i) => (
              <circle key={i} className="orb-bubble" cx={190 + i * 32} cy={260} r={3 + (i % 3)} style={{ animationDelay: `${i * 0.9}s` }} />
            ))}
          </g>
          <circle cx="256" cy="256" r={R} fill={`url(#${id}-shade)`} />
          <circle className="orb-flash" cx="256" cy="256" r={R} />
        </g>
        {/* the glass: a curved highlight and a thin reflection along the bottom */}
        <ellipse cx="220" cy="190" rx="105" ry="80" fill={`url(#${id}-shine)`} />
        <path d={`M ${256 - R * 0.7} ${256 + R * 0.62} Q 256 ${256 + R * 0.92} ${256 + R * 0.7} ${256 + R * 0.62}`} stroke="#fff" strokeOpacity="0.18" strokeWidth="5" fill="none" />
      </svg>
      <span className="orb-aura" />
      <img className="orb-frame" src={`${import.meta.env.BASE_URL}ui/orb-${kind}.png`} alt="" draggable={false} />
      {kind === 'life' && ring > 0 && (
        <svg viewBox="0 0 512 512" className="orb-svg orb-over">
          <circle cx="256" cy="256" r={R + 14} className="orb-ward-glow" strokeDasharray={`${ring * circ} ${circ}`} transform="rotate(-90 256 256)" filter={`url(#${id}-glow)`} />
          <circle cx="256" cy="256" r={R + 14} className="orb-ward" strokeDasharray={`${ring * circ} ${circ}`} transform="rotate(-90 256 256)" />
        </svg>
      )}
      {icon && (
        <span className="orb-icon">
          <GameIcon id={icon} />
        </span>
      )}
      <span className="orb-label">{label}</span>
      {sub && <span className="orb-sub">{sub}</span>}
    </div>
  );
}

/** A Hades-style gift card for the offer overlay. */
function GiftCard({
  perk,
  index,
  state,
  onPick,
  level = 0,
  kind,
  line = false,
}: {
  /** In a line fight: show what the gift does there. */
  line?: boolean;
  perk: Perk;
  index: number;
  state?: 'picked' | 'dimmed';
  onPick: () => void;
  /** Levels already carried (0 = new). */
  level?: number;
  kind?: 'blessed' | 'cursed';
}) {
  const gain = kind === 'cursed' ? 3 : kind === 'blessed' ? 2 : 1;
  const to = Math.min(MAX_GIFT_LEVEL, level + gain);
  return (
    <button className={`gift-card perk-${perk.source} ${state ?? ''} ${kind ?? ''}`} style={{ animationDelay: `${index * 110}ms` }} onClick={onPick}>
      {kind && <span className={`gift-ribbon ${kind}`}>{kind === 'blessed' ? 'Blessed' : 'Cursed'}</span>}
      <K k={String(index + 1)} />
      <span className="gift-card-icon">{ICONS[perk.id] ? <GameIcon id={perk.id} /> : <Sigil source={perk.source} />}</span>
      <strong>{perk.name}</strong>
      <span className="perk-source">
        {SOURCE_LABEL[perk.source]}
        {(level > 0 || gain > 1) && ` · level ${to}`}
      </span>
      {level > 0 && <span className="gift-level-note">Already carried: its effect grows by half.</span>}
      {kind === 'blessed' && <span className="gift-level-note">Comes at two levels at once.</span>}
      {kind === 'cursed' && <span className="perk-drawback">Comes at three levels, and Aren loses 15% Max HP for the rest of the road.</span>}
      <span className="gift-card-desc">{line && perk.lineDescription ? perk.lineDescription : perk.description}</span>
      {perk.drawback && <span className="perk-drawback">Cost: {perk.drawback}</span>}
      <em className="gift-card-flavor">"{perk.flavor}"</em>
      {perk.warning && <span className="warning">{perk.warning}</span>}
    </button>
  );
}


/**
 * The loadout: every ability, by branch, with what it takes to unlock it. Up to four
 * are carried into fights (Strike always is); click to carry or set down.
 */
/** In the hub: who walks with Aren, with a way to change it. */
function CompanionCard({ state, news, onOpen }: { state: GameState; news: boolean; onOpen: () => void }) {
  const m = activeMerc(state);
  const anyone = MERCS.some((x) => isMercAvailable(state, x));
  if (!anyone) return null;
  return (
    <div className={`companion-card ${m ? '' : 'alone'}`}>
      <span className="muted">Beside you</span>
      {m ? (
        <span className="companion-chip" title={m.description}>
          <strong>{m.name.split(',')[0]}</strong> <span className="muted">· {m.role}</span>
        </span>
      ) : (
        <span className="companion-chip empty">No one walks with you</span>
      )}
      <button className={`link ${news ? 'has-news' : ''}`} data-tut="companions" onClick={onOpen}>
        {m ? 'Change' : state.mercs.owned.length ? 'Bring someone' : 'Hire'}
      </button>
    </div>
  );
}

/** Line fights carry a deck of up to eight; the classic fights a bar of four. */
const slotsFor = (state: GameState) => (isLineFight(state) ? DECK_SIZE : LOADOUT_SLOTS);

/** In the hub: the carried abilities on one line, and a button to change them. */
function AbilityPicker({ state, onChange, open, setOpen }: { state: GameState; onChange: (s: GameState) => void; open: boolean; setOpen: (o: boolean) => void }) {
  const kit = abilityKit(state, slotsFor(state));
  return (
    <div className="ability-picker">
      <div className="ability-picker-row">
        <span className="muted">{isLineFight(state) ? 'Your deck' : 'In battle'}</span>
        {kit.map((a) => (
          <span key={a.id} className="loadout-chip" title={`${a.name}: ${a.description}`}>
            <GameIcon id={a.id} className="ability-icon" />
            {a.name}
          </span>
        ))}
        <button className="link" onClick={() => setOpen(true)}>
          Change <K k="A" />
        </button>
      </div>
      {open && (
        <div className="codex-backdrop" onClick={() => setOpen(false)}>
          <div className="codex armory loadout-panel" onClick={(e) => e.stopPropagation()}>
            <div className="codex-head">
              <h2>{isLineFight(state) ? 'Your deck' : 'Abilities'}</h2>
              <button className="link" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <LoadoutGrid state={state} onChange={onChange} />
          </div>
        </div>
      )}
    </div>
  );
}

const TREE_LOOK: Record<string, { name: string; who: string }> = {
  core: { name: "Aren's own", who: 'the wall' },
  radiance: { name: 'Radiance', who: 'the Envoy' },
  burden: { name: 'Burden', who: 'the Chained One' },
  prayer: { name: 'Prayer', who: 'the forgotten gods' },
  steel: { name: 'Steel', who: 'Brennos' },
};
const TIER_LABEL = ['', '2 stars', '3 stars', '4 stars', 'Keystone'];

/**
 * The loadout: four sockets above, the trees below, each a little path of four
 * sigils joined like the stars. Click a sigil to carry it; click a socket to set it down.
 */
function LoadoutGrid({ state, onChange }: { state: GameState; onChange: (s: GameState) => void }) {
  const slots = slotsFor(state);
  const kit = abilityKit(state, slots);
  const carried = kit.map((a) => a.id);
  const [shown, setShown] = useState<AbilityId>(kit[0]?.id ?? 'steady-strike');
  const current = getAbility(shown);
  const setLoadout = (ids: AbilityId[]) => ids.length && onChange({ ...state, loadout: ids });
  const toggle = (id: AbilityId) => {
    setShown(id);
    if (!isAbilityUnlocked(state, id)) return;
    if (carried.includes(id)) setLoadout(carried.filter((x) => x !== id));
    else if (carried.length < slots) setLoadout([...carried, id]);
  };
  const reason = lockReason(state, current.id);
  const masteryOf = (br: string) => 1 + MASTERY_PER_STAR * STARS.filter((x) => x.branch === br && state.stars.includes(x.id)).length;
  const treeMastered = (br: string) => br !== 'core' && STARS.filter((x) => x.branch === br).every((x) => state.stars.includes(x.id));
  return (
    <div className="loadout">
      {isLineFight(state) && (
        <p className="muted deck-note">
          Only these come into a fight; each round you draw 3 of them. A small deck brings your favourites back often; a big one has more answers but
          less certainty. Strike and Shove are always there.
        </p>
      )}
      <div className="sockets">
        {Array.from({ length: slots }, (_, i) => {
          const a = kit[i];
          return a ? (
            <button key={i} className={`socket filled tree-${a.branch}`} onClick={() => setLoadout(carried.filter((x) => x !== a.id))} onMouseEnter={() => setShown(a.id)} title="Set it down">
              <span className="socket-ring">
                <GameIcon id={a.id} />
              </span>
              <strong>{a.name}</strong>
              <small>
                {a.cost} Resolve{a.cooldown ? ` · ${a.cooldown}t` : ''}
              </small>
            </button>
          ) : (
            <div key={i} className="socket empty">
              <span className="socket-ring" />
              <small>empty</small>
            </div>
          );
        })}
      </div>
      <div className="trees">
        {(['core', 'radiance', 'burden', 'prayer', 'steel'] as const).map((br) => {
          const list = ABILITIES.filter((a) => a.branch === br);
          const hidden = br !== 'core' && !isBranchOpen(state, br);
          return (
            <div key={br} className={`tree tree-${br} ${hidden ? 'hidden' : ''}`}>
              <div className="tree-head">
                <strong>{hidden ? '???' : TREE_LOOK[br].name}</strong>
                <small>
                  {hidden ? 'not yet' : br === 'core' ? TREE_LOOK[br].who : treeMastered(br) ? `★ mastered · +${Math.round((masteryOf(br) - 1) * 100)}%` : `mastery +${Math.round((masteryOf(br) - 1) * 100)}%`}
                </small>
              </div>
              <div className="tree-path">
                {list.map((a) => {
                  const open = isAbilityUnlocked(state, a.id);
                  return (
                    <div key={a.id} className={`lo-sigil ${open ? 'open' : 'locked'} ${carried.includes(a.id) ? 'carried' : ''} ${a.id === shown ? 'shown' : ''} ${a.tier === 4 ? 'capstone' : ''}`}>
                      <button onClick={() => toggle(a.id)} onMouseEnter={() => setShown(a.id)} disabled={hidden} aria-label={a.name}>
                        {hidden ? <span className="lo-sigil-q">?</span> : <GameIcon id={a.id} />}
                      </button>
                      <span className="lo-sigil-name">{hidden ? '' : a.name}</span>
                      {!hidden && br !== 'core' && <span className="lo-sigil-tier">{TIER_LABEL[a.tier]}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className={`ability-card tree-${current.branch}`}>
        <div className="ability-card-head">
          <strong>{current.name}</strong>
          <span className="muted">
            {current.cost} Resolve{current.cooldown ? ` · then ${current.cooldown} rounds` : ''}
          </span>
        </div>
        <div>{isLineFight(state) && current.lineDescription ? current.lineDescription : current.description}</div>
        {current.masteredText && (
          <div className={treeMastered(current.branch) ? 'ability-mastered' : 'ability-hint muted'}>
            {treeMastered(current.branch) ? current.masteredText : `Light every star of this tree: ${current.masteredText.replace(/^Mastered: /, '')}`}
          </div>
        )}
        <div className="flavor">{current.flavor}</div>
        {reason && <div className="ability-hint muted">Locked: {reason}</div>}
      </div>
    </div>
  );
}

/** The light behind each road's door. */
const DOOR_LIGHT: Record<string, string> = {
  'myrrhane-outskirts': '#ffe2a8',
  'road-east': '#ffd08a',
  'ur-sakkar': '#e8b070',
  ashes: '#ff7a4a',
  'keepers-hollow': '#9fb8ff',
  'shining-road': '#ffe680',
  'sweepers-sermon': '#c9a0ff',
  'gilded-village': '#ffd34a',
  'under-seal': '#b88cff',
  'wells-stair': '#7ab0d8',
  descent: '#8ad0ff',
  'last-keepers': '#ff9a6a',
  'the-gate': '#fff4e0',
};

/**
 * Setting out: a door in an old stone arch. Hovered, it eases open and the road's
 * light spills out around a robed figure standing before it; clicked, it swings wide.
 */
function ZoneDoor({ zoneId, locked, disabled, onEnter }: { zoneId: string; locked: boolean; disabled: boolean; onEnter: () => void }) {
  const [opening, setOpening] = useState(false);
  const off = locked || disabled;
  return (
    <button
      className={`zone-door ${locked ? 'locked' : ''} ${disabled ? 'disabled' : ''} ${opening ? 'opening' : ''}`}
      style={{ ['--door-light' as string]: DOOR_LIGHT[zoneId] ?? '#ffe2a8' }}
      disabled={off || opening}
      aria-label="Set out"
      title={locked ? 'Locked' : 'Set out'}
      onClick={() => {
        setOpening(true);
        sfx('zone-unlock', 0.35);
        setTimeout(() => {
          setOpening(false);
          onEnter();
        }, 520);
      }}
    >
      <span className="door-arch">
        <span className="door-light" />
        <span className="door-leaf left" />
        <span className="door-leaf right" />
        <svg className="door-figure" viewBox="0 0 20 30" aria-hidden="true">
          <path d="M10 2c2 0 3.2 1.6 3.2 3.6 0 1.2-.5 2.2-1.3 2.9 2.6.9 4.2 3.4 4.6 7l1.5 14.5H2l1.5-14.5c.4-3.6 2-6.1 4.6-7-.8-.7-1.3-1.7-1.3-2.9C6.8 3.6 8 2 10 2z" />
        </svg>
        {locked && (
          <svg className="door-chains" viewBox="0 0 40 52" aria-hidden="true">
            <path d="M6 14 L34 46 M34 14 L6 46" />
          </svg>
        )}
      </span>
    </button>
  );
}

/** A game-icons.net glyph for a gift or ability, tinted by its path. */
function GameIcon({ id, className = '' }: { id: string; className?: string }) {
  const paths = ICONS[id];
  if (!paths) return null;
  return (
    <svg viewBox="0 0 512 512" className={`game-icon ${className}`} aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/** Small emblem for each gift source. */
function Sigil({ source }: { source: Perk['source'] }) {
  if (source === 'vael') {
    return (
      <svg viewBox="0 0 40 40" className="sigil">
        {Array.from({ length: 8 }, (_, i) => (
          <line key={i} x1="20" y1="20" x2={20 + 17 * Math.cos((i * Math.PI) / 4)} y2={20 + 17 * Math.sin((i * Math.PI) / 4)} />
        ))}
        <circle cx="20" cy="20" r="7" />
        <circle cx="20" cy="20" r="2.5" className="sigil-core" />
      </svg>
    );
  }
  if (source === 'wall') {
    // a round shield with a sword behind it
    return (
      <svg viewBox="0 0 40 40" className="sigil">
        <line x1="8" y1="32" x2="32" y2="8" />
        <circle cx="20" cy="20" r="10" />
        <circle cx="20" cy="20" r="2.5" className="sigil-core" />
      </svg>
    );
  }
  if (source === 'duo') {
    return (
      <svg viewBox="0 0 40 40" className="sigil">
        <circle cx="15" cy="20" r="8" />
        <rect x="19" y="14" width="16" height="12" rx="6" />
        <circle cx="15" cy="20" r="2.5" className="sigil-core" />
      </svg>
    );
  }
  if (source === 'haros') {
    return (
      <svg viewBox="0 0 40 40" className="sigil">
        <rect x="5" y="13" width="18" height="12" rx="6" />
        <rect x="17" y="15" width="18" height="12" rx="6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className="sigil">
      <rect x="11" y="8" width="18" height="4" />
      <line x1="15" y1="12" x2="15" y2="31" />
      <line x1="20" y1="12" x2="20" y2="24" />
      <line x1="25" y1="12" x2="25" y2="31" />
      <rect x="9" y="31" width="22" height="3" />
    </svg>
  );
}



const PATH_NAME: Record<'vael' | 'haros' | 'gods', string> = { vael: 'Radiance', haros: 'Burden', gods: 'Prayer' };

/** A stat line whose term explains itself on hover. */
function Term({ term, children, className }: { term: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`term ${className ?? ''}`} title={glossaryText(term)}>
      {children}
    </div>
  );
}

function StatsBlock({ state, perkIds }: { state: GameState; perkIds: string[] }) {
  const { stats: s, counts, paths } = buildHero(state, perkIds);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="stats">
      <h3>Aren</h3>
      <Term term="Max HP">Max HP {s.maxHp}</Term>
      <Term term="Power">Power {s.power.toFixed(1)}</Term>
      <Term term="Crit">
        Crit {pct(s.critChance)} × {s.critMultiplier.toFixed(2)}
      </Term>
      <Term term={s.ward > 0 ? 'Ward' : 'Armor'}>
        Armor {s.armor}
        {s.ward > 0 ? ` · Ward ${s.ward}` : ''}
      </Term>
      {paths.radiance && (
        <Term term="Radiance" className="stat-path rad">
          Judgment at {s.radianceThreshold} marks · {s.judgmentMultiplier.toFixed(1)}× Power
        </Term>
      )}
      {paths.burden && (
        <Term term="Burden" className="stat-path bur">
          Burden cap {s.burdenCap} · {pct(s.burdenReduction)} each
        </Term>
      )}
      {paths.prayer && (
        <Term term="Prayer" className="stat-path pra">
          Prayer every {s.prayerInterval} rounds · heals {pct(s.prayerHeal * s.prayerPotency)}
        </Term>
      )}
      {(['vael', 'haros', 'gods'] as const)
        .filter((p) => counts[p] >= 2)
        .map((p) => (
          <div key={p} className={`stat-bonus ${p}`}>
            {PATH_NAME[p]} {counts[p] >= 3 ? 'III' : 'II'}: {PATH_BONUS_TEXT[p][counts[p] >= 3 ? 1 : 0]}
          </div>
        ))}
    </div>
  );
}

interface Talk {
  speaker: Topic['speaker'];
  phase: 'menu' | 'speaking' | 'choice';
  topic?: Topic;
}

/** Conversation menu for Nan or Ilias: topics unlock with the story; unheard ones are marked. */
function TalkPanel({
  talk,
  state,
  seenScenes,
  onTopic,
  onChoice,
  onClose,
  extra,
}: {
  extra?: import('react').ReactNode;
  talk: Talk;
  state: GameState;
  seenScenes: string[];
  onTopic: (t: Topic) => void;
  onChoice: (t: Topic, c: TopicChoice) => void;
  onClose: () => void;
}) {
  const topics = openTopics(state, talk.speaker);
  // keys: 1-9 pick a topic or an answer, Esc leaves
  const pickN = (i: number) => () => {
    if (talk.phase === 'menu' && topics[i]) onTopic(topics[i]);
    else if (talk.phase === 'choice' && talk.topic?.choice?.[i]) onChoice(talk.topic, talk.topic.choice[i]);
  };
  useKeys({ Escape: onClose, ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [String(n), pickN(n - 1)])) });
  return (
    <div className={`talk talk-${talk.speaker.toLowerCase()}`}>
      <div className="talk-head">
        <strong>{displayName(talk.speaker, seenScenes)}</strong>
        <button className="link" onClick={onClose}>
          Leave <K k="Esc" />
        </button>
      </div>
      {talk.phase === 'menu' &&
        topics.map((t) => (
          <button key={t.id} className="talk-topic" onClick={() => onTopic(t)}>
            <K k={String(topics.indexOf(t) + 1)} />
            {!state.heardTopics.includes(t.id) && <span className="talk-new">●</span>}
            {t.prompt}
          </button>
        ))}
      {talk.phase === 'menu' && extra}
      {talk.phase === 'speaking' && <div className="muted talk-wait">…</div>}
      {talk.phase === 'choice' &&
        talk.topic?.choice?.map((c, i) => (
          <button key={c.id} className="talk-topic talk-answer" onClick={() => onChoice(talk.topic!, c)}>
            <K k={String(i + 1)} />
            {c.label}
          </button>
        ))}
    </div>
  );
}

/** The Codex: every game term in one place. */
const ICON_AUTHOR_NAMES: Record<string, string> = { lorc: 'Lorc', delapouite: 'Delapouite', skoll: 'Skoll', andymeneely: 'Andy Meneely' };

/** How each trait shows itself in a fight: what the bestiary teaches. */
const TRAIT_TELL: Record<string, string> = {
  brute: 'Gathers strength every other turn, then strikes heavy (a red glow). Hold the key through the wind-up and let go as the ring closes.',
  swarm: 'Quick: bites twice in one go. Two rings, two presses.',
  hollow: 'Reaches for you every third turn. Press again and again to break the grab, or it lands harder.',
  zealot: 'From behind the line, chants and heals the one in front (a pale light). Kill it first, or drag it forward.',
  cult: 'Often stops its wind-up half-way to catch the hasty. Wait for the ring to move again.',
  relentless: 'Hits harder the longer the fight goes on.',
  boss: 'Every third blow is heavy, and some are violet: those cannot be parried at all. Do not press.',
};

/** The enemies Aren has met: everyone in the stages he has reached. */
function metEnemies(state: GameState): string[] {
  const met = new Set<string>();
  for (const z of ZONES) {
    const reached = state.clearedZones.includes(z.id) ? z.stages.length : (state.stagesCleared?.[z.id] ?? 0) + (state.stagesCleared?.[z.id] ? 1 : 0);
    for (const stage of z.stages.slice(0, z.endless ? 0 : reached)) for (const id of stage) met.add(id);
  }
  return ENEMIES.filter((e) => met.has(e.id)).map((e) => e.id);
}

function Codex({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [tab, setTab] = useState<'terms' | 'bestiary'>('terms');
  const met = metEnemies(state);
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>Codex</h2>
          <span className="codex-tabs">
            <button className={`link ${tab === 'terms' ? 'chosen' : ''}`} onClick={() => setTab('terms')}>
              Terms
            </button>
            <button className={`link ${tab === 'bestiary' ? 'chosen' : ''}`} onClick={() => setTab('bestiary')}>
              Bestiary · {met.length}/{ENEMIES.length}
            </button>
          </span>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
        {tab === 'bestiary' && (
          <>
            {met.length === 0 && <p className="muted">Nothing met yet. Whatever Aren faces on the roads is written down here.</p>}
            {met.map((id) => {
              const e = getEnemy(id);
              const tells = e.tags.filter((t) => TRAIT_TELL[t]);
              return (
                <div key={id} className="codex-entry beast">
                  <strong>
                    {e.name} {e.tags.includes('boss') && <span className="beast-boss">boss</span>}
                  </strong>
                  {e.armor ? <span className="muted">Armored: every blow loses {e.armor} against it (light from above goes through).</span> : null}
                  {tells.length === 0 && <span className="beast-tell">Fights plainly: watch the wind-up and meet the blow as the ring closes.</span>}
                  {tells.map((t) => (
                    <span key={t} className="beast-tell">
                      {TRAIT_TELL[t]}
                    </span>
                  ))}
                  {e.deathLine && <em className="beast-line">"{e.deathLine}"</em>}
                </div>
              );
            })}
            {ENEMIES.length > met.length && <p className="muted">{ENEMIES.length - met.length} more wait further down the roads.</p>}
          </>
        )}
        {tab === 'terms' && GLOSSARY.map((g) => (
          <div key={g.term} className="codex-entry">
            <strong>{g.term}</strong>
            <span>{g.text}</span>
          </div>
        ))}
        <div className="codex-entry credits">
          <strong>Credits</strong>
          <span>
            Icons by {ICON_AUTHORS.map((a) => ICON_AUTHOR_NAMES[a] ?? a).join(', ')} from{' '}
            <a href="https://game-icons.net" target="_blank" rel="noreferrer">
              game-icons.net
            </a>
            , under{' '}
            <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
              CC BY 3.0
            </a>
            . Voices, sound and music made with ElevenLabs.
          </span>
        </div>
      </div>
    </div>
  );
}

