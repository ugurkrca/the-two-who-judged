// Combat strip: a procedurally drawn silhouette scene rendered with PixiJS.
// It knows nothing about game rules; App calls its imperative API in time with
// the same combat events that drive the sounds. This strip is also what the
// desktop "strip mode" will show later.

import { flashScale, shakeScale } from './calm';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { BitmapFont, BitmapText, Container, Graphics, Text, type Application } from 'pixi.js';
import 'pixi.js/prepare';
import { AdjustmentFilter } from 'pixi-filters';
import { GlowFilter } from 'pixi-filters';
import { getEnemy, getZone } from '../sim/content';
import type { AbilityId } from '../sim/types';
import { ENEMY_TONE, HERO_COLORS, drawDog, drawEnemy, drawHero, drawHesper, drawPerson, drawVael, easeInOut, easeOut, enemyKind, lerp, mixColor, seeded, type Particle, type Tween } from './pixiKit';
import { acquireApp, releaseApp, softBlur, softGlow, type Lease } from './pixiKit';
import { COMPANION_ANIMS, FOE_ANIMS, FigureAnimator, HeroAnimator, loadAren, loadSheets, type CompanionAnim, type FoeAnim } from './heroSprite';

let numbersFont = false;
/** One bitmap font for every floating number and word, so a hit never builds a texture. */
function ensureNumbersFont() {
  if (numbersFont) return;
  BitmapFont.install({
    name: 'Strike',
    style: {
      fontFamily: 'Georgia, serif',
      fontSize: 48,
      fontWeight: 'bold',
      fill: 0xffffff,
      stroke: { color: 0x0a0604, width: 7 },
      dropShadow: { color: 0x000000, alpha: 0.7, blur: 4, distance: 3, angle: Math.PI / 2 },
    },
    chars: [['a', 'z'], ['A', 'Z'], ['0', '9'], ' !+-.,:'],
    resolution: 1,
  });
  numbersFont = true;
}

/** The world is composed as a 1100x240 strip... */
export const STAGE_W = 1100;
export const STAGE_H = 240;
/** ...and seen through a camera on a larger canvas, zoomed in on the fight. */
export const CANVAS_W = 1280;
export const CANVAS_H = 640;
/** The stretch of the strip the fight happens in: from the companion to the last enemy. */
const FOCUS_X = 560;
const CAMERA_SCALE = 2;
/** How much world-space sky the canvas shows above the strip. */
const SKY_ABOVE = CANVAS_H / CAMERA_SCALE - STAGE_H;
const GROUND_Y = STAGE_H - 34;
/** Aren and his foes stand close, so the camera can come in near. */
const HERO_X = STAGE_W * 0.36;

export type StageMode = 'walk' | 'fight' | 'rest' | 'idle' | 'dead';

export interface CombatStageApi {
  spawn(enemyIds: string[]): void;
  /** marks = Radiance marks on the target after the hit (0 when the path is off). */
  heroStrike(crit: boolean, damage: number, marks: number): void;
  /** burden = Aren's Burden after the hit (0 when the path is off). */
  enemyStrike(damage: number, absorbed: number, burden: number, blocked?: boolean): void;
  enemyDeath(): void;
  /** The enemy (its place in the wave) the next visual beats happen to; null = the front one. */
  focus(slot: number | null): void;
  /** Marks the player's chosen target; null hides the marker. */
  select(slot: number | null): void;
  /** Drag Forward: the enemy at `from` moves to place `to` in the line. */
  drag(from: number, to: number): void;
  /** Line fights: the foes at `i` and `j` trade places. */
  swap(i: number, j: number): void;
  /** Line fights: a foe hurt by another: the one at `from` lunges into it (a slam), or it is jolted (a bump). */
  foeHit(slot: number, damage: number, from?: number): void;
  /** An enemy winds up a blow over `ms`; a glint opens the parry window. */
  windup(slot: number, heavy: boolean, ms: number, glintAt?: number, opts?: { pauseAt?: number; pause?: number; unblockable?: boolean }): void;
  /** A parry landed. */
  parried(): void;
  /** A missed parry: "Too early" / "Too late". */
  parryFeedback(text: string): void;
  /** A boss shrugs off a stun. */
  resist(): void;
  /** A grab: the enemy lunges and holds Aren for `ms`. */
  grab(slot: number, ms: number): void;
  /** Aren struggles in a grab (each press). */
  grabStruggle(): void;
  /** The plates over the enemies' heads (name, HP, intent), by place in the wave; null hides them. */
  plates(info: PlateInfo[] | null): void;
  /** An enemy's HP as a beat lands, so its bar drops with the blow. */
  foeHp(slot: number, hp: number): void;
  /** Resolves once every death on screen has finished playing (at most a few seconds). */
  settled(): Promise<void>;
  heroDeath(): void;
  judgment(damage: number): void;
  unchain(damage: number): void;
  prayer(heal: number, ward: number, smite: number): void;
  zealotHeal(amount: number): void;
  ability(id: string, damage: number): void;
  defense(kind: string, damage: number, heal: number): void;
  merc(damage: number): void;
  /** Aren's HP as a share of max: low values make the edges pulse red. */
  danger(ratio: number): void;
  secondWind(heal: number): void;
  ember(enemyId: string, damage: number, embers: number): void;
  riposte(damage: number): void;
  omen(damage: number, ward: number): void;
}

interface Theme {
  skyTop: number;
  skyBottom: number;
  far: number;
  near: number;
  ground: number;
  accent: number;
  mote: number;
  scenery: 'olive' | 'dunes' | 'ziggurat';
  /** Backlight that rims the silhouettes. */
  rim: number;
  /** Sun or moon on the horizon. */
  celestial: { x: number; y: number; r: number; color: number };
  weather: 'ash' | 'sand' | 'embers';
  /** Color grade over the whole scene: saturation, contrast, warmth (-1 cold .. 1 warm). */
  grade?: { saturation: number; contrast: number; warmth: number };
}

/** A default grade per weather: ash is cold and grey, sand warm, embers hot and contrasty. */
const GRADE_BY_WEATHER: Record<Theme['weather'], NonNullable<Theme['grade']>> = {
  ash: { saturation: 0.8, contrast: 1.1, warmth: -0.3 },
  sand: { saturation: 1.05, contrast: 1.08, warmth: 0.35 },
  embers: { saturation: 1.15, contrast: 1.15, warmth: 0.25 },
};

const THEMES: Record<string, Theme> = {
  siege: {
    skyTop: 0x0c0a14,
    skyBottom: 0x5a3020,
    far: 0x1a1618,
    near: 0x100e10,
    ground: 0x0a0808,
    accent: 0xffb060,
    mote: 0xffc890,
    scenery: 'olive',
    rim: 0xffa050,
    celestial: { x: 0.8, y: 0.3, r: 26, color: 0xdfe6ff },
    weather: 'embers',
  },
  'long-night': {
    skyTop: 0x050408,
    skyBottom: 0x2a1020,
    far: 0x120c14,
    near: 0x0a080c,
    ground: 0x060406,
    accent: 0xd06040,
    mote: 0xe08060,
    scenery: 'olive',
    rim: 0xc05030,
    celestial: { x: 0.85, y: 0.22, r: 10, color: 0xffd8a0 },
    weather: 'embers',
  },
  'siege-ruins': {
    skyTop: 0x140604,
    skyBottom: 0x7a2a10,
    far: 0x241410,
    near: 0x120a08,
    ground: 0x0c0605,
    accent: 0xff8a40,
    mote: 0xffa060,
    scenery: 'olive',
    rim: 0xff7a30,
    celestial: { x: 0.75, y: 0.5, r: 38, color: 0xff6020 },
    weather: 'embers',
  },
  ashes: {
    skyTop: 0x1a0c08,
    skyBottom: 0x8a3818,
    far: 0x2a1a14,
    near: 0x140c0a,
    ground: 0x0e0806,
    accent: 0xff9a50,
    mote: 0xffb070,
    scenery: 'olive',
    rim: 0xff8a40,
    celestial: { x: 0.7, y: 0.6, r: 40, color: 0xff6a30 },
    weather: 'embers',
  },
  'keepers-hollow': {
    skyTop: 0x0a0806,
    skyBottom: 0x2e2418,
    far: 0x1e1812,
    near: 0x0e0b08,
    ground: 0x0a0806,
    accent: 0xe8c890,
    mote: 0xf0d8a8,
    scenery: 'ziggurat',
    rim: 0xffc070,
    celestial: { x: 0.5, y: 0.25, r: 18, color: 0xffd8a0 },
    weather: 'ash',
  },
  'shining-road': {
    skyTop: 0x2a2010,
    skyBottom: 0xf0d080,
    far: 0x8a7040,
    near: 0x3a2e18,
    ground: 0x201808,
    accent: 0xffe08a,
    mote: 0xfff0c0,
    scenery: 'dunes',
    rim: 0xffe8a0,
    celestial: { x: 0.5, y: 0.45, r: 52, color: 0xfff4c8 },
    weather: 'sand',
  },
  'under-seal': {
    skyTop: 0x04040c,
    skyBottom: 0x30205a,
    far: 0x161030,
    near: 0x0a0818,
    ground: 0x06050c,
    accent: 0xc8a0ff,
    mote: 0xd8c0ff,
    scenery: 'ziggurat',
    rim: 0xb090ff,
    celestial: { x: 0.5, y: 0.3, r: 44, color: 0xe0d0ff },
    weather: 'embers',
  },
  descent: {
    skyTop: 0x020204,
    skyBottom: 0x141828,
    far: 0x0c0e16,
    near: 0x06070c,
    ground: 0x040406,
    accent: 0x9fb0d8,
    mote: 0xa8b8e0,
    scenery: 'ziggurat',
    rim: 0xa8b8e0,
    celestial: { x: 0.5, y: 0.12, r: 26, color: 0xc8d8ff },
    weather: 'ash',
  },
  'last-keepers': {
    skyTop: 0x04040c,
    skyBottom: 0x3a1a40,
    far: 0x1a1028,
    near: 0x0c0814,
    ground: 0x06040a,
    accent: 0xd8a0c8,
    mote: 0xe0c0e0,
    scenery: 'ziggurat',
    rim: 0xd890c0,
    celestial: { x: 0.3, y: 0.3, r: 40, color: 0xe8d0ff },
    weather: 'embers',
  },
  'the-gate': {
    skyTop: 0x100408,
    skyBottom: 0x6a2030,
    far: 0x2a0c14,
    near: 0x12060a,
    ground: 0x080304,
    accent: 0xc8d8ff,
    mote: 0xdfe6ff,
    scenery: 'ziggurat',
    rim: 0xc8d8ff,
    celestial: { x: 0.5, y: 0.2, r: 60, color: 0xdfe6ff },
    weather: 'embers',
  },
  'myrrhane-outskirts': {
    skyTop: 0x161b1e,
    skyBottom: 0x8c6a46,
    far: 0x2b2e2a,
    near: 0x151715,
    ground: 0x0d0e0c,
    accent: 0xd8b45a,
    mote: 0xe8d6a8,
    scenery: 'olive',
    rim: 0xf0b860,
    celestial: { x: 0.72, y: 0.7, r: 46, color: 0xffb060 },
    weather: 'ash',
  },
  'road-east': {
    skyTop: 0x2a2430,
    skyBottom: 0xd8bf98,
    far: 0x75665a,
    near: 0x2e2722,
    ground: 0x1b1713,
    accent: 0xf0dcb8,
    mote: 0xfff2dc,
    scenery: 'dunes',
    rim: 0xffe8c0,
    celestial: { x: 0.8, y: 0.55, r: 34, color: 0xfff0d0 },
    weather: 'sand',
  },
  'ur-sakkar': {
    skyTop: 0x04060d,
    skyBottom: 0x223266,
    far: 0x151c36,
    near: 0x0a0d19,
    ground: 0x06070c,
    accent: 0x7f9be0,
    mote: 0x9fb4ff,
    scenery: 'ziggurat',
    rim: 0x8fb0ff,
    celestial: { x: 0.18, y: 0.28, r: 30, color: 0xd8e4ff },
    weather: 'embers',
  },
};
// side roads borrow the look of the place they lie in
THEMES['sweepers-sermon'] = THEMES.ashes;
THEMES['wells-stair'] = THEMES.descent;
THEMES['gilded-village'] = THEMES['shining-road'];

// ---------- silhouettes ----------

function drawSky(theme: Theme): Graphics {
  const g = new Graphics();
  const bands = 48;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    g.rect(0, (GROUND_Y * i) / bands, STAGE_W, GROUND_Y / bands + 1).fill(mixColor(theme.skyTop, theme.skyBottom, t ** 1.6));
  }
  return g;
}

/** One tile of scenery STAGE_W wide; two tiles side by side scroll forever. */
function drawSceneryTile(theme: Theme, layer: 'far' | 'near', seed: number): Graphics {
  const rnd = seeded(seed);
  const g = new Graphics();
  const color = layer === 'far' ? theme.far : theme.near;
  const base = layer === 'far' ? GROUND_Y - 6 : GROUND_Y + 2;
  if (theme.scenery === 'olive') {
    if (layer === 'far') {
      const pts = [0, base];
      for (let x = 0; x <= STAGE_W; x += 60) pts.push(x, base - 18 - rnd() * 26);
      pts.push(STAGE_W, base);
      g.poly(pts).fill(color);
      // a distant temple on the hills
      const tx = 180 + rnd() * 300;
      g.rect(tx, base - 70, 70, 6).fill(color).poly([tx - 4, base - 70, tx + 74, base - 70, tx + 35, base - 86]).fill(color);
      for (let i = 0; i < 6; i++) g.rect(tx + 4 + i * 12, base - 64, 4, 30).fill(color);
    } else {
      for (let x = 30; x < STAGE_W; x += 140 + rnd() * 120) {
        const h = 40 + rnd() * 26;
        g.moveTo(x, base).lineTo(x + 4, base - h).stroke({ width: 5, color });
        g.ellipse(x + 2, base - h - 8, 26 + rnd() * 10, 14).fill(color);
        g.ellipse(x + 18, base - h + 2, 16, 10).fill(color);
      }
    }
  } else if (theme.scenery === 'dunes') {
    if (layer === 'far') {
      const pts = [0, base];
      for (let x = 0; x <= STAGE_W; x += 30) pts.push(x, base - 16 - Math.sin(x / 90 + seed) * 12 - rnd() * 4);
      pts.push(STAGE_W, base);
      g.poly(pts).fill(color);
    } else {
      for (let x = 60; x < STAGE_W; x += 180 + rnd() * 160) {
        const h = 26 + rnd() * 30;
        g.poly([x, base, x + 12, base, x + 10, base - h, x + 2, base - h + 4]).fill(color);
      }
      g.ellipse(STAGE_W * 0.6, base + 4, 160, 10).fill(color);
    }
  } else {
    if (layer === 'far') {
      const zx = 200 + rnd() * 260;
      for (let i = 0; i < 5; i++) g.rect(zx - 120 + i * 24, base - 22 - i * 18, 240 - i * 48, 22).fill(color);
      for (let x = 0; x < STAGE_W; x += 50 + rnd() * 40) g.rect(x, base - 20 - rnd() * 30, 30 + rnd() * 30, 60).fill(color);
    } else {
      for (let x = 20; x < STAGE_W; x += 120 + rnd() * 140) {
        const h = 30 + rnd() * 40;
        g.rect(x, base - h, 16 + rnd() * 20, h).fill(color);
        g.poly([x - 4, base - h, x + 40, base - h, x + 30, base - h - 8]).fill(color);
      }
    }
  }
  return g;
}

// ---------- component ----------

/** How long before the blow lands a parry counts (the window opens with the glint). */
export function parryWindowMs(heavy: boolean): number {
  return heavy ? 320 : 450;
}

/** Newer abilities borrow the look of the closest older one. */
const ABILITY_LOOK: Partial<Record<AbilityId, AbilityId>> = {
  sunlance: 'dawn-spear',
  'last-rites': 'dawn-spear',
  sunder: 'steady-strike',
  'brennos-lesson': 'steady-strike',
  sanctuary: 'desperate-plea',
  'hymn-of-mending': 'desperate-plea',
};
const ABILITY_COLOR: Partial<Record<AbilityId, number>> = {
  'dawn-spear': 0xffe0a0,
  sunlance: 0xffe0a0,
  'blinding-flash': 0xffffff,
  'high-noon': 0xffd070,
  'shoulder-chains': 0xff7a40,
  'drag-forward': 0xb09070,
  'take-penance': 0xc03a28,
  'chain-storm': 0xff7a40,
  'desperate-plea': 0xfff0c8,
  sanctuary: 0xd8e4ff,
  'hymn-of-mending': 0xc8f0c0,
  'last-rites': 0xfff4d8,
  'shield-bash': 0xdfe8f2,
  'counter-guard': 0xdfe8f2,
  sunder: 0xffffff,
  'brennos-lesson': 0xffffff,
};

export interface PlateInfo {
  name: string;
  hp: number;
  maxHp: number;
  /** A tell on the enemy itself for its big moves (no words, no numbers); null for the rest. */
  tell: 'heavy' | 'heal' | 'stunned' | 'unblockable' | 'grab' | null;
  selected: boolean;
}

interface Props {
  zoneId: string;
  starLevel: number;
  mode: StageMode;
  /** Ash runs along once he has joined. */
  hasDog?: boolean;
  /** The armor Aren wears tints his silhouette. */
  armorId?: string | null;
  /** The worn armor has been made legendary. */
  armorLegendary?: boolean;
  /** Aren is Hollow: grey, with the Silence's eyes. */
  hollow?: boolean;
  /** The companion fighting beside Aren. */
  mercId?: string | null;
  /** The next fight's enemies, shown waiting far off on the ridge. */
  waiting?: string[];
  /** The player clicked an enemy (its place in the wave). */
  onTarget?: (slot: number) => void;
}

/** Animated enemies: on-screen scale and eye position for each kind. */
/**
 * Each boss its own look on the shared figures: a body colour, a glow behind it in its
 * own light, and for the big ones a little more size.
 */
const BOSS_LOOK: Record<string, { tone: number; aura: number; scale?: number }> = {
  'temple-husk': { tone: 0x3a2a18, aura: 0xc08a40 },
  'salt-colossus': { tone: 0x6e695e, aura: 0xeee6cf, scale: 1.1 },
  'lapis-judge': { tone: 0x16245e, aura: 0x4a70ff },
  'mourning-choir': { tone: 0x2a2438, aura: 0x9a88c8 },
  'hollow-mother': { tone: 0x1c281a, aura: 0x86b060, scale: 1.12 },
  'gilded-prophet': { tone: 0x4a3a10, aura: 0xffd34a },
  'seal-warden': { tone: 0x24163a, aura: 0xb88cff, scale: 1.12 },
  'door-warden': { tone: 0x262b33, aura: 0x7ab0d8, scale: 1.06 },
  theia: { tone: 0x3a1e1a, aura: 0xff9a6a },
  'ilias-sermon': { tone: 0x2e2618, aura: 0xc9a0ff },
};

const FOE_LOOK: Record<string, { scale: number; eyes: [number, number]; nudge?: [number, number] }> = {
  pilgrim: { scale: 0.6, eyes: [-2, -58] },
  husk: { scale: 0.62, eyes: [-2, -60] },
  // the brute sheets mark the top of the helmet's crest; the face is a head lower
  brute: { scale: 0.74, eyes: [-4, -76], nudge: [-3, 14] },
  cult: { scale: 0.62, eyes: [-6, -55] },
  judge: { scale: 0.66, eyes: [-2, -63] },
  hound: { scale: 0.62, eyes: [-22, -17] },
};

const ARMOR_TONE: Record<string, number> = {
  'guards-cuirass': 0x2c313a,
  'gilded-mail': 0x6a5420,
  'temple-bronze': 0x5a3a22,
  'penitents-links': 0x3a2a24,
};

export const CombatStage = forwardRef<CombatStageApi, Props>(function CombatStage(
  { zoneId, starLevel, mode, hasDog = false, armorId = null, armorLegendary = false, hollow = false, mercId = null, waiting = [], onTarget },
  ref,
) {
  const onTargetRef = useRef(onTarget);
  onTargetRef.current = onTarget;
  const mercRef = useRef(mercId);
  mercRef.current = mercId;
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;
  const waitingKey = waiting.join(',');
  const setWaitingRef = useRef<((ids: string[]) => void) | null>(null);
  useEffect(() => setWaitingRef.current?.(waitingRef.current), [waitingKey]);
  const armorRef = useRef(armorId);
  armorRef.current = armorId;
  const hollowRef = useRef(hollow);
  hollowRef.current = hollow;
  const legendRef = useRef(armorLegendary);
  legendRef.current = armorLegendary;
  const dogRef = useRef(hasDog);
  dogRef.current = hasDog;
  const host = useRef<HTMLDivElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const starRef = useRef(starLevel);
  starRef.current = starLevel;
  const api = useRef<CombatStageApi | null>(null);

  useImperativeHandle(ref, () => ({
    spawn: (ids) => api.current?.spawn(ids),
    heroStrike: (c, d, m) => api.current?.heroStrike(c, d, m),
    enemyStrike: (d, a, b, bl) => api.current?.enemyStrike(d, a, b, bl),
    enemyDeath: () => api.current?.enemyDeath(),
    focus: (sl) => api.current?.focus(sl),
    select: (sl) => api.current?.select(sl),
    drag: (f, t) => api.current?.drag(f, t),
    swap: (i, j) => api.current?.swap(i, j),
    foeHit: (sl, d, f) => api.current?.foeHit(sl, d, f),
    windup: (sl, h, ms, g, o) => api.current?.windup(sl, h, ms, g, o),
    parried: () => api.current?.parried(),
    parryFeedback: (t) => api.current?.parryFeedback(t),
    resist: () => api.current?.resist(),
    grab: (sl, ms) => api.current?.grab(sl, ms),
    grabStruggle: () => api.current?.grabStruggle(),
    plates: (i) => api.current?.plates(i),
    foeHp: (sl, hp) => api.current?.foeHp(sl, hp),
    settled: () => api.current?.settled() ?? Promise.resolve(),
    heroDeath: () => api.current?.heroDeath(),
    judgment: (d) => api.current?.judgment(d),
    unchain: (d) => api.current?.unchain(d),
    prayer: (h, w, sm) => api.current?.prayer(h, w, sm),
    zealotHeal: (a) => api.current?.zealotHeal(a),
    ability: (id, d) => api.current?.ability(id, d),
    defense: (k, d, h) => api.current?.defense(k, d, h),
    merc: (d) => api.current?.merc(d),
    danger: (r) => api.current?.danger(r),
    secondWind: (h) => api.current?.secondWind(h),
    ember: (id, d, n) => api.current?.ember(id, d, n),
    riposte: (d) => api.current?.riposte(d),
    omen: (d, w) => api.current?.omen(d, w),
  }));

  useEffect(() => {
    const theme = THEMES[zoneId] ?? THEMES['myrrhane-outskirts'];
    let alive = true;
    let lease: Lease | null = null;
    void acquireApp(CANVAS_W, CANVAS_H, theme.skyTop).then((l) => {
        if (!alive) {
          releaseApp(l);
          return;
        }
        lease = l;
        const app = l.app;
        host.current?.appendChild(app.canvas);
        build(app, theme);
      });

    function build(app: Application, theme: Theme) {
      ensureNumbersFont();
      // load every sheet this zone will need and upload them to the GPU before the fight,
      // so no enemy's first appearance stalls the frame
      void (async () => {
        const zone = getZone(zoneId);
        const ids = new Set([...zone.stages.flat(), ...(zone.bosses ?? [])]);
        const kinds = new Set(
          [...ids].filter((id) => id !== 'vael-unbound' && id !== 'hesper').map((id) => enemyKind(id, getEnemy(id).tags)),
        );
        const loads: Promise<Record<string, { frames: import('pixi.js').Texture[] }>>[] = [loadAren()];
        for (const k of kinds) loads.push(loadSheets(`enemies/${k}`, k === 'hound' ? (['idle'] as FoeAnim[]) : FOE_ANIMS));
        if (mercRef.current) loads.push(loadSheets(`companions/${mercRef.current}`, COMPANION_ANIMS));
        const all = await Promise.all(loads);
        if (!alive) return;
        await app.renderer.prepare.upload(all.flatMap((sheets) => Object.values(sheets).map((sh) => sh.frames[0])));
      })();
      const world = new Container();
      /** Blurred pieces whose drawing never changes: rendered once, then reused as a texture. */
      const staticBlur: Container[] = [];
      // the camera frames the fight: zoomed in, the strip's ground along the canvas bottom
      const camera = new Container();
      camera.scale.set(CAMERA_SCALE);
      camera.position.set(CANVAS_W / 2 - FOCUS_X * CAMERA_SCALE, CANVAS_H - STAGE_H * CAMERA_SCALE);
      camera.addChild(world);
      app.stage.addChild(camera);

      // the sky above the strip: the theme's zenith colour, with stars
      const upper = new Graphics().rect(-50, -SKY_ABOVE - 20, STAGE_W + 100, SKY_ABOVE + 22).fill(theme.skyTop);
      const rndUp = seeded(97);
      for (let i = 0; i < 70; i++) {
        upper.circle(rndUp() * STAGE_W, -SKY_ABOVE + rndUp() * SKY_ABOVE, 0.4 + rndUp() * 0.8).fill({ color: 0xffffff, alpha: 0.2 + rndUp() * 0.5 });
      }
      world.addChild(upper);
      // sky, star, scenery
      world.addChild(drawSky(theme));
      // sun or moon, low and hazy
      const cel = theme.celestial;
      const celGlow = softGlow(cel.color, cel.r * 4, cel.r * 4, 0.32);
      const celDisk = new Graphics().circle(0, 0, cel.r).fill({ color: cel.color, alpha: 0.55 });
      celDisk.filters = [softBlur(3)];
      const celestial = new Container();
      celestial.addChild(celGlow, celDisk);
      celestial.position.set(STAGE_W * cel.x, GROUND_Y * cel.y);
      world.addChild(celestial);
      // soft light shafts fall from the sun or moon across the scene
      const shafts = new Container();
      const cx = theme.celestial.x * STAGE_W;
      const cy = theme.celestial.y * STAGE_H;
      const shaftBits: { g: Graphics; phase: number; base: number }[] = [];
      for (let i = 0; i < 5; i++) {
        const angle = 0.35 + i * 0.22 + Math.random() * 0.08;
        const len = STAGE_H * 1.6;
        const spread = 18 + Math.random() * 26;
        const dir = cx > STAGE_W / 2 ? -1 : 1;
        const ex = cx + dir * Math.sin(angle) * len;
        const ey = cy + Math.cos(angle) * len;
        const g = new Graphics()
          .poly([cx - 3, cy, cx + 3, cy, ex + spread, ey, ex - spread, ey])
          .fill({ color: theme.celestial.color, alpha: 1 });
        const base = 0.035 + Math.random() * 0.035;
        g.alpha = base;
        shafts.addChild(g);
        shaftBits.push({ g, phase: Math.random() * 6, base });
      }
      shafts.filters = [softBlur(14)];
      shafts.blendMode = 'add';
      world.addChild(shafts);
      const star = new Container();
      const starGlow = softGlow(0xc8d8ff, 24, 24, 0.6);
      const starCore = new Graphics().circle(0, 0, 2.2).fill(0xffffff);
      star.addChild(starGlow, starCore);
      star.position.set(STAGE_W * 0.47, 30);
      world.addChild(star);

      const layers: { c: Container; speed: number }[] = [];
      for (const [layer, speed, seed] of [
        ['far', 0.012, 7],
        ['near', 0.035, 13],
      ] as const) {
        const c = new Container();
        const a = drawSceneryTile(theme, layer, seed);
        const b = drawSceneryTile(theme, layer, seed);
        b.x = STAGE_W;
        c.addChild(a, b);
        if (layer === 'far') {
          c.filters = [softBlur(1.2)];
          staticBlur.push(c);
        }
        world.addChild(c);
        layers.push({ c, speed });
        if (layer === 'far') {
          // haze between the far hills and the near scenery gives depth
          const fog = new Graphics();
          for (let i = 0; i < 12; i++) {
            fog.rect(0, GROUND_Y - 60 + i * 5, STAGE_W, 5).fill({ color: theme.skyBottom, alpha: 0.03 + i * 0.012 });
          }
          world.addChild(fog);
        }
      }
      const groundG = new Graphics().rect(0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y).fill(theme.ground);
      // the ground catches the sky's light near the horizon and darkens toward us,
      // so figures standing on it (the enemy line steps down onto it) have a floor
      for (let k = 0; k < 12; k++) {
        groundG.rect(0, GROUND_Y + k * 2.5, STAGE_W, 2.5).fill({ color: theme.skyBottom, alpha: 0.3 * (1 - k / 12) });
      }
      // a thin lit edge on the horizon and a few cracks in the ground
      groundG.rect(0, GROUND_Y, STAGE_W, 1.5).fill({ color: theme.rim, alpha: 0.18 });
      const grnd = seeded(31);
      for (let i = 0; i < 40; i++) {
        const gx = grnd() * STAGE_W;
        const gy = GROUND_Y + 6 + grnd() * (STAGE_H - GROUND_Y - 10);
        groundG.rect(gx, gy, 6 + grnd() * 22, 1).fill({ color: 0x000000, alpha: 0.35 });
      }
      world.addChild(groundG);
      // in a siege, Myrrhane's walls and a watchtower stand behind Aren
      if (zoneId.startsWith('siege') || zoneId === 'long-night') {
        const wall = new Graphics().rect(0, GROUND_Y - 96, 110, 96).fill(0x15110e);
        for (let x = 0; x < 110; x += 18) wall.rect(x, GROUND_Y - 108, 10, 12).fill(0x15110e);
        wall.rect(20, GROUND_Y - 170, 40, 74).fill(0x120e0c).poly([14, GROUND_Y - 170, 66, GROUND_Y - 170, 40, GROUND_Y - 196]).fill(0x120e0c);
        const torch = softGlow(0xff8a30, 30, 30, 0.45);
        torch.position.set(40, GROUND_Y - 150);
        world.addChild(wall, torch);
      }
      // light pools under the fighters
      const heroPool = softGlow(theme.rim, 80, 14, 0.2);
      heroPool.position.set(HERO_X, GROUND_Y + 3);
      const foePool = softGlow(theme.rim, 140, 16, 0.14);
      foePool.position.set(STAGE_W * 0.68, GROUND_Y + 3);
      world.addChild(heroPool, foePool);

      // campfire (rest mode)
      const fire = new Container();
      const fireGlow = softGlow(0xff8a30, 64, 64, 0.4);
      const fireCore = new Graphics().poly([-6, 0, 6, 0, 0, -16]).fill(0xffb050);
      fire.addChild(fireGlow, fireCore);
      fire.position.set(HERO_X + 46, GROUND_Y);
      world.addChild(fire);

      // actors
      // the next fight, waiting far off on the ridge: small, dim, in the mist
      const waitingLayer = new Container();
      world.addChild(waitingLayer);
      const setWaiting = (ids: string[]) => {
        for (const c of waitingLayer.removeChildren()) c.destroy({ children: true });
        ids.slice(0, 4).forEach((id, i) => {
          const def = getEnemy(id);
          const kind = enemyKind(id, def.tags);
          const c = drawEnemy(kind, theme.accent, theme.far);
          const boss = def.tags.includes('boss');
          c.scale.set(boss ? 0.7 : 0.36);
          c.position.set(STAGE_W * 0.64 + i * 15, GROUND_Y - 30 + (i % 2) * 2);
          c.alpha = 0.4;
          waitingLayer.addChild(c);
        });
      };
      setWaitingRef.current = setWaiting;
      setWaiting(waitingRef.current);
      const mist = softGlow(theme.skyBottom, 120, 22, 0.35);
      mist.position.set(STAGE_W * 0.68, GROUND_Y - 26);
      world.addChild(mist);

      // soft shadows under everyone's feet ground the figures
      const shadows = new Graphics();
      world.addChild(shadows);
      const actors = new Container();
      // the front rank draws over the ones behind it
      actors.sortableChildren = true;
      world.addChild(actors);
      // a Hollow Aren is the grey of the things he fights
      const tone = hollowRef.current ? 0x4a4856 : armorRef.current ? ARMOR_TONE[armorRef.current] : undefined;
      const hero = drawHero(tone ? { ...HERO_COLORS, body: tone } : HERO_COLORS);
      hero.root.position.set(HERO_X, GROUND_Y);
      // the armor shows on him: a halo, chains, a bronze or a steel sheen (stronger when legendary)
      {
        const legend = legendRef.current;
        const accent = new Container();
        const glow = (color: number, x: number, y: number, rx: number, ry: number, alpha: number) => {
          const g = softGlow(color, rx, ry, alpha);
          g.position.set(x, y);
          g.blendMode = 'add';
          accent.addChild(g);
        };
        switch (armorRef.current) {
          case 'gilded-mail': {
            if (legend) {
              // faint wings at his back (he faces right: they open up and back, to the left)
              const wings = new Graphics();
              const fan = (ox: number, oy: number, from: number, to: number, len: number, alpha: number) => {
                for (let i = 0; i < 7; i++) {
                  const k = i / 6;
                  const a = ((from + (to - from) * k) * Math.PI) / 180;
                  const l = len * (0.75 + 0.25 * Math.sin(k * Math.PI));
                  wings.moveTo(ox, oy).lineTo(ox + Math.cos(a) * l, oy - Math.sin(a) * l);
                }
                wings.stroke({ width: 2, color: 0xffe6b0, alpha, cap: 'round' });
              };
              // the far wing, higher and fainter; the near wing, lower
              fan(-6, -54, 95, 165, 46, 0.22);
              fan(-4, -50, 120, 200, 40, 0.32);
              wings.blendMode = 'add';
              accent.addChild(wings);
              glow(0xffd070, -26, -64, 24, 18, 0.12);
            }
            const halo = new Graphics().ellipse(2, -72, 7, 2.4).stroke({ width: 1.6, color: 0xffe08a, alpha: legend ? 0.95 : 0.75 });
            halo.blendMode = 'add';
            accent.addChild(halo);
            glow(0xffd070, 2, -72, 10, 5, legend ? 0.5 : 0.3);
            break;
          }
          case 'penitents-links': {
            const links = new Graphics();
            for (const [x0, y0] of [
              [-8, -54],
              [10, -54],
            ]) {
              for (let i = 0; i < (legend ? 5 : 3); i++) links.ellipse(x0 + (x0 < 0 ? -1 : 1) * i * 1.5, y0 + i * 4, 1.6, 2.4).stroke({ width: 1.1, color: legend ? 0xd08a50 : 0x8a7a6a });
            }
            accent.addChild(links);
            if (legend) glow(0xd0683c, 0, -40, 18, 26, 0.18);
            break;
          }
          case 'temple-bronze':
            glow(0xd09048, 0, -40, 16, 26, legend ? 0.3 : 0.16);
            if (legend) glow(0xffe0a0, 2, -70, 8, 6, 0.3);
            break;
          case 'guards-cuirass':
            glow(0xcfe0f0, 2, -44, 10, 14, legend ? 0.26 : 0.12);
            break;
        }
        accent.label = 'armor-accent';
        hero.root.addChild(accent);
      }
      // a thin backlit rim makes the silhouettes read against the sky
      const rimFilter = (strength = 1.4) => {
        const f = new GlowFilter({ distance: 6, outerStrength: strength, innerStrength: 0, color: theme.rim, alpha: 0.55, quality: 0.2 });
        // a soft rim at half resolution looks the same and costs a quarter
        f.resolution = 0.5;
        return f;
      };
      // one rim light for every actor at once (a filter per figure cost a pass each)
      actors.filters = [rimFilter()];
      // the companion stands just behind Aren, each with a shape of their own
      const mercKind = mercRef.current;
      let mercAnim: FigureAnimator<CompanionAnim> | null = null;
      const merc = new Container();
      if (mercKind) {
        const tone = mercKind === 'whisperer' ? 0x2a1a32 : mercKind === 'sister' ? 0x5a4a28 : 0x1c1e24;
        const body = drawPerson(mercKind === 'archer' || mercKind === 'sister' || mercKind === 'whisperer' ? 'woman' : 'man', tone);
        merc.addChild(body);
        const gear = new Graphics();
        if (mercKind === 'apprentice') gear.roundRect(6, -44, 12, 22, 3).fill(0x3a3a40);
        if (mercKind === 'spear') gear.moveTo(4, -40).lineTo(34, -64).stroke({ width: 2, color: 0x8a8070 });
        if (mercKind === 'archer') gear.arc(8, -34, 12, -1.2, 1.2).stroke({ width: 2, color: 0x6a5030 });
        if (mercKind === 'sister') gear.circle(0, -60, 10).fill({ color: 0xffe08a, alpha: 0.35 });
        if (mercKind === 'whisperer') gear.circle(10, -34, 3).fill({ color: 0xb080e0, alpha: 0.9 });
        merc.addChild(gear);
        merc.position.set(HERO_X - 30, GROUND_Y);
        actors.addChild(merc);
        void loadSheets(`companions/${mercKind}`, COMPANION_ANIMS).then((sheets) => {
          if (!alive || merc.destroyed) return;
          mercAnim = new FigureAnimator<CompanionAnim>(sheets, tone, () => (modeRef.current === 'walk' ? 'walk' : 'idle'), 0.6, true);
          for (const child of merc.children) child.visible = false;
          merc.addChild(mercAnim.sprite);
        });
      }
      // Ash trots behind Aren
      const dog = drawDog();
      dog.lying.visible = false;
      dog.standing.visible = true;
      dog.root.scale.x = -1;
      dog.root.position.set(HERO_X - 52, GROUND_Y);
      actors.addChild(dog.root);
      // the Evening Star's light shows in Aren's eyes as he falls
      const eyes = new Graphics().circle(3, -63, 1.3).fill(0xffe08a).circle(-1, -63, 1.1).fill(0xffe08a);
      const eyesGlow = new Container();
      eyesGlow.addChild(eyes.clone());
      eyesGlow.filters = [softBlur(3)];
      hero.root.addChild(eyesGlow, eyes);
      actors.addChild(hero.root);
      let heroDown = false;

      // Aren's animated silhouette replaces the drawn figure once its sheets load
      let anim: HeroAnimator | null = null;
      let slashTurn = 0;
      const restingAnim = () => (modeRef.current === 'walk' ? 'walk' : modeRef.current === 'rest' ? 'kneel' : 'idle');
      void loadAren().then((sheets) => {
        if (!alive || hero.root.destroyed) return;
        anim = new HeroAnimator(sheets, tone ?? HERO_COLORS.body, restingAnim);
        // (the armor's look stays: it belongs to the new figure too)
        for (const c of hero.root.children) if (c !== eyes && c !== eyesGlow && c.label !== 'armor-accent') c.visible = false;
        // the rendered head sits a little lower than the drawn one
        eyes.y = eyesGlow.y = 8;
        hero.root.addChildAt(anim.sprite, 0);
        if (heroDown) anim.play('death', { hold: true, ms: 1 });
        else anim.rest();
      });
      let lastMode = modeRef.current;

      interface EnemyActor {
        id: string;
        c: Container;
        homeX: number;
        /** Where its feet stand: ranks further back stand higher, as if further away. */
        footY: number;
        alive: boolean;
        boss: boolean;
        /** Radiance marks shown as golden motes above the enemy. */
        marks: Graphics;
        /** The animated silhouette, once its sheets have loaded. */
        anim?: FigureAnimator<FoeAnim>;
        /** Its glowing eyes, which follow the head frame by frame. */
        eyes?: Container;
      }

      // Burden: chain links that orbit Aren, one per stack.
      const chains = new Graphics();
      actors.addChild(chains);
      let burdenShown = 0;
      // Prayer: a soft halo over Aren when the gods answer.
      const halo = softGlow(0xffe2a0, 50, 84, 0.5);
      halo.alpha = 0;
      actors.addChildAt(halo, 0);
      const drawMarks = (g: Graphics, n: number) => {
        g.clear();
        for (let i = 0; i < n; i++) g.circle((i - (n - 1) / 2) * 7, 0, 2.2).fill({ color: 0xffd77a, alpha: 0.95 });
      };
      let enemies: EnemyActor[] = [];

      // effects
      const fx = new Container();
      world.addChild(fx);
      // foreground: dark shapes that pass in front of everything while walking
      const fgRnd = seeded(77);
      const foreground = new Container();
      for (const offset of [0, STAGE_W]) {
        const g = new Graphics();
        for (let x = 20; x < STAGE_W; x += 140 + fgRnd() * 180) {
          if (theme.scenery === 'olive') {
            for (let k = 0; k < 7; k++) g.poly([x + k * 4, STAGE_H, x + k * 4 + 2, STAGE_H - 22 - fgRnd() * 20, x + k * 4 + 4, STAGE_H]).fill(0x050605);
          } else if (theme.scenery === 'dunes') {
            g.ellipse(x, STAGE_H + 4, 40 + fgRnd() * 30, 16).fill(0x0c0a08);
          } else {
            g.rect(x, STAGE_H - 30 - fgRnd() * 20, 18, 60).fill(0x040508).poly([x - 4, STAGE_H - 30, x + 22, STAGE_H - 34, x + 18, STAGE_H - 40]).fill(0x040508);
          }
        }
        g.x = offset;
        foreground.addChild(g);
      }
      foreground.filters = [softBlur(2.5)];
      staticBlur.push(foreground);
      world.addChild(foreground);
      layers.push({ c: foreground, speed: 0.09 });
      // nearer still: large blurred rocks and grass at the very front, crossing as he walks
      const nearRnd = seeded(131);
      const near = new Container();
      for (const offset of [0, STAGE_W]) {
        const g = new Graphics();
        for (let x = 60; x < STAGE_W; x += 220 + nearRnd() * 260) {
          if (nearRnd() < 0.5) {
            g.ellipse(x, STAGE_H + 10, 46 + nearRnd() * 40, 26 + nearRnd() * 12).fill(0x030303);
          } else {
            for (let k = 0; k < 9; k++) g.poly([x + k * 6, STAGE_H + 6, x + k * 6 + 3, STAGE_H - 30 - nearRnd() * 26, x + k * 6 + 7, STAGE_H + 6]).fill(0x030403);
          }
        }
        g.x = offset;
        near.addChild(g);
      }
      near.filters = [softBlur(5)];
      staticBlur.push(near);
      layers.push({ c: near, speed: 0.16 });

      // weather
      const weather = new Container();
      world.addChild(weather);
      const weatherBits: { g: Graphics; vx: number; vy: number }[] = [];
      for (let i = 0; i < 40; i++) {
        let g: Graphics;
        let vx: number;
        let vy: number;
        if (theme.weather === 'ash') {
          g = new Graphics().circle(0, 0, 1 + Math.random()).fill({ color: 0x9a948c, alpha: 0.5 });
          vx = -0.008 - Math.random() * 0.01;
          vy = 0.01 + Math.random() * 0.012;
        } else if (theme.weather === 'sand') {
          g = new Graphics().rect(0, 0, 10 + Math.random() * 18, 1).fill({ color: 0xe8d2a8, alpha: 0.35 });
          vx = -0.18 - Math.random() * 0.12;
          vy = 0.004;
        } else {
          g = new Graphics().circle(0, 0, 1.2).fill({ color: 0xff9a40, alpha: 0.8 });
          vx = -0.004 + Math.random() * 0.008;
          vy = -0.02 - Math.random() * 0.02;
        }
        g.position.set(Math.random() * STAGE_W, Math.random() * STAGE_H);
        weather.addChild(g);
        weatherBits.push({ g, vx, vy });
      }

      const flash = new Graphics().rect(0, 0, CANVAS_W, CANVAS_H).fill(0xffffff);
      flash.alpha = 0;
      // the flash sits in a layer the "reduce flashes" setting dims
      const flashLayer = new Container();
      flashLayer.addChild(flash);
      app.stage.addChild(flashLayer);
      // soft vignette: a thick blurred dark frame around the edges
      const vignette = new Graphics()
        .rect(-40, -40, CANVAS_W + 80, CANVAS_H + 80)
        .stroke({ width: 110, color: 0x000000, alpha: 0.55 });
      vignette.filters = [softBlur(40, 4)];
      staticBlur.push(vignette);
      app.stage.addChild(vignette);
      // near death: a red pulse at the edges
      const dangerVignette = new Graphics()
        .rect(-40, -40, CANVAS_W + 80, CANVAS_H + 80)
        .stroke({ width: 120, color: 0x8a0a06, alpha: 0.75 });
      dangerVignette.filters = [softBlur(36, 4)];
      staticBlur.push(dangerVignette);
      dangerVignette.alpha = 0;
      app.stage.addChild(dangerVignette);
      let danger = 0;
      // color grade per zone
      const grade = theme.grade ?? GRADE_BY_WEATHER[theme.weather];
      const gradeFilter = new AdjustmentFilter({
        saturation: grade.saturation,
        contrast: grade.contrast,
        red: 1 + 0.08 * grade.warmth,
        blue: 1 - 0.08 * grade.warmth,
      });
      world.filters = [gradeFilter];

      const tweens: Tween[] = [];
      const particles: Particle[] = [];
      let shake = 0;
      let time = 0;
      /** Hits in a row without Aren being hurt; shown at the right of the stage. */
      let combo = 0;
      let comboShow = 0;
      const comboText = new BitmapText({ text: '', style: { fontFamily: 'Strike', fontSize: 32 } });
      comboText.tint = 0xffe6b0;
      comboText.anchor.set(1, 0.5);
      comboText.position.set(CANVAS_W - 46, CANVAS_H * 0.3);
      comboText.alpha = 0;
      app.stage.addChild(comboText);
      // plates over the enemies' heads, in screen space so they stay crisp and level
      const plateLayer = new Container();
      app.stage.addChild(plateLayer);
      let plateInfo: PlateInfo[] | null = null;
      interface Plate {
        c: Container;
        name: Text;
        bar: Graphics;
        tell: PlateInfo['tell'];
        /** The tell drawn on the enemy (a glow or circling stars). */
        aura: Container | null;
        auraKind: PlateInfo['tell'];
        frame: Graphics;
        hp: number;
        shownHp: number;
        maxHp: number;
        /** The HP in numbers, on the bar; `hpShown` is what it last said (Text redraws are not free). */
        hpText: Text;
        hpShown: string;
      }
      const plateFor = new Map<number, Plate>();
      const PLATE_W = 84;
      const makePlate = (slot: number): Plate => {
        const c = new Container();
        const frame = new Graphics();
        const bar = new Graphics();
        const name = new Text({ text: '', style: { fill: 0xeadcc2, fontSize: 11, fontFamily: 'Georgia, serif', fontWeight: 'bold', stroke: { color: 0x000000, width: 3 } } });
        name.anchor.set(0.5, 1);
        name.position.set(0, -4);
        const hpText = new Text({ text: '', style: { fill: 0xffffff, fontSize: 9, fontFamily: 'Georgia, serif', fontWeight: 'bold', stroke: { color: 0x000000, width: 2 } } });
        hpText.anchor.set(0.5, 0.5);
        hpText.position.set(0, 3);
        c.addChild(frame, bar, name, hpText);
        c.eventMode = 'static';
        c.cursor = 'pointer';
        c.hitArea = { contains: (x: number, y: number) => x > -PLATE_W / 2 - 4 && x < PLATE_W / 2 + 4 && y > -22 && y < 10 };
        const plate: Plate = { c, name, bar, frame, hp: 0, shownHp: 0, maxHp: 1, tell: null, aura: null, auraKind: null, hpText, hpShown: '' };
        // the plate's place now, not at spawn: drags and swaps reorder the wave
        c.on('pointertap', () => {
          const now = [...plateFor].find(([, p]) => p === plate)?.[0] ?? slot;
          onTargetRef.current?.(now);
        });
        plateLayer.addChild(c);
        return plate;
      };
      const drawPlate = (p: Plate, selected: boolean) => {
        p.frame.clear();
        p.frame.roundRect(-PLATE_W / 2 - 2, -2, PLATE_W + 4, 10, 3).fill({ color: 0x0c0806, alpha: 0.85 });
        if (selected) {
          p.frame.roundRect(-PLATE_W / 2 - 3, -3, PLATE_W + 6, 12, 4).stroke({ width: 1.5, color: 0xffd98a });
          // a small chevron under the bar, pointing at the target
          p.frame.poly([-5, 11, 5, 11, 0, 17]).fill(0xffd98a);
        }
      };
      const bumpCombo = () => {
        combo++;
        if (combo < 3) return;
        comboText.text = `${combo} HITS`;
        comboShow = 1700;
        comboText.scale.set(1.35);
      };
      /** A slow zoom held on a boss as it arrives, easing back over a couple of seconds. */
      let holdZoom = 0;
      /** Hit-stop: a few frames where the fight freezes on impact. */
      let freeze = 0;
      const hitStop = (ms: number) => (freeze = Math.max(freeze, ms));
      /** Camera punch: a brief zoom toward a point. */
      let zoom = 0;
      let focus = { x: STAGE_W / 2, y: GROUND_Y - 40 };
      const punch = (x: number, y: number, amount: number) => {
        zoom = Math.max(zoom, amount);
        focus = { x, y };
      };
      /**
       * Where the enemy in line position i stands: the front one (the one that strikes) on
       * the horizon line; each one after it a step down and to the right, onto the ground
       * and nearer the eye: a little bigger, drawn over the one before. Every foot stands
       * on the ground, and the whole line reads at a glance.
       */
      const rank = (i: number, boss: boolean) => ({
        x: STAGE_W * 0.6 + i * 34 + (boss ? 30 : 0),
        y: GROUND_Y + Math.min(i, 3) * 9,
        scale: (boss ? 1.9 : 1) * (1 + Math.min(i, 3) * 0.04),
        z: 100 + i,
      });
      /** Squash and stretch: a quick scale pop that settles back. */
      // each actor's resting scale, captured once so overlapping pops never drift
      const restScale = new WeakMap<Container, { x: number; y: number }>();
      const squash = (c: Container, sx: number, sy: number, ms = 200) => {
        if (!restScale.has(c)) restScale.set(c, { x: c.scale.x, y: c.scale.y });
        const rest = restScale.get(c)!;
        const bx = Math.abs(rest.x) || 1;
        const by = rest.y || 1;
        const sign = Math.sign(rest.x) || 1;
        tween(ms, (k) => {
          const e = 1 - easeOut(k);
          c.scale.set(sign * bx * (1 + (sx - 1) * e), by * (1 + (sy - 1) * e));
        });
      };

      const tween = (duration: number, update: (t: number) => void, done?: () => void) =>
        tweens.push({ duration, elapsed: 0, update, done });

      const burst = (x: number, y: number, n: number, color: number, speed: number, gravity: number, size = 2) => {
        for (let i = 0; i < n; i++) {
          const g = new Graphics().rect(-size / 2, -size / 2, size, size).fill(color);
          g.position.set(x, y);
          fx.addChild(g);
          const a = Math.random() * Math.PI * 2;
          const v = speed * (0.4 + Math.random() * 0.8);
          const life = 350 + Math.random() * 400;
          particles.push({ g, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, gravity, life, maxLife: life });
        }
      };

      const floatText = (x: number, y: number, text: string, color: number, size: number) => {
        const big = size >= 20;
        const t = new BitmapText({ text, style: { fontFamily: 'Strike', fontSize: size * 1.1 } });
        t.tint = color;
        t.anchor.set(0.5);
        // a little spread so numbers in quick succession don't stack on each other
        const sx = x + (Math.random() - 0.5) * 18;
        t.position.set(sx, y);
        fx.addChild(t);
        tween(
          big ? 1000 : 800,
          (k) => {
            // big numbers pop in, then drift up; all fade out at the end
            const pop = big ? (k < 0.12 ? 1.6 - 0.6 * (k / 0.12) : 1) : 1;
            t.scale.set(pop);
            t.y = y - (big ? 40 : 30) * easeOut(k);
            t.alpha = k < 0.7 ? 1 : 1 - ((k - 0.7) / 0.3) ** 2;
          },
          () => t.destroy(),
        );
      };
      /** Light thrown on the ground and the air by a strike: a brief, wide glow. */
      const groundLight = (x: number, color: number, size = 1) => {
        const g = softGlow(color, 150 * size, 46 * size, 0.9);
        g.blendMode = 'add';
        g.position.set(x, GROUND_Y - 6);
        const air = softGlow(color, 70 * size, 120 * size, 0.35);
        air.blendMode = 'add';
        air.position.set(x, GROUND_Y - 70);
        fx.addChildAt(g, 0);
        fx.addChildAt(air, 0);
        tween(
          700,
          (k) => {
            g.alpha = 0.9 * (1 - k);
            air.alpha = 0.35 * (1 - k);
          },
          () => {
            g.destroy({ children: true });
            air.destroy({ children: true });
          },
        );
      };

      // ---- effect helpers ----
      /** A jagged lightning path from (x1,y1) to (x2,y2): midpoint displacement. */
      const jagged = (x1: number, y1: number, x2: number, y2: number, spread: number) => {
        let pts: [number, number][] = [
          [x1, y1],
          [x2, y2],
        ];
        let d = spread;
        for (let pass = 0; pass < 6; pass++) {
          const next: [number, number][] = [pts[0]];
          for (let i = 1; i < pts.length; i++) {
            const [ax, ay] = pts[i - 1];
            const [bx, by] = pts[i];
            next.push([(ax + bx) / 2 + (Math.random() - 0.5) * d, (ay + by) / 2 + (Math.random() - 0.5) * d * 0.3], pts[i]);
          }
          pts = next;
          d *= 0.55;
        }
        return pts;
      };
      const strokePath = (g: Graphics, pts: [number, number][], width: number, color: number, alpha = 1) => {
        g.moveTo(pts[0][0], pts[0][1]);
        for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
        g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
      };
      /** One chain link, shaded, at (x,y), turned by `a`; every other link stands on edge. */
      const link = (g: Graphics, x: number, y: number, a: number, edge: boolean, color: number, hot: number) => {
        const rx = edge ? 1.6 : 4.2;
        const ry = edge ? 2.6 : 2.6;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const pts: number[] = [];
        for (let i = 0; i < 12; i++) {
          const t = (i / 12) * Math.PI * 2;
          const px = Math.cos(t) * rx;
          const py = Math.sin(t) * ry;
          pts.push(x + px * c - py * sn, y + px * sn + py * c);
        }
        g.poly(pts).stroke({ width: 1.9, color: 0x1a120c });
        g.poly(pts).stroke({ width: 1.1, color: mixColor(color, 0xff6a20, hot) });
      };
      /** An expanding ring on the ground. */
      const shockwave = (x: number, color: number, size: number, ms = 450) => {
        const ring = new Graphics();
        ring.blendMode = 'add';
        fx.addChild(ring);
        tween(
          ms,
          (k) => {
            if (ring.destroyed) return;
            ring.clear();
            ring.ellipse(x, GROUND_Y - 2, 8 + size * easeOut(k), (8 + size * easeOut(k)) * 0.22).stroke({ width: 4 * (1 - k) + 0.5, color, alpha: 1 - k });
          },
          () => ring.destroy(),
        );
      };
      /** Thin streaks flying out from a point (light shards, sparks). */
      const shards = (x: number, y: number, n: number, color: number, speed: number, up = true) => {
        for (let i = 0; i < n; i++) {
          const a = up ? -Math.PI / 2 + (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2;
          const v = speed * (0.5 + Math.random());
          const g = new Graphics().moveTo(0, 0).lineTo(-Math.cos(a) * 7, -Math.sin(a) * 7).stroke({ width: 1.4, color, cap: 'round' });
          g.blendMode = 'add';
          g.position.set(x, y);
          g.rotation = 0;
          fx.addChild(g);
          const life = 300 + Math.random() * 300;
          particles.push({ g, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: up ? 0.0003 : 0.0006, life, maxLife: life });
        }
      };

      // ambient motes
      for (let i = 0; i < 26; i++) {
        const g = new Graphics().circle(0, 0, 1 + Math.random()).fill({ color: theme.mote, alpha: 0.25 + Math.random() * 0.3 });
        g.position.set(Math.random() * STAGE_W, Math.random() * GROUND_Y);
        fx.addChild(g);
        particles.push({ g, vx: -0.004 - Math.random() * 0.01, vy: -0.002 + Math.random() * 0.004, gravity: 0, life: Infinity, maxLife: Infinity });
      }

      /** Deaths still playing, and when the last began (for settled()). */

      let dying = 0;

      let lastDeath = 0;

      let focusSlot: number | null = null;
      const target = () => {
        const f = focusSlot !== null ? enemies[focusSlot] : undefined;
        return f && f.alive ? f : enemies.find((e) => e.alive);
      };
      // a small golden chevron over the chosen target, bobbing
      const marker = new Graphics().poly([-7, -9, 7, -9, 0, 0]).fill({ color: 0xffd98a, alpha: 0.95 }).stroke({ width: 1.5, color: 0x2a1a08 });
      let markerOn: number | null = null;
      /** Over the enemy's head: its eye point frame by frame, or the top of a drawn figure. */
      const placeMarker = (t: (typeof enemies)[number]) => {
        const sy = Math.max(0.01, t.c.scale.y);
        const at = t.anim?.eyeAt();
        if (at) marker.position.set(at[0], at[1] - 20 / sy);
        else {
          const b = t.c.getLocalBounds();
          marker.position.set(b.x + b.width / 2, b.y - 8 / sy);
        }
        marker.scale.set(1 / Math.max(0.01, t.c.scale.x), 1 / sy);
      };

      /** Every foe walks to the place its rank now gives it. */
      const regroup = (moved: (typeof enemies)[number] | null) => {
        enemies.forEach((e, i) => {
          const r = rank(i, e.boss);
          const [x0, y0, s0] = [e.c.x, e.c.y, e.c.scale.y];
          e.homeX = r.x;
          e.footY = r.y;
          e.c.zIndex = r.z;
          restScale.set(e.c, { x: Math.sign(e.c.scale.x || 1) * r.scale, y: r.scale });
          tween(e === moved ? 420 : 520, (k) => {
            const q = easeInOut(k);
            e.c.x = x0 + (r.x - x0) * q;
            e.c.y = y0 + (r.y - y0) * q;
            const sc = s0 + (r.scale - s0) * q;
            e.c.scale.set(Math.sign(e.c.scale.x || 1) * sc, sc);
          });
        });
      };
      api.current = {
        focus(slot) {
          focusSlot = slot;
        },
        select(slot) {
          markerOn = slot;
          const t = slot !== null ? enemies[slot] : undefined;
          if (!t || !t.alive) {
            marker.removeFromParent();
            return;
          }
          // measure the enemy without the marker itself, then hang it just over its head
          t.c.addChild(marker);
          placeMarker(t);
        },
        plates(info) {
          plateInfo = info;
          if (!info) {
            for (const pl of plateFor.values()) {
              pl.c.destroy({ children: true });
              if (pl.aura && !pl.aura.destroyed) pl.aura.destroy({ children: true });
            }
            plateFor.clear();
            return;
          }
          info.forEach((inf, slot) => {
            let pl = plateFor.get(slot);
            if (!pl) {
              pl = makePlate(slot);
              pl.shownHp = Number.isFinite(inf.hp) ? inf.hp : inf.maxHp;
              plateFor.set(slot, pl);
            }
            pl.name.text = inf.name;
            pl.tell = inf.tell;
            if (Number.isFinite(inf.hp)) pl.hp = inf.hp;
            pl.maxHp = inf.maxHp;
            drawPlate(pl, inf.selected);
          });
        },
        foeHp(slot, hp) {
          const pl = plateFor.get(slot);
          if (pl) pl.hp = hp;
        },
        drag(from, to) {
          // the chain pulls the enemy at `from` to place `to`; the line closes up behind it
          const [moved] = enemies.splice(from, 1);
          if (!moved) return;
          enemies.splice(to, 0, moved);
          const pl = [...plateFor.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
          const [pm] = pl.splice(from, 1);
          if (pm) pl.splice(to, 0, pm);
          plateFor.clear();
          pl.forEach((v, i) => plateFor.set(i, v));
          const chain = new Graphics();
          fx.addChild(chain);
          tween(
            420,
            (k) => {
              if (chain.destroyed) return;
              chain.clear();
              // links from Aren's hand to the dragged enemy
              const x1 = HERO_X + 16;
              const y1 = GROUND_Y - 40;
              const x2 = moved.c.x;
              const y2 = GROUND_Y - 30;
              const a = Math.atan2(y2 - y1, x2 - x1);
              const n = Math.max(2, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 7));
              for (let i = 0; i <= n; i++) link(chain, x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, a, i % 2 === 1, 0x8a7a6a, 1 - k);
            },
            () => chain.destroy(),
          );
          regroup(moved);
        },
        foeHit(slot, damage, from) {
          const v = enemies[slot];
          if (!v || v.c.destroyed) return;
          const a = from !== undefined ? enemies[from] : undefined;
          const lunge = a && !a.c.destroyed ? 240 : 0;
          if (a) {
            // the attacker swings into its victim (a slam: the one ahead; a turned blow: often the one behind), then steps back
            a.anim?.play('attack', { ms: 340 });
            const ax = a.homeX;
            const dir = Math.sign(v.homeX - ax) || -1;
            const reach = Math.max(10, Math.abs(ax - v.homeX) - 12);
            tween(lunge + 160, (k) => {
              if (a.c.destroyed) return;
              const p = k < 0.6 ? easeOut(k / 0.6) : 1 - easeInOut((k - 0.6) / 0.4);
              a.c.x = ax + dir * reach * p;
            });
          }
          setTimeout(() => {
            if (v.c.destroyed) return;
            const hx = v.homeX;
            const hy = v.footY - (v.boss ? 70 : 38);
            burst(hx, hy, 12, 0xe8b04a, 0.24, 0.0006, 2);
            floatText(hx, hy - 16, `${damage}`, 0xe8b04a, 16);
            // knocked away from whoever hit it
            const away = a ? Math.sign(hx - a.homeX) || -1 : -1;
            tween(200, (k) => (v.c.x = hx + away * 10 * Math.sin(k * Math.PI)), () => !v.c.destroyed && (v.c.x = hx));
            squash(v.c, 0.88, 1.08, 200);
            v.anim?.play('hit', { ms: 260 });
            shake = Math.max(shake, a ? 5 : 2);
            if (a && damage > 25) hitStop(50);
          }, lunge);
        },
        swap(i, j) {
          // line fights: two foes trade places (a push, or a hound running forward)
          const a = enemies[i];
          const b = enemies[j];
          if (!a || !b) return;
          [enemies[i], enemies[j]] = [b, a];
          const pa = plateFor.get(i);
          const pb = plateFor.get(j);
          plateFor.delete(i);
          plateFor.delete(j);
          if (pa) plateFor.set(j, pa);
          if (pb) plateFor.set(i, pb);
          regroup(null);
        },
        windup(slot, heavy, ms, glintMs, opts = {}) {
          // a hesitation: the ring stops part-way, waits, then closes
          const pauseAt = opts.pauseAt ?? 0;
          const pause = opts.pause ?? 0;
          const total = ms + pause;
          const progress = (t: number) => (t < pauseAt || !pause ? t / ms : t < pauseAt + pause ? pauseAt / ms : (t - pause) / ms);
          // the enemy draws back; a glint on it opens the parry window
          const t = enemies[slot];
          if (!t || !t.alive) return;
          const x0 = t.homeX;
          tween(total, (k) => (t.c.x = x0 + 10 * easeOut(Math.min(1, progress(k * total) * 1.3))), () => (t.c.x = x0));
          // a ring closes in on the enemy: when it closes, the blow lands. That is the moment.
          const at0 = t.anim?.eyeAt();
          const c0 = fx.toLocal(at0 ? t.c.toGlobal({ x: at0[0], y: at0[1] }) : t.c.toGlobal({ x: 0, y: -40 }));
          const ring = new Graphics();
          ring.blendMode = 'add';
          fx.addChild(ring);
          const ringColor = opts.unblockable ? 0xa060ff : heavy ? 0xff7a50 : 0xfff0c8;
          tween(
            total,
            (kt) => {
              if (ring.destroyed) return;
              const k = Math.min(1, progress(kt * total));
              const r = 48 - 40 * k;
              ring.clear();
              ring.circle(c0.x - 6, c0.y + 10, r).stroke({ width: 2 + 2 * k, color: ringColor, alpha: 0.25 + 0.65 * k });
              ring.circle(c0.x - 6, c0.y + 10, 8).stroke({ width: 1, color: ringColor, alpha: 0.35 });
              // a shape as well as a colour, for players who cannot tell red from violet:
              // an X on a blow that cannot be parried, two bars on a heavy one
              const cx = c0.x - 6;
              const cy = c0.y + 10;
              const ga = 0.5 + 0.5 * k;
              if (opts.unblockable)
                ring.moveTo(cx - 5, cy - 5).lineTo(cx + 5, cy + 5).moveTo(cx + 5, cy - 5).lineTo(cx - 5, cy + 5).stroke({ width: 2.2, color: ringColor, alpha: ga });
              else if (heavy) ring.rect(cx - 5, cy - 3.5, 10, 2.2).rect(cx - 5, cy + 1.3, 10, 2.2).fill({ color: ringColor, alpha: ga });
            },
            () => ring.destroy(),
          );
          const glintAt = glintMs ?? Math.max(0, ms - parryWindowMs(heavy));
          setTimeout(() => {
            // no glint on a blow that cannot be parried: nothing invites the press
            if (!t.alive || t.c.destroyed || opts.unblockable) return;
            const at = t.anim?.eyeAt();
            const p = at ? t.c.toGlobal({ x: at[0], y: at[1] }) : t.c.toGlobal({ x: 0, y: -40 });
            const local = fx.toLocal(p);
            const glint = softGlow(heavy ? 0xff6a40 : 0xffffff, 18, 18, 1);
            glint.blendMode = 'add';
            glint.position.set(local.x - 8, local.y + 6);
            fx.addChild(glint);
            const star = new Graphics().star(0, 0, 4, 9, 2).fill(0xffffff);
            star.blendMode = 'add';
            star.position.copyFrom(glint.position);
            fx.addChild(star);
            tween(260, (k) => {
              glint.alpha = 1 - k;
              star.alpha = 1 - k;
              star.scale.set(1 + k);
              star.rotation = k * 0.8;
            }, () => {
              glint.destroy();
              star.destroy();
            });
          }, glintAt);
        },
        grab(slot, ms) {
          // it lunges at him and holds on; then lets go (or is thrown off)
          const t = enemies[slot];
          if (!t || !t.alive) return;
          const reach = HERO_X + 34;
          t.anim?.play('attack', { ms: 260 });
          const from = t.c.x;
          tween(220, (k) => (t.c.x = from + (reach - from) * easeOut(k)));
          // then back to its own place in the line (not wherever it was standing)
          setTimeout(() => {
            if (t.c.destroyed) return;
            const at = t.c.x;
            tween(260, (k) => (t.c.x = at + (t.homeX - at) * easeInOut(k)), () => !t.c.destroyed && (t.c.x = t.homeX));
          }, ms);
          if (!heroDown) anim?.play('impact', { ms: Math.min(ms, 600) });
          shake = Math.max(shake, 3);
        },
        grabStruggle() {
          shake = Math.max(shake, 2.5);
          squash(hero.root, 1.06, 0.95, 120);
          burst(HERO_X + 20, GROUND_Y - 40, 5, 0xd8c8a8, 0.12, 0.0003, 2);
        },
        resist() {
          const t = target();
          if (t) floatText(t.c.x, t.footY - 110, 'Resists', 0xd8c8a8, 18);
        },
        parryFeedback(text) {
          floatText(HERO_X + 10, GROUND_Y - 96, text, 0xc8c0b0, 18);
        },
        parried() {
          const t = target();
          floatText(HERO_X + 10, GROUND_Y - 96, 'PARRY!', 0xfff0c0, 26);
          shockwave(HERO_X + 22, 0xffffff, 40, 260);
          shards(HERO_X + 24, GROUND_Y - 44, 14, 0xffffff, 0.35, false);
          flash.tint = 0xffffff;
          flash.alpha = Math.max(flash.alpha, 0.3);
          hitStop(120);
          if (t) squash(t.c, 0.86, 1.08, 240);
        },
        ember(enemyId, damage, embers) {
          const t = enemies.find((e) => e.alive && e.id === enemyId) ?? target();
          if (!t) return;
          const y = t.footY - (t.boss ? 60 : 34);
          burst(t.c.x, y, Math.min(12, 3 + embers), 0xff8a30, 0.08, -0.0005, 2);
          floatText(t.c.x + 14, y - 30, `${damage}`, 0xffa050, 12);
        },
        riposte(damage) {
          const t = target();
          if (!t || heroDown) return;
          anim?.play('slash', { ms: 320 });
          // a short backhanded cut, quicker than a strike
          const fromX = hero.root.x;
          tween(180, (k) => {
            hero.root.x = fromX + 22 * Math.sin(k * Math.PI);
            hero.sword.rotation = lerp(1.0, -1.4, k);
          }, () => (hero.sword.rotation = -0.5));
          setTimeout(() => {
            burst(t.c.x - 6, t.footY - 40, 8, 0xc0a080, 0.18, 0.0005, 2);
            floatText(t.c.x, t.footY - 96, `${damage}`, 0xd8b890, 14);
            squash(t.c, 0.9, 1.06, 160);
            hitStop(40);
          }, 90);
        },
        omen(damage, ward) {
          // the old sky answers: a bolt on every enemy
          flash.alpha = Math.max(flash.alpha, 0.35);
          shake = Math.max(shake, 8);
          hitStop(90);
          for (const t of enemies) {
            if (!t.alive) continue;
            const bolt = new Graphics()
              .moveTo(0, -GROUND_Y)
              .lineTo(-8, -GROUND_Y * 0.6)
              .lineTo(6, -GROUND_Y * 0.35)
              .lineTo(-4, -GROUND_Y * 0.15)
              .lineTo(0, 0)
              .stroke({ width: 3, color: 0xe8f0ff });
            bolt.position.set(t.c.x, t.footY - 20);
            fx.addChild(bolt);
            tween(350, (k) => (bolt.alpha = 1 - k), () => bolt.destroy());
            burst(t.c.x, t.footY - 20, 10, 0xd0e0ff, 0.2, 0.0004, 2);
          }
          floatText(STAGE_W * 0.72, GROUND_Y - 130, `${damage}`, 0xd8e4ff, 20);
          if (ward > 0) floatText(hero.root.x, GROUND_Y - 96, `+${ward} ward`, 0xbfd4ff, 13);
        },
        secondWind(healed) {
          // he straightens up: a rush of pale air around him
          burst(hero.root.x, GROUND_Y - 30, 26, 0xcfe8d8, 0.14, -0.0003, 2);
          squash(hero.root, 0.94, 1.08, 320);
          floatText(hero.root.x, GROUND_Y - 100, `second wind +${healed}`, 0x9fe0a0, 14);
        },
        danger(ratio) {
          danger = ratio < 0.3 ? Math.min(1, (0.3 - ratio) / 0.2) : 0;
        },
        spawn(ids) {
          for (const e of enemies) e.c.destroy({ children: true });
          for (const pl of plateFor.values()) {
            pl.c.destroy({ children: true });
            pl.aura?.destroy({ children: true });
          }
          plateFor.clear();
          enemies = ids.map((id, i) => {
            const def = getEnemy(id);
            const boss = def.tags.includes('boss');
            const kind = enemyKind(id, def.tags);
            // the two final bosses are figures of light, not silhouettes
            const look = BOSS_LOOK[id];
            const tone = look?.tone ?? ENEMY_TONE[kind];
            const c = id === 'vael-unbound' ? drawVael() : id === 'hesper' ? drawHesper() : drawEnemy(kind, theme.accent, tone);
            // big bosses get a softer rim or they wash out
            const r = rank(i, boss);
            const homeX = r.x;
            if (look?.scale) r.scale *= look.scale;
            c.scale.set(r.scale);
            if (look) {
              // the boss's own light, behind it
              const aura = softGlow(look.aura, 34, 52, 0.32);
              aura.blendMode = 'add';
              aura.position.set(0, -46);
              aura.label = 'boss-aura';
              c.addChildAt(aura, 0);
            }
            c.zIndex = r.z;
            c.position.set(STAGE_W + 60 + i * 40, r.y);
            c.alpha = 0;
            actors.addChild(c);
            const fromX = c.x;
            tween(boss ? 1400 : 600, (k) => {
              c.x = lerp(fromX, homeX, easeOut(k));
              c.alpha = Math.min(1, k * 2);
            });
            if (boss) {
              shake = Math.max(shake, 5);
              // the camera leans in on the boss as it arrives
              holdZoom = 0.09;
              focus = { x: homeX, y: GROUND_Y - 60 };
            }
            const marks = new Graphics();
            marks.position.set(0, boss ? -100 : -76);
            c.addChild(marks);
            const actor: EnemyActor = { id, c, homeX, footY: r.y, alive: true, boss, marks };
            // click an enemy to target it
            c.eventMode = 'static';
            c.cursor = 'pointer';
            // its place now, not at spawn: drags and swaps reorder the wave
            c.on('pointertap', () => actor.alive && onTargetRef.current?.(enemies.indexOf(actor)));
            // the drawn figure stands in until the animated one loads (the two final bosses stay light)
            if (id !== 'vael-unbound' && id !== 'hesper') {
              const look = FOE_LOOK[kind];
              void loadSheets(`enemies/${kind}`, kind === 'hound' ? (['idle'] as FoeAnim[]) : FOE_ANIMS).then((sheets) => {
                if (c.destroyed || !actor.alive) return;
                const anim = new FigureAnimator<FoeAnim>(sheets, BOSS_LOOK[id]?.tone ?? ENEMY_TONE[kind], () => 'idle', look.scale, false);
                if (look.nudge) anim.eyeNudge = look.nudge;
                for (const child of c.children) if (child !== marks && child.label !== 'boss-aura') child.visible = false;
                // two eyes drawn at the origin; each frame they are moved onto the head
                const eyeDots = new Graphics().circle(0, 0, 1.6).fill(theme.accent).circle(3.6, 0.4, 1.3).fill(theme.accent);
                const eyeGlow = softGlow(theme.accent, 6, 4, 0.8);
                eyeGlow.position.set(1.8, 0);
                const eyes = new Container();
                eyes.addChild(eyeGlow, eyeDots);
                const first = anim.eyeAt();
                eyes.position.set(first?.[0] ?? look.eyes[0], first?.[1] ?? look.eyes[1]);
                c.addChildAt(anim.sprite, 0);
                c.addChild(eyes);
                actor.anim = anim;
                actor.eyes = eyes;
              });
            }
            return actor;
          });
        },
        heroStrike(crit, damage, marks) {
          if (heroDown) return;
          bumpCombo();
          // every third blow, Ash darts in and bites
          if (dogRef.current && combo % 3 === 0) {
            const tg = target();
            if (tg) {
              const dx0 = dog.root.x;
              tween(
                460,
                (k) => {
                  const p = Math.sin(k * Math.PI);
                  dog.root.x = dx0 + (tg.homeX - 40 - dx0) * p;
                  dog.standing.y = -Math.abs(Math.sin(k * Math.PI * 3)) * 4;
                },
                () => (dog.root.x = dx0),
              );
              setTimeout(() => burst(tg.homeX - 20, tg.footY - 18, 8, 0x3a3028, 0.12, 0.0006, 2), 230);
            }
          }
          anim?.play(slashTurn++ % 2 ? 'slash2' : 'slash', { ms: crit ? 520 : 440 });
          const tm = target();
          if (tm && marks > 0) setTimeout(() => drawMarks(tm.marks, Math.min(8, marks)), 90);
          const t = target();
          const fromX = HERO_X;
          // the cloak snaps back as he lunges; dust kicks up at his feet
          tween(320, (k) => (hero.cloak.skew.x = -0.35 * Math.sin(k * Math.PI)));
          burst(fromX - 4, GROUND_Y - 2, 5, 0x6a6058, 0.06, 0.0002, 2);
          squash(hero.root, 1.08, 0.94, 160);
          // a pale arc where the blade passes
          const trail = new Graphics()
            .arc(0, 0, 36, -1.3, 0.9)
            .stroke({ width: crit ? 5 : 3, color: crit ? 0xffe0a0 : 0xe8e2d4, alpha: 0.7 });
          trail.position.set(fromX + 40, GROUND_Y - 38);
          trail.alpha = 0;
          fx.addChild(trail);
          tween(
            260,
            (k) => (trail.alpha = k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7),
            () => trail.destroy(),
          );
          tween(260, (k) => {
            const p = k < 0.35 ? easeOut(k / 0.35) : 1 - easeInOut((k - 0.35) / 0.65);
            hero.root.x = fromX + 34 * p;
            hero.sword.rotation = lerp(-1.6, 1.0, Math.min(1, k / 0.4));
            if (k === 1) hero.sword.rotation = -0.5;
          });
          if (!t) return;
          const hx = t.homeX - 6;
          const hy = t.footY - (t.boss ? 70 : 38);
          setTimeout(() => {
            burst(hx, hy, crit ? 22 : 9, crit ? 0xffd77a : 0xf2efe6, crit ? 0.32 : 0.2, 0.0006, crit ? 3 : 2);
            floatText(hx, hy - 16, crit ? `${damage}!` : `${damage}`, crit ? 0xffd77a : 0xe8e2d4, crit ? 22 : 15);
            const ex = t.homeX;
            tween(
              180,
              (k) => {
                t.c.x = ex + 8 * Math.sin(k * Math.PI);
              },
              () => !t.c.destroyed && (t.c.x = ex),
            );
            squash(t.c, crit ? 0.8 : 0.9, crit ? 1.12 : 1.06, crit ? 260 : 180);
            t.anim?.play('hit', { ms: 260 });
            if (crit) {
              shake = Math.max(shake, 7);
              flash.alpha = 0.22;
              hitStop(70);
              punch(hx, hy, 0.05);
            }
          }, 90);
        },
        enemyStrike(damage, absorbed, burden, blocked) {
          if (damage > 0) {
            combo = 0;
            comboShow = Math.min(comboShow, 300);
          }
          target()?.anim?.play('attack', { ms: 340 });
          if (!heroDown && anim) {
            if (blocked) anim.play('block', { ms: 380 });
            else if (damage > 0) anim.play('impact', { ms: 360 });
          }
          const t = target();
          if (!t) return;
          burdenShown = burden;
          if (absorbed > 0) setTimeout(() => burst(HERO_X + 14, GROUND_Y - 44, 10, 0xbfd4ff, 0.15, 0, 2), 100);
          // from its own place in the line, wherever a grab or a lunge left it
          const fromX = t.homeX;
          tween(240, (k) => {
            const p = k < 0.4 ? easeOut(k / 0.4) : 1 - easeInOut((k - 0.4) / 0.6);
            t.c.x = fromX - 28 * p;
          });
          setTimeout(() => {
            burst(HERO_X + 6, GROUND_Y - 40, 8, 0xb0302a, 0.18, 0.0008);
            if (blocked) {
              // the shield turns it aside: a pale arc and sparks in front of Aren
              const arc = new Graphics().arc(0, 0, 22, -1.2, 1.2).stroke({ width: 4, color: 0xdfe8f2 });
              arc.position.set(hero.root.x + 10, GROUND_Y - 38);
              fx.addChild(arc);
              tween(300, (k) => (arc.alpha = 1 - k), () => arc.destroy());
              burst(hero.root.x + 30, GROUND_Y - 40, 10, 0xdfe8f2, 0.2, 0.0006, 2);
              floatText(HERO_X, GROUND_Y - 84, 'blocked', 0xdfe8f2, 13);
            } else if (damage > 0) floatText(HERO_X, GROUND_Y - 84, `-${damage}`, 0xd0503f, 15);
            else floatText(HERO_X, GROUND_Y - 84, 'warded', 0xbfd4ff, 13);
            shake = Math.max(shake, 3);
            if (damage > 0) {
              squash(hero.root, 0.92, 1.05, 180);
              if (damage > 25) hitStop(40);
            }
            tween(260, (k) => (hero.cloak.skew.x = 0.3 * Math.sin(k * Math.PI)));
            const hx = hero.root.x;
            tween(200, (k) => {
              hero.root.x = hx - 6 * Math.sin(k * Math.PI);
            });
          }, 100);
        },
        settled() {
          // the screen can fall behind the clock (hit-stops, a held zoom, a slow machine):
          // wait for the dying to finish, then a breath
          return new Promise<void>((resolve) => {
            const start = performance.now();
            const check = () => {
              if (!alive || (dying === 0 && performance.now() - lastDeath > 350) || performance.now() - start > 4000) resolve();
              else setTimeout(check, 60);
            };
            check();
          });
        },
        enemyDeath() {
          const t = target();
          if (!t) return;
          t.alive = false;
          dying++;
          lastDeath = performance.now();
          const c = t.c;
          // a figure with no death of its own (the hounds: their death sheet is a kneeling
          // man) freezes and slumps into the ash
          const slump = !!t.anim && !t.anim.has('death');
          if (slump) t.anim!.freeze();
          else t.anim?.play('death', { hold: true, ms: t.boss ? 1300 : 650 });
          const sy = c.scale.y;
          t.marks.clear();
          burst(c.x, t.footY - 24 * c.scale.y, t.boss ? 50 : 18, 0x3a3530, 0.12, -0.0002, 3);
          // the body comes apart as ash and a few embers that drift up
          for (let i = 0; i < (t.boss ? 60 : 22); i++) {
            const g = new Graphics().rect(-1, -1, 2, 2).fill(i % 5 === 0 ? theme.accent : 0x2a2622);
            g.position.set(c.x + (Math.random() - 0.5) * 24 * c.scale.y, t.footY - Math.random() * 60 * c.scale.y);
            fx.addChild(g);
            const life = 900 + Math.random() * 900;
            particles.push({ g, vx: -0.01 + Math.random() * 0.03, vy: -0.02 - Math.random() * 0.04, gravity: -0.00001, life, maxLife: life });
          }
          if (t.boss) {
            hitStop(180);
            punch(c.x, t.footY - 60, 0.08);
          }
          tween(
            t.boss ? 1400 : 700,
            (k) => {
              c.alpha = 1 - k;
              c.y = t.footY + 10 * k;
              if (!t.anim) c.rotation = 0.15 * k;
              if (slump) c.scale.y = sy * (1 - 0.55 * easeOut(k));
            },
            () => {
              dying = Math.max(0, dying - 1);
              c.destroy({ children: true });
            },
          );
          if (t.boss) shake = Math.max(shake, 9);
        },
        judgment(damage) {
          const t = target();
          const x = t ? t.homeX : STAGE_W * 0.66;
          const topY = -SKY_ABOVE - 10;
          // 1. the marks flare
          if (t) {
            t.marks.alpha = 1;
            tween(120, (k) => t.marks.scale.set(1 + k * 0.6), () => t.marks.clear());
          }
          // 2. a sigil turns on the ground beneath the enemy
          const sigil = new Graphics();
          sigil.blendMode = 'add';
          sigil.position.set(x, (t?.footY ?? GROUND_Y) - 1);
          fx.addChild(sigil);
          tween(
            900,
            (k) => {
              if (sigil.destroyed) return;
              const r = 20 + 30 * easeOut(Math.min(1, k * 2));
              sigil.clear();
              sigil.ellipse(0, 0, r, r * 0.24).stroke({ width: 1.6, color: 0xffe6a0, alpha: 1 - k });
              sigil.ellipse(0, 0, r * 0.72, r * 0.72 * 0.24).stroke({ width: 1, color: 0xffe6a0, alpha: (1 - k) * 0.8 });
              for (let i = 0; i < 12; i++) {
                const ang = (i / 12) * Math.PI * 2 + k * 2.2;
                const ix = Math.cos(ang) * r * 0.86;
                const iy = Math.sin(ang) * r * 0.86 * 0.24;
                sigil.moveTo(ix, iy - 1.5).lineTo(ix, iy + 1.5).stroke({ width: 1.4, color: 0xfff4d0, alpha: 1 - k });
              }
            },
            () => sigil.destroy(),
          );
          // 3. a column of light falls from the top of the sky
          const glow = new Graphics().rect(-26, 0, 52, GROUND_Y - topY).fill({ color: 0xffc860, alpha: 0.55 });
          glow.filters = [softBlur(14)];
          const core = new Graphics().rect(-6, 0, 12, GROUND_Y - topY).fill({ color: 0xfffbe8, alpha: 1 });
          core.filters = [softBlur(2)];
          const column = new Container();
          column.addChild(glow, core);
          column.blendMode = 'add';
          column.position.set(x, topY);
          column.scale.y = 0;
          fx.addChild(column);
          tween(
            820,
            (k) => {
              column.scale.y = Math.min(1, k / 0.16);
              column.scale.x = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
              column.alpha = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
            },
            () => column.destroy({ children: true }),
          );
          // 4. the strike
          setTimeout(() => {
            flash.tint = 0xffe0a0;
            flash.alpha = Math.max(flash.alpha, 0.35);
            shockwave(x, 0xffe0a0, 90);
            groundLight(x, 0xffd080, 1.3);
            shards(x, (t?.footY ?? GROUND_Y) - 10, 22, 0xfff0c0, 0.35);
            burst(x, (t?.footY ?? GROUND_Y) - 40, 18, 0xffe0a0, 0.18, 0.0002, 2);
            // dust of light drifting up after
            for (let i = 0; i < 14; i++) burst(x + (Math.random() - 0.5) * 40, (t?.footY ?? GROUND_Y) - Math.random() * 60, 1, 0xffe6a0, 0.02, -0.00012, 1.6);
            floatText(x, (t?.footY ?? GROUND_Y) - (t?.boss ? 120 : 96), `${damage}`, 0xffe9a8, 26);
            shake = Math.max(shake, 6);
            hitStop(120);
            punch(x, (t?.footY ?? GROUND_Y) - 50, 0.07);
            if (t) squash(t.c, 0.82, 1.15, 300);
            setTimeout(() => (flash.tint = 0xffffff), 300);
          }, 130);
        },
        unchain(damage) {
          const t = target();
          const x = t ? t.homeX : STAGE_W * 0.66;
          const fromX = hero.root.x + 12;
          const fromY = GROUND_Y - 42;
          const toY = (t?.footY ?? GROUND_Y) - (t?.boss ? 60 : 38);
          // 1. the chains whip out from Aren to the enemy
          const chain = new Graphics();
          const heat = new Graphics();
          heat.blendMode = 'add';
          heat.filters = [softBlur(6)];
          fx.addChild(heat, chain);
          const pointAt = (p: number, whip: number): [number, number] => {
            const cx = (fromX + x) / 2;
            const cy = Math.min(fromY, toY) - 40 + whip;
            const u = 1 - p;
            return [u * u * fromX + 2 * u * p * cx + p * p * x, u * u * fromY + 2 * u * p * cy + p * p * toY];
          };
          // each step starts when the last one ends (fight time, so hit-stop slows them all alike)
          const wrap = () =>
            tween(
              140,
              (k) => {
                if (chain.destroyed) return;
                chain.clear();
                heat.clear();
                for (let r = 0; r < 3; r++) {
                  const rx = 26 - 8 * k;
                  for (let i = 0; i < 14; i++) {
                    const ang = (i / 14) * Math.PI * 2;
                    link(chain, x + Math.cos(ang) * rx, toY - 14 + r * 14 + Math.sin(ang) * rx * 0.28, ang + Math.PI / 2, i % 2 === 1, 0x6a5444, 0.6 + 0.4 * k);
                  }
                }
              },
              () => shatter(),
            );
          tween(
            280,
            (k) => {
              if (chain.destroyed) return;
              chain.clear();
              heat.clear();
              const reach = easeOut(k);
              const whip = Math.sin(k * Math.PI * 2) * 18 * (1 - k);
              const n = 26;
              for (let i = 0; i <= n * reach; i++) {
                const p = i / n;
                const [px, py] = pointAt(p, whip);
                const [qx, qy] = pointAt(Math.min(1, p + 0.01), whip);
                link(chain, px, py, Math.atan2(qy - py, qx - px), i % 2 === 1, 0x6a5444, 0.4 + 0.6 * p);
                if (i % 2 === 0) heat.circle(px, py, 4).fill({ color: 0xff7a30, alpha: 0.25 });
              }
            },
            () => wrap(),
          );
          // 3. they break: sparks, falling iron, a burst of heat
          const shatter = () => {

                chain.destroy();
                heat.destroy();
                flash.tint = 0xff8040;
                flash.alpha = Math.max(flash.alpha, 0.3);
                shockwave(x, 0xff8a40, 80);
                groundLight(x, 0xff6a30, 1.1);
                shards(x, toY, 26, 0xffa050, 0.4, false);
                for (let i = 0; i < 16; i++) {
                  const g = new Graphics();
                  link(g, 0, 0, Math.random() * 6, i % 2 === 1, 0x5a4434, 0.8);
                  g.position.set(x + (Math.random() - 0.5) * 30, toY + (Math.random() - 0.5) * 30);
                  fx.addChild(g);
                  const life = 600 + Math.random() * 400;
                  particles.push({ g, vx: (Math.random() - 0.5) * 0.25, vy: -0.1 - Math.random() * 0.15, gravity: 0.0009, life, maxLife: life });
                }
                floatText(x, (t?.footY ?? GROUND_Y) - 100, `${damage}`, 0xff9a60, 26);
                shake = Math.max(shake, 10);
                hitStop(130);
                punch(x, (t?.footY ?? GROUND_Y) - 50, 0.07);
                if (t) squash(t.c, 0.78, 1.12, 280);
                setTimeout(() => (flash.tint = 0xffffff), 300);
          };
          burdenShown = 0;
        },
        prayer(heal, ward, smite) {
          halo.position.set(hero.root.x, GROUND_Y - 34);
          tween(900, (k) => (halo.alpha = Math.sin(k * Math.PI) * 0.9));
          burst(hero.root.x, GROUND_Y - 70, 10, 0xffe2a0, 0.06, -0.0001, 2);
          if (heal > 0) floatText(hero.root.x - 20, GROUND_Y - 96, `+${heal}`, 0x9fe0a0, 14);
          if (ward > 0) floatText(hero.root.x + 20, GROUND_Y - 96, `+${ward} ward`, 0xbfd4ff, 13);
          const t = target();
          if (smite > 0 && t) {
            // the old sky strikes: a forked bolt that flickers twice, then scorches the ground
            const x = t.homeX;
            const y = t.footY - (t.boss ? 50 : 30);
            const bolt = new Graphics();
            const glowB = new Graphics();
            glowB.filters = [softBlur(6)];
            glowB.blendMode = 'add';
            bolt.blendMode = 'add';
            fx.addChild(glowB, bolt);
            const draw = () => {
              if (bolt.destroyed) return;
              bolt.clear();
              glowB.clear();
              const main = jagged(x + (Math.random() - 0.5) * 60, -SKY_ABOVE - 10, x, y, 90);
              strokePath(glowB, main, 9, 0xc8d8ff, 0.8);
              strokePath(bolt, main, 2.4, 0xffffff);
              // one or two forks off the main stroke
              for (let f = 0; f < 2; f++) {
                const from = main[Math.floor(main.length * (0.3 + Math.random() * 0.4))];
                const fork = jagged(from[0], from[1], from[0] + (Math.random() - 0.5) * 120, from[1] + 40 + Math.random() * 50, 30);
                strokePath(glowB, fork, 5, 0xc8d8ff, 0.5);
                strokePath(bolt, fork, 1.2, 0xf0f4ff, 0.9);
              }
            };
            draw();
            flash.alpha = Math.max(flash.alpha, 0.3);
            tween(
              320,
              (k) => {
                if (k > 0.35 && k < 0.45) draw();
                const on = k < 0.2 || (k > 0.35 && k < 0.6);
                bolt.alpha = glowB.alpha = on ? 1 : 0.15 * (1 - k);
              },
              () => {
                bolt.destroy();
                glowB.destroy();
              },
            );
            shards(x, y, 14, 0xe0e8ff, 0.3, false);
            groundLight(x, 0xb8c8ff, 1);
            const scorch = new Graphics().ellipse(x, t.footY - 1, 18, 4).fill({ color: 0x000000, alpha: 0.6 });
            scorch.filters = [softBlur(3)];
            fx.addChild(scorch);
            tween(1400, (k) => (scorch.alpha = 1 - k), () => scorch.destroy());
            shake = Math.max(shake, 4);
            floatText(x, t.footY - 90, `${smite}`, 0xe8eeff, 18);
          }
        },
        ability(rawId, damage) {
          // newer abilities borrow the look of the one closest to them
          const id: string = ABILITY_LOOK[rawId as AbilityId] ?? rawId;
          if (!heroDown) {
            if (id === 'desperate-plea') anim?.play('kneel', { hold: true });
            else if (rawId === 'take-penance') anim?.play('impact', { ms: 520 });
            else anim?.play(id === 'shield-bash' || rawId === 'counter-guard' ? 'block' : 'slash2', { ms: 480 });
          }
          const color = ABILITY_COLOR[rawId as AbilityId] ?? 0xffffff;
          if (rawId === 'blinding-flash') {
            // the whole field goes white, and stays white a moment
            flash.tint = 0xffffff;
            flash.alpha = 0.85;
            tween(380, () => (flash.alpha = Math.max(flash.alpha, 0.8)));
            for (const e of enemies) if (e.alive) squash(e.c, 1.08, 0.92, 260);
          }
          if (rawId === 'take-penance') {
            burst(HERO_X + 6, GROUND_Y - 40, 26, 0xb0281a, 0.14, 0.0002, 2);
            shake = Math.max(shake, 5);
          }
          const hx = hero.root.x;
          // every ability opens the same way: a ring at his feet and light rising around him
          shockwave(hx, color, 46, 380);
          for (let i = 0; i < 12; i++) {
            const g = new Graphics().rect(-0.8, -6, 1.6, 12).fill({ color, alpha: 0.9 });
            g.blendMode = 'add';
            g.position.set(hx + (Math.random() - 0.5) * 34, GROUND_Y - Math.random() * 20);
            fx.addChild(g);
            const life = 380 + Math.random() * 300;
            particles.push({ g, vx: 0, vy: -0.12 - Math.random() * 0.12, gravity: 0, life, maxLife: life });
          }
          flash.tint = color;
          flash.alpha = Math.max(flash.alpha, 0.18);
          setTimeout(() => (flash.tint = 0xffffff), 250);
          const t = target();

          // the newer abilities' own touches, on top of their borrowed look
          const fadeOut = (g: Container, ms: number, peak = 1) => tween(ms, (k) => (g.alpha = peak * (1 - k) ** 1.5), () => g.destroy({ children: true }));
          switch (rawId) {
            case 'sunlance': {
              // a gold beam through the line of them
              const beam = new Graphics().rect(hx + 16, GROUND_Y - 46, STAGE_W - hx, 5).fill({ color: 0xffe6a0, alpha: 0.9 });
              beam.rect(hx + 16, GROUND_Y - 44.5, STAGE_W - hx, 2).fill({ color: 0xffffff, alpha: 1 });
              beam.blendMode = 'add';
              fx.addChild(beam);
              fadeOut(beam, 420);
              for (const e of enemies) if (e.alive) shards(e.c.x, e.footY - 44, 8, 0xffe6a0, 0.3, false);
              break;
            }
            case 'high-noon': {
              // the sun stands overhead, and its light comes down on him
              const sun = softGlow(0xfff0c0, 40, 40, 0.9);
              sun.position.set(hx + 20, GROUND_Y - 190);
              sun.blendMode = 'add';
              const shaft = new Graphics().poly([hx + 4, GROUND_Y - 190, hx + 36, GROUND_Y - 190, hx + 60, GROUND_Y, hx - 20, GROUND_Y]).fill({ color: 0xffe0a0, alpha: 0.16 });
              shaft.blendMode = 'add';
              fx.addChild(shaft, sun);
              fadeOut(sun, 2200);
              fadeOut(shaft, 1600);
              groundLight(hx + 20, 0xffe0a0, 1);
              break;
            }
            case 'chain-storm': {
              // a ring of links swings out from him
              const ring = new Graphics();
              fx.addChild(ring);
              tween(
                520,
                (k) => {
                  if (ring.destroyed) return;
                  ring.clear();
                  const r = 20 + 220 * easeOut(k);
                  for (let i = 0; i < 18; i++) {
                    const a = (i / 18) * Math.PI - Math.PI;
                    link(ring, hx + Math.cos(a) * r, GROUND_Y - 30 + Math.sin(a) * r * 0.25, a + Math.PI / 2, i % 2 === 1, 0xd0683c, 1 - k);
                  }
                },
                () => ring.destroy(),
              );
              break;
            }
            case 'take-penance': {
              // the chains pulled tight across him
              const wrap = new Graphics();
              for (let i = 0; i < 9; i++) {
                const y = GROUND_Y - 20 - i * 5;
                link(wrap, hx + 2 + (i % 2 ? -6 : 6), y, Math.PI / 2 + (i % 2 ? 0.4 : -0.4), i % 2 === 1, 0xc03a28, 1);
              }
              fx.addChild(wrap);
              fadeOut(wrap, 1500);
              break;
            }
            case 'sanctuary': {
              // a pale dome over him
              const dome = new Graphics().ellipse(hx + 6, GROUND_Y, 44, 58).stroke({ width: 2, color: 0xd8e4ff, alpha: 0.8 });
              dome.ellipse(hx + 6, GROUND_Y, 44, 10).stroke({ width: 1.5, color: 0xd8e4ff, alpha: 0.6 });
              dome.blendMode = 'add';
              const inner = softGlow(0xbfd4ff, 40, 50, 0.25);
              inner.position.set(hx + 6, GROUND_Y - 24);
              inner.blendMode = 'add';
              fx.addChild(inner, dome);
              fadeOut(dome, 1400);
              fadeOut(inner, 1400);
              break;
            }
            case 'hymn-of-mending': {
              // pale green motes rise around him
              for (let i = 0; i < 26; i++) {
                const g = softGlow(0xa8f0a0, 2.5, 2.5, 0.9);
                g.blendMode = 'add';
                g.position.set(hx + (Math.random() - 0.5) * 50, GROUND_Y - Math.random() * 30);
                fx.addChild(g);
                const life = 1200 + Math.random() * 900;
                particles.push({ g: g as unknown as Graphics, vx: (Math.random() - 0.5) * 0.01, vy: -0.03 - Math.random() * 0.03, gravity: 0, life, maxLife: life });
              }
              break;
            }
            case 'last-rites': {
              // a white column falls from the sky onto the one being judged
              if (!t) break;
              const x = t.c.x;
              // drawn around its own centre, so it narrows in place
              const col = new Graphics().rect(-9, -SKY_ABOVE, 18, GROUND_Y + SKY_ABOVE).fill({ color: 0xffffff, alpha: 0.75 });
              col.rect(-3, -SKY_ABOVE, 6, GROUND_Y + SKY_ABOVE).fill({ color: 0xffffff, alpha: 1 });
              col.position.x = x;
              col.blendMode = 'add';
              fx.addChild(col);
              tween(700, (k) => !col.destroyed && (col.scale.x = 1 - 0.8 * k));
              fadeOut(col, 800);
              groundLight(x, 0xffffff, 1);
              shockwave(x, 0xffffff, 60);
              break;
            }
            case 'counter-guard': {
              // a bright arc of a shield before him
              const arc = new Graphics().arc(hx + 18, GROUND_Y - 38, 30, -1.1, 1.1).stroke({ width: 3, color: 0xdfe8f2, alpha: 0.9 });
              arc.blendMode = 'add';
              fx.addChild(arc);
              fadeOut(arc, 1100);
              break;
            }
            case 'sunder':
              // the plates give: grey shards fly off it
              if (t) setTimeout(() => shards(t.c.x, t.footY - 40, 18, 0x9aa4ad, 0.45, true), 150);
              break;
          }

          if (id === 'steady-strike' && t) {
            // a lunge with afterimages, a great white crescent, cracks and dust
            const fromX = hx;
            const ghosts: Graphics[] = [];
            tween(
              320,
              (k) => {
                const p = k < 0.4 ? easeOut(k / 0.4) : 1 - easeInOut((k - 0.4) / 0.6);
                hero.root.x = fromX + 60 * p;
                if (k < 0.4 && Math.random() < 0.6) {
                  const ghost = new Graphics().ellipse(0, -34, 10, 30).fill({ color: 0xffffff, alpha: 0.18 });
                  ghost.blendMode = 'add';
                  ghost.position.set(hero.root.x - 8, GROUND_Y);
                  fx.addChild(ghost);
                  ghosts.push(ghost);
                  tween(220, (q) => (ghost.alpha = 1 - q), () => ghost.destroy());
                }
              },
            );
            setTimeout(() => {
              const x = t.homeX;
              const crescent = new Graphics();
              crescent.blendMode = 'add';
              fx.addChild(crescent);
              tween(
                260,
                (k) => {
                  if (crescent.destroyed) return;
                  crescent.clear();
                  crescent.arc(x - 30, t.footY - 44, 46, -1.6 + k * 0.6, 0.9 + k * 0.6).stroke({ width: 9 * (1 - k) + 1, color: 0xffffff, alpha: 1 - k });
                  crescent.arc(x - 30, t.footY - 44, 40, -1.4 + k * 0.6, 0.8 + k * 0.6).stroke({ width: 3, color: 0xfff4d0, alpha: (1 - k) * 0.8 });
                },
                () => crescent.destroy(),
              );
              // cracks running out from the blow
              const cracks = new Graphics();
              for (let i = 0; i < 6; i++) {
                const dir = (i / 5 - 0.5) * 2.6;
                strokePath(cracks, jagged(x, t.footY, x + Math.sin(dir) * 70, t.footY + 6 - Math.abs(Math.cos(dir)) * 4, 10), 1.4, 0x0a0806, 0.9);
              }
              fx.addChild(cracks);
              tween(1100, (k) => (cracks.alpha = 1 - k * k), () => cracks.destroy());
              burst(x, t.footY - 4, 22, 0x6a6058, 0.12, 0.0002, 3);
              shards(x, t.footY - 44, 16, 0xffffff, 0.4, false);
              shockwave(x, 0xffffff, 70);
              groundLight(x, 0xfff0d0, 0.9);
              floatText(x, t.footY - 100, `${damage}!`, 0xffffff, 28);
              squash(t.c, 0.75, 1.15, 300);
              shake = Math.max(shake, 11);
              hitStop(150);
              punch(x, t.footY - 50, 0.08);
              void ghosts;
            }, 130);
          }

          if (id === 'dawn-spear' && t) {
            // a lance of light forms above him, takes aim and flies, leaving a trail
            const spear = new Container();
            const shaft = new Graphics().moveTo(-34, 0).lineTo(30, 0).stroke({ width: 3, color: 0xfff6d8, cap: 'round' });
            const head = new Graphics().poly([30, -5, 44, 0, 30, 5]).fill(0xffffff);
            const glow = new Graphics().moveTo(-34, 0).lineTo(44, 0).stroke({ width: 12, color: 0xffd070, alpha: 0.6, cap: 'round' });
            glow.filters = [softBlur(6)];
            spear.addChild(glow, shaft, head);
            spear.blendMode = 'add';
            spear.position.set(hx, GROUND_Y - 110);
            spear.alpha = 0;
            fx.addChild(spear);
            const toX = t.homeX;
            const toY = t.footY - (t.boss ? 60 : 40);
            spear.rotation = Math.atan2(toY - spear.y, toX - spear.x);
            tween(
              180,
              (k) => {
                spear.alpha = k;
                spear.scale.set(0.4 + 0.6 * k);
              },
              () => {
                const x0 = spear.x;
                const y0 = spear.y;
                tween(
                  140,
                  (k) => {
                    const e = k * k;
                    spear.x = lerp(x0, toX, e);
                    spear.y = lerp(y0, toY, e);
                    const trail = new Graphics().moveTo(-40, 0).lineTo(20, 0).stroke({ width: 4, color: 0xffd890, alpha: 0.5, cap: 'round' });
                    trail.blendMode = 'add';
                    trail.position.set(spear.x, spear.y);
                    trail.rotation = spear.rotation;
                    fx.addChild(trail);
                    tween(200, (q) => (trail.alpha = 1 - q), () => trail.destroy());
                  },
                  () => {
                    shards(toX, toY, 18, 0xfff0c0, 0.35, false);
                    burst(toX, toY, 14, 0xffe0a0, 0.2, 0.0002, 2);
                    tween(160, (k) => (spear.alpha = 1 - k), () => spear.destroy({ children: true }));
                  },
                );
              },
            );
          }

          if (id === 'shoulder-chains') {
            // chains rise from the ground and spiral up around him, glowing hot
            const coil = new Graphics();
            const heat = new Graphics();
            heat.blendMode = 'add';
            heat.filters = [softBlur(5)];
            fx.addChild(heat, coil);
            tween(
              360,
              (k) => {
                if (coil.destroyed) return;
                coil.clear();
                heat.clear();
                const n = Math.floor(30 * k);
                for (let i = 0; i < n; i++) {
                  const a = i * 0.55;
                  const lx = hx + Math.cos(a) * 22;
                  const ly = GROUND_Y - 4 - i * 2.4 + Math.sin(a) * 6;
                  link(coil, lx, ly, a + Math.PI / 2, i % 2 === 1, 0x7a5a44, 0.5 + 0.5 * (i / 30));
                  if (i % 2 === 0) heat.circle(lx, ly, 5).fill({ color: 0xff6a20, alpha: 0.3 });
                }
              },
              () => {
                tween(160, (k) => (coil.alpha = heat.alpha = 1 - k), () => {
                  coil.destroy();
                  heat.destroy();
                });
              },
            );
            shake = Math.max(shake, 5);
          }

          if (id === 'desperate-plea') {
            // a soft column falls on him; gold motes circle as he prays
            const beam = new Graphics().rect(-30, -SKY_ABOVE - 10, 60, GROUND_Y + SKY_ABOVE + 10).fill({ color: 0xfff2d0, alpha: 0.35 });
            beam.filters = [softBlur(16)];
            beam.blendMode = 'add';
            beam.x = hx;
            fx.addChild(beam);
            tween(1100, (k) => (beam.alpha = Math.sin(k * Math.PI)), () => beam.destroy());
            const motes: Graphics[] = [];
            for (let i = 0; i < 14; i++) {
              const m = new Graphics().circle(0, 0, 1.6).fill(0xffe8a0);
              m.blendMode = 'add';
              fx.addChild(m);
              motes.push(m);
            }
            tween(
              1100,
              (k) => {
                motes.forEach((m, i) => {
                  const a = k * 7 + (i / motes.length) * Math.PI * 2;
                  m.position.set(hx + Math.cos(a) * (28 - 10 * k), GROUND_Y - 20 - k * 50 - i * 2 + Math.sin(a) * 6);
                  m.alpha = Math.sin(k * Math.PI);
                });
              },
              () => motes.forEach((m) => m.destroy()),
            );
            setTimeout(() => anim?.rest(), 1100);
          }

          if (id === 'shield-bash' && t) {
            // a heavy shove: a wave off the shield, the enemy thrown back, stars round its head
            const fromX = hx;
            tween(260, (k) => (hero.root.x = fromX + 48 * Math.sin(k * Math.PI)));
            setTimeout(() => {
              const x = t.homeX;
              for (let w = 0; w < 3; w++) {
                const wave = new Graphics();
                wave.blendMode = 'add';
                fx.addChild(wave);
                tween(
                  300 + w * 60,
                  (k) => {
                    if (wave.destroyed) return;
                    wave.clear();
                    wave.arc(x - 30 + k * 50 + w * 8, t.footY - 40, 22 + w * 6, -1.1, 1.1).stroke({ width: 4 - w, color: 0xdfe8f2, alpha: (1 - k) * (1 - w * 0.25) });
                  },
                  () => wave.destroy(),
                );
              }
              burst(x - 10, t.footY - 4, 14, 0x6a6058, 0.12, 0.0003, 3);
              shards(x - 14, t.footY - 40, 12, 0xeef4ff, 0.3, false);
              floatText(x, t.footY - 100, `${damage}`, 0xdfe8f2, 22);
              // knocked back, then it steps back into its place
              const ex = t.homeX;
              tween(420, (k) => (t.c.x = ex + 24 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5) * (1 - k)), () => !t.c.destroyed && (t.c.x = ex));
              squash(t.c, 0.8, 1.12, 280);
              shake = Math.max(shake, 8);
              hitStop(100);
              // stunned: little stars circle the enemy's head
              const stars = new Graphics();
              fx.addChild(stars);
              const headY = t.footY - (t.boss ? 150 : 82);
              tween(
                1200,
                (k) => {
                  if (stars.destroyed) return;
                  stars.clear();
                  for (let i = 0; i < 3; i++) {
                    const a = k * 10 + (i / 3) * Math.PI * 2;
                    const sx = t.c.x + Math.cos(a) * 14;
                    const sy = headY + Math.sin(a) * 4;
                    stars.star(sx, sy, 4, 3.2, 1.4).fill({ color: 0xfff0b0, alpha: 1 - k * k });
                  }
                },
                () => stars.destroy(),
              );
            }, 120);
          }
        },
        merc(damage) {
          const t = target();
          if (!t || !mercRef.current) return;
          mercAnim?.play('attack', { ms: 420 });
          const fromX = merc.x;
          if (mercRef.current === 'archer' || mercRef.current === 'whisperer' || mercRef.current === 'sister') {
            // a missile: arrow, hex or light
            const color = mercRef.current === 'archer' ? 0xd8c8a8 : mercRef.current === 'whisperer' ? 0xb080e0 : 0xffe08a;
            const bolt = new Graphics().circle(0, 0, mercRef.current === 'archer' ? 1.5 : 3).fill(color);
            bolt.position.set(fromX + 10, GROUND_Y - 40);
            fx.addChild(bolt);
            tween(200, (k) => (bolt.x = lerp(fromX + 10, t.homeX, k)), () => bolt.destroy());
          } else {
            // shield and spear run in, strike, and fall back beside Aren
            tween(380, (k) => (merc.x = fromX + (t.homeX - 34 - fromX) * Math.sin(k * Math.PI)), () => (merc.x = fromX));
          }
          setTimeout(() => floatText(t.homeX + 12, t.footY - 70, `${damage}`, 0xc8c0b0, 12), 200);
        },
        defense(kind, damage, heal) {
          const t = target();
          if (kind === 'tower' || kind === 'archer') {
            // an arrow from the walls behind Aren
            const fromX = kind === 'tower' ? 40 : HERO_X - 60;
            const fromY = kind === 'tower' ? GROUND_Y - 140 : GROUND_Y - 60;
            const toX = t ? t.homeX : STAGE_W * 0.7;
            const arrow = new Graphics().moveTo(0, 0).lineTo(18, 0).stroke({ width: 2, color: 0xd8c8a8 });
            arrow.position.set(fromX, fromY);
            fx.addChild(arrow);
            tween(
              220,
              (k) => {
                arrow.x = lerp(fromX, toX, k);
                arrow.y = lerp(fromY, (t?.footY ?? GROUND_Y) - 40, k) - Math.sin(k * Math.PI) * 30;
                arrow.rotation = Math.atan2((t?.footY ?? GROUND_Y) - 40 - fromY, toX - fromX) + (k - 0.5) * 0.6;
              },
              () => {
                arrow.destroy();
                if (damage > 0) floatText(toX, (t?.footY ?? GROUND_Y) - 86, `${damage}`, 0xd8c8a8, 13);
              },
            );
          } else if (kind === 'stakes' && t) {
            burst(t.homeX, t.footY - 6, 8, 0x8a7a60, 0.12, 0.0006, 2);
            floatText(t.homeX, t.footY - 70, `${damage}`, 0xb8a070, 12);
          } else if (kind === 'bell') {
            halo.position.set(hero.root.x, GROUND_Y - 34);
            tween(800, (k) => (halo.alpha = Math.sin(k * Math.PI) * 0.7));
            if (heal > 0) floatText(hero.root.x, GROUND_Y - 96, `+${heal}`, 0x9fe0a0, 13);
          }
        },
        zealotHeal(amount) {
          const t = target();
          if (!t) return;
          burst(t.homeX, t.footY - 40, 10, 0xb08ad8, 0.08, -0.0002, 2);
          floatText(t.homeX, t.footY - 84, `+${amount}`, 0xb08ad8, 13);
        },
        heroDeath() {
          heroDown = true;
          hitStop(250);
          punch(hero.root.x, GROUND_Y - 40, 0.1);
          if (anim) {
            // he falls to his knees, then to the ground
            anim.play('death', { hold: true, ms: 1500 });
            tween(1500, (k) => (hero.root.alpha = 1 - 0.3 * k));
          } else {
            tween(900, (k) => {
              hero.root.rotation = -1.45 * easeOut(k);
              hero.root.y = GROUND_Y - 4 * Math.sin(k * Math.PI);
              hero.root.alpha = 1 - 0.4 * k;
            });
          }
          shake = Math.max(shake, 6);
        },
      };

      for (const c of staticBlur) c.cacheAsTexture(true);

      // warm-up: draw, nearly invisibly, one of each costly thing the fight will use
      // (additive light, a blur, the glow), so their GPU programs are built now and
      // the first Judgment or crit doesn't stall while they compile
      const warm = new Container();
      const wa = softGlow(0xffffff, 4, 4, 1);
      wa.blendMode = 'add';
      const wb = new Graphics().rect(0, 0, 4, 4).fill(0xffffff);
      wb.filters = [softBlur(4)];
      const wc = new Graphics().moveTo(0, 0).lineTo(4, 4).stroke({ width: 1, color: 0xffffff });
      wc.blendMode = 'add';
      const wd = new BitmapText({ text: '0123456789!', style: { fontFamily: 'Strike', fontSize: 8 } });
      warm.addChild(wa, wb, wc, wd);
      warm.alpha = 0.01;
      warm.position.set(STAGE_W * 0.5, -SKY_ABOVE);
      fx.addChild(warm);
      setTimeout(() => warm.destroy({ children: true }), 1500);

      lease!.tick((ticker) => {
        const realDt = ticker.deltaMS;
        // during a hit-stop the fight crawls; weather and light keep moving
        const dt = freeze > 0 ? realDt * 0.06 : realDt;
        freeze = Math.max(0, freeze - realDt);
        time += dt;
        // plates ride over their enemies' heads; bars ease toward the HP they show
        for (const [slot, pl] of plateFor) {
          const t = enemies[slot];
          if (!t || !t.alive || !plateInfo) {
            pl.c.visible = false;
            if (pl.aura && !pl.aura.destroyed) pl.aura.destroy({ children: true });
            pl.aura = null;
            pl.auraKind = null;
            continue;
          }
          const at = t.anim?.eyeAt();
          // the tell: built when it changes, then animated on the enemy itself
          if (pl.auraKind !== pl.tell) {
            if (pl.aura && !pl.aura.destroyed) pl.aura.destroy({ children: true });
            pl.aura = null;
            pl.auraKind = pl.tell;
            if (pl.tell) {
              const aura = new Container();
              const sx = 1 / Math.max(0.01, t.c.scale.x);
              const sy = 1 / Math.max(0.01, t.c.scale.y);
              if (pl.tell === 'stunned') {
                for (let k = 0; k < 3; k++) {
                  const star = new Graphics().star(0, 0, 5, 4, 1.8).fill(0xfff0a0);
                  star.scale.set(sx, sy);
                  aura.addChild(star);
                }
              } else {
                const glow = softGlow(pl.tell === 'heavy' ? 0xff3a1e : pl.tell === 'unblockable' ? 0x9a5cff : pl.tell === 'grab' ? 0xc8d860 : 0xa8f0a0, 34 * sx, 46 * sy, 1);
                glow.blendMode = 'add';
                aura.addChild(glow);
              }
              t.c.addChild(aura);
              pl.aura = aura;
            }
          }
          if (pl.aura && at) {
            if (pl.tell === 'stunned') {
              pl.aura.position.set(at[0], at[1] - 10 / Math.max(0.01, t.c.scale.y));
              pl.aura.children.forEach((st, k) => {
                const a = time / 260 + (k * Math.PI * 2) / 3;
                st.position.set((Math.cos(a) * 11) / t.c.scale.x, (Math.sin(a) * 4) / t.c.scale.y);
                st.alpha = 0.6 + 0.4 * Math.sin(a);
              });
            } else {
              // a slow pulse around the body: red before a heavy blow, pale green before a heal
              pl.aura.position.set(at[0] * 0.6, at[1] * 0.55);
              pl.aura.alpha = (pl.tell === 'heavy' || pl.tell === 'unblockable' ? 0.45 : 0.32) + 0.18 * Math.sin(time / (pl.tell === 'unblockable' ? 140 : 220));
            }
          }
          const local = at ? { x: at[0], y: at[1] } : { x: 0, y: t.c.getLocalBounds().y };
          const g = t.c.toGlobal(local);
          const p = plateLayer.toLocal(g);
          pl.c.visible = true;
          pl.c.position.set(p.x, p.y - 34);
          pl.shownHp += (pl.hp - pl.shownHp) * Math.min(1, realDt / 120);
          const k = Math.max(0, Math.min(1, pl.shownHp / pl.maxHp));
          pl.bar.clear();
          pl.bar.rect(-PLATE_W / 2, 0, PLATE_W * k, 6).fill(k > 0.35 ? 0xc8402a : 0xe0602a);
          const said = `${Math.max(0, Math.ceil(pl.shownHp))} / ${pl.maxHp}`;
          if (said !== pl.hpShown) pl.hpText.text = pl.hpShown = said;
        }
        // the target chevron bobs, and follows its enemy until it falls
        if (markerOn !== null) {
          const t = enemies[markerOn];
          if (!t || !t.alive) marker.removeFromParent();
          else {
            placeMarker(t);
            marker.pivot.y = 3 * Math.sin(time / 180);
          }
        }
        const m = modeRef.current;
        // walking, fighting and resting each have their own resting animation
        if (m !== lastMode) {
          lastMode = m;
          if (anim && !heroDown) anim.rest();
          mercAnim?.rest();
        }

        for (const w of weatherBits) {
          w.g.x += w.vx * dt;
          w.g.y += w.vy * dt;
          if (w.g.x < -30) w.g.x = STAGE_W + 10;
          if (w.g.x > STAGE_W + 30) w.g.x = -10;
          if (w.g.y > STAGE_H + 5) w.g.y = -5;
          if (w.g.y < -5) w.g.y = STAGE_H + 5;
        }
        celestial.alpha = 0.9 + Math.sin(time / 2200) * 0.1;
        // parallax while walking
        if (m === 'walk') {
          for (const l of layers) {
            l.c.x -= l.speed * dt;
            if (l.c.x <= -STAGE_W) l.c.x += STAGE_W;
          }
        }
        dog.root.visible = dogRef.current;
        if (dogRef.current) {
          const walking = m === 'walk';
          dog.standing.y = walking ? -Math.abs(Math.sin(time / 120)) * 3 : 0;
          dog.tails.forEach((t) => (t.rotation = Math.sin(time / (walking ? 110 : 260)) * 0.3));
          dog.head.y = -26 + (m === 'fight' ? 2 : 0);
        }
        // hero idle / walk bob, cloak sway
        if (!heroDown) {
          const bob = m === 'walk' ? Math.abs(Math.sin(time / 180)) * 3 : Math.sin(time / 600) * 1;
          hero.root.y = GROUND_Y - bob;
          // breathing, and the cloak settles back to its idle sway
          hero.root.scale.y += ((1 + Math.sin(time / 700) * 0.012) - hero.root.scale.y) * 0.1;
          hero.cloak.skew.x += (Math.sin(time / 400) * 0.08 - hero.cloak.skew.x) * 0.08;
        }
        // Burden links orbit Aren
        chains.clear();
        {
          const n = Math.min(15, burdenShown);
          // the heavier the Burden, the hotter the iron glows
          const hot = Math.min(1, burdenShown / 10);
          for (let i = 0; i < n; i++) {
            const a = time / 900 + (i / Math.max(1, n)) * Math.PI * 2;
            const lx = hero.root.x + Math.cos(a) * 24;
            const ly = GROUND_Y - 38 + Math.sin(a) * 11;
            if (hot > 0.5) chains.circle(lx, ly, 4 + hot * 2).fill({ color: 0xff5a20, alpha: 0.12 * hot });
            link(chains, lx, ly, a + Math.PI / 2, i % 2 === 1, 0x7a5a44, hot * (0.6 + 0.4 * Math.sin(time / 120 + i)));
          }
        }
        if (m !== 'fight') burdenShown = 0;
        fire.visible = m === 'rest';
        if (fire.visible) {
          fireGlow.alpha = 0.6 + Math.sin(time / 90) * 0.15 + Math.random() * 0.1;
          fireCore.scale.y = 0.9 + Math.random() * 0.25;
          if (Math.random() < 0.08) burst(fire.x, fire.y - 10, 1, 0xffa040, 0.05, -0.0003, 2);
        }
        // the Evening Star breathes; brighter with corruption
        const level = starRef.current;
        eyes.alpha = eyesGlow.alpha = level >= 2 ? (level - 1) / 3 : 0;
        starGlow.scale.set(0.8 + level * 0.35 + Math.sin(time / 900) * 0.08);
        starGlow.alpha = 0.35 + level * 0.15;
        starCore.scale.set(1 + level * 0.25);

        for (let i = tweens.length - 1; i >= 0; i--) {
          const tw = tweens[i];
          tw.elapsed += dt;
          const k = Math.min(1, tw.elapsed / tw.duration);
          tw.update(k);
          if (k >= 1) {
            tweens.splice(i, 1);
            tw.done?.();
          }
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.vy += p.gravity * dt;
          p.g.x += p.vx * dt;
          p.g.y += p.vy * dt;
          if (p.life === Infinity) {
            if (p.g.x < -4) p.g.x = STAGE_W + 4;
            continue;
          }
          p.life -= dt;
          p.g.alpha = Math.max(0, p.life / p.maxLife);
          if (p.life <= 0) {
            p.g.destroy();
            particles.splice(i, 1);
          }
        }
        // frame-rate independent decay
        // eyes ride the head through every frame of every animation
        for (const e of enemies) {
          if (!e.anim || !e.eyes || e.eyes.destroyed) continue;
          const at = e.anim.eyeAt();
          if (at) e.eyes.position.set(at[0], at[1]);
        }
        shadows.clear();
        const foot = (x: number, w: number, a = 1, y = GROUND_Y) => {
          shadows.ellipse(x, y + 1, w * 1.5, w * 0.28).fill({ color: 0x000000, alpha: 0.18 * a });
          shadows.ellipse(x, y + 1, w, w * 0.18).fill({ color: 0x000000, alpha: 0.35 * a });
        };
        if (!heroDown) foot(hero.root.x, 16);
        if (mercRef.current) foot(merc.x, 13);
        if (dogRef.current) foot(dog.root.x - 6, 15, 0.8);
        for (const e of enemies) if (!e.c.destroyed) foot(e.c.x, (e.boss ? 30 : 16) * Math.abs(e.c.scale.y), e.c.alpha, e.c.y);
        shake *= Math.pow(0.86, realDt / 16.7);
        zoom *= Math.pow(0.9, realDt / 16.7);
        holdZoom *= Math.pow(0.992, realDt / 16.7);
        // zoom about the focus point, plus shake, plus a slow breathing drift
        world.pivot.set(focus.x, focus.y);
        world.scale.set(1 + zoom + holdZoom);
        const sk = shake * shakeScale();
        flashLayer.alpha = flashScale();
        world.position.set(
          focus.x + (Math.random() - 0.5) * sk + Math.sin(time / 3100) * 2.5,
          focus.y + (Math.random() - 0.5) * sk + Math.sin(time / 2300) * 1.5,
        );
        if (comboShow > 0) {
          comboShow -= realDt;
          comboText.alpha = Math.min(1, comboShow / 350);
          comboText.scale.set(1 + (comboText.scale.x - 1) * Math.pow(0.85, realDt / 16.7));
        } else comboText.alpha = 0;
        flash.alpha *= Math.pow(0.85, realDt / 16.7);
        // light shafts breathe slowly
        shafts.alpha = 0.7 + 0.3 * Math.sin(time / 2600);
        // the red edge pulses like a heartbeat when Aren is near death
        const beat = Math.pow(Math.max(0, Math.sin(time / 260)), 6);
        dangerVignette.alpha += ((danger > 0 ? danger * (0.45 + 0.4 * beat) : 0) - dangerVignette.alpha) * 0.15;
      });
    }

    return () => {
      alive = false;
      api.current = null;
      if (lease) releaseApp(lease);
    };
  }, [zoneId]);

  return <div className="combat-stage" ref={host} />;
});
