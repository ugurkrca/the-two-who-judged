// Combat strip: a procedurally drawn silhouette scene rendered with PixiJS.
// It knows nothing about game rules; App calls its imperative API in time with
// the same combat events that drive the sounds. This strip is also what the
// desktop "strip mode" will show later.

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Application, BlurFilter, Container, Graphics, Text } from 'pixi.js';
import { getEnemy } from '../sim/content';

export const STAGE_W = 720;
export const STAGE_H = 240;
const GROUND_Y = STAGE_H - 34;
const HERO_X = STAGE_W * 0.27;
const INK = 0x0a0908;

export type StageMode = 'walk' | 'fight' | 'rest' | 'idle' | 'dead';

export interface CombatStageApi {
  spawn(enemyIds: string[]): void;
  heroStrike(crit: boolean, damage: number): void;
  enemyStrike(damage: number): void;
  enemyDeath(judged: boolean): void;
  heroDeath(): void;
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
}

const THEMES: Record<string, Theme> = {
  'myrrhane-outskirts': {
    skyTop: 0x161b1e,
    skyBottom: 0x8c6a46,
    far: 0x2b2e2a,
    near: 0x151715,
    ground: 0x0d0e0c,
    accent: 0xd8b45a,
    mote: 0xe8d6a8,
    scenery: 'olive',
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
  },
};

// ---------- small helpers ----------

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function mixColor(a: number, b: number, t: number): number {
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return (r << 16) | (g << 8) | bl;
}
/** Deterministic random so scenery looks the same every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

interface Tween {
  update: (t: number) => void;
  duration: number;
  elapsed: number;
  done?: () => void;
}

interface Particle {
  g: Graphics;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
}

// ---------- silhouettes ----------

function drawHero(): { root: Container; sword: Graphics; cloak: Graphics } {
  const root = new Container();
  const cloak = new Graphics()
    .poly([-6, -52, 6, -52, 10, -18, -16, -10, -22, -14])
    .fill(INK);
  const body = new Graphics()
    .rect(-6, -22, 5, 22)
    .fill(INK)
    .rect(2, -22, 5, 22)
    .fill(INK)
    .poly([-9, -54, 9, -54, 8, -22, -8, -22])
    .fill(INK)
    .circle(0, -62, 8)
    .fill(INK);
  const sword = new Graphics()
    .moveTo(0, 0)
    .lineTo(34, 0)
    .stroke({ width: 3, color: 0x2a2724, cap: 'round' })
    .moveTo(-2, -5)
    .lineTo(-2, 5)
    .stroke({ width: 3, color: INK });
  sword.position.set(8, -38);
  sword.rotation = -0.5;
  root.addChild(cloak, body, sword);
  return { root, sword, cloak };
}

type EnemyKind = 'pilgrim' | 'hound' | 'cult' | 'brute' | 'husk' | 'judge';

function enemyKind(id: string, tags: string[]): EnemyKind {
  if (id.includes('husk')) return 'husk';
  if (id.includes('judge')) return 'judge';
  if (id.includes('colossus') || id.includes('revenant')) return 'brute';
  if (id.includes('hound') || id.includes('stalker')) return 'hound';
  if (tags.includes('cult')) return 'cult';
  return 'pilgrim';
}

function drawEnemy(kind: EnemyKind, eye: number): Container {
  const c = new Container();
  const g = new Graphics();
  const eyes = new Graphics();
  switch (kind) {
    case 'pilgrim':
      g.poly([-10, 0, 10, 0, 8, -34, -4, -46, -14, -30]).fill(INK).circle(-10, -48, 7).fill(INK);
      g.moveTo(-18, 2).lineTo(-22, -58).stroke({ width: 2, color: INK });
      eyes.circle(-13, -49, 1.4).fill({ color: eye, alpha: 0.9 });
      break;
    case 'hound':
      g.ellipse(0, -18, 22, 9).fill(INK).circle(-22, -24, 7).fill(INK);
      g.poly([-28, -22, -36, -18, -28, -16]).fill(INK);
      for (const x of [-14, -6, 8, 16]) g.rect(x, -12, 3, 12).fill(INK);
      g.moveTo(20, -20).lineTo(32, -30).stroke({ width: 2, color: INK });
      eyes.circle(-25, -26, 1.5).fill({ color: eye, alpha: 0.95 });
      break;
    case 'cult':
      g.poly([-13, 0, 13, 0, 7, -44, -7, -44]).fill(INK).poly([-9, -42, 9, -42, 6, -60, 0, -64, -6, -60]).fill(INK);
      g.moveTo(-10, -28).lineTo(-24, -22).stroke({ width: 2, color: 0x2a2724 });
      break;
    case 'brute':
      g.rect(-16, -18, 12, 18).fill(INK).rect(4, -18, 12, 18).fill(INK);
      g.poly([-22, -18, 22, -18, 26, -58, -26, -58]).fill(INK).rect(-10, -74, 20, 16).fill(INK);
      g.rect(-34, -56, 10, 34).fill(INK).rect(24, -56, 10, 34).fill(INK);
      eyes.rect(-6, -69, 3, 2).fill({ color: eye, alpha: 0.9 }).rect(3, -69, 3, 2).fill({ color: eye, alpha: 0.9 });
      break;
    case 'husk':
      g.poly([-20, 0, 20, 0, 14, -60, -14, -60]).fill(INK);
      g.poly([-16, -58, 16, -58, 12, -84, 0, -92, -12, -84]).fill(INK);
      g.moveTo(-14, -50).lineTo(-30, -20).stroke({ width: 4, color: INK });
      g.moveTo(14, -50).lineTo(30, -20).stroke({ width: 4, color: INK });
      eyes.circle(-5, -76, 2).fill({ color: eye, alpha: 0.8 }).circle(5, -76, 2).fill({ color: eye, alpha: 0.8 });
      break;
    case 'judge':
      g.rect(-22, -10, 44, 10).fill(INK);
      g.poly([-18, -10, 18, -10, 14, -62, -14, -62]).fill(INK).circle(0, -72, 10).fill(INK);
      g.poly([-12, -80, -8, -92, -3, -82, 0, -96, 3, -82, 8, -92, 12, -80]).fill(INK);
      g.moveTo(16, -50).lineTo(32, -90).stroke({ width: 3, color: INK });
      eyes.circle(-4, -73, 1.8).fill({ color: eye }).circle(4, -73, 1.8).fill({ color: eye });
      break;
  }
  const glow = new Container();
  glow.addChild(eyes.clone());
  glow.filters = [new BlurFilter({ strength: 4 })];
  c.addChild(g, glow, eyes);
  return c;
}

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

interface Props {
  zoneId: string;
  starLevel: number;
  mode: StageMode;
}

export const CombatStage = forwardRef<CombatStageApi, Props>(function CombatStage({ zoneId, starLevel, mode }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const starRef = useRef(starLevel);
  starRef.current = starLevel;
  const api = useRef<CombatStageApi | null>(null);

  useImperativeHandle(ref, () => ({
    spawn: (ids) => api.current?.spawn(ids),
    heroStrike: (c, d) => api.current?.heroStrike(c, d),
    enemyStrike: (d) => api.current?.enemyStrike(d),
    enemyDeath: (j) => api.current?.enemyDeath(j),
    heroDeath: () => api.current?.heroDeath(),
  }));

  useEffect(() => {
    const theme = THEMES[zoneId] ?? THEMES['myrrhane-outskirts'];
    const app = new Application();
    let alive = true;
    let ready = false;

    void app
      .init({
        width: STAGE_W,
        height: STAGE_H,
        background: theme.skyTop,
        antialias: true,
        resolution: Math.min(2, window.devicePixelRatio || 1),
        autoDensity: true,
      })
      .then(() => {
        if (!alive) {
          app.destroy(true, { children: true });
          return;
        }
        ready = true;
        host.current?.appendChild(app.canvas);
        app.canvas.style.width = '100%';
        app.canvas.style.height = 'auto';
        build(app, theme);
      });

    function build(app: Application, theme: Theme) {
      const world = new Container();
      app.stage.addChild(world);

      // sky, star, scenery
      world.addChild(drawSky(theme));
      const star = new Container();
      const starGlow = new Graphics().circle(0, 0, 14).fill({ color: 0xc8d8ff, alpha: 0.5 });
      starGlow.filters = [new BlurFilter({ strength: 10 })];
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
        if (layer === 'far') c.filters = [new BlurFilter({ strength: 1.2 })];
        world.addChild(c);
        layers.push({ c, speed });
      }
      world.addChild(new Graphics().rect(0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y).fill(theme.ground));

      // campfire (rest mode)
      const fire = new Container();
      const fireGlow = new Graphics().circle(0, 0, 40).fill({ color: 0xff8a30, alpha: 0.35 });
      fireGlow.filters = [new BlurFilter({ strength: 16 })];
      const fireCore = new Graphics().poly([-6, 0, 6, 0, 0, -16]).fill(0xffb050);
      fire.addChild(fireGlow, fireCore);
      fire.position.set(HERO_X + 46, GROUND_Y);
      world.addChild(fire);

      // actors
      const actors = new Container();
      world.addChild(actors);
      const hero = drawHero();
      hero.root.position.set(HERO_X, GROUND_Y);
      actors.addChild(hero.root);
      let heroDown = false;

      interface EnemyActor {
        c: Container;
        homeX: number;
        alive: boolean;
        boss: boolean;
      }
      let enemies: EnemyActor[] = [];

      // effects
      const fx = new Container();
      world.addChild(fx);
      const flash = new Graphics().rect(0, 0, STAGE_W, STAGE_H).fill(0xffffff);
      flash.alpha = 0;
      app.stage.addChild(flash);
      // soft vignette: a thick blurred dark frame around the edges
      const vignette = new Graphics()
        .rect(-40, -40, STAGE_W + 80, STAGE_H + 80)
        .stroke({ width: 110, color: 0x000000, alpha: 0.55 });
      vignette.filters = [new BlurFilter({ strength: 40, quality: 4 })];
      app.stage.addChild(vignette);

      const tweens: Tween[] = [];
      const particles: Particle[] = [];
      let shake = 0;
      let time = 0;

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
        const t = new Text({
          text,
          style: { fill: color, fontSize: size, fontFamily: 'Georgia, serif', fontWeight: 'bold', stroke: { color: 0x000000, width: 3 } },
        });
        t.anchor.set(0.5);
        t.position.set(x, y);
        fx.addChild(t);
        tween(
          800,
          (k) => {
            t.y = y - 34 * easeOut(k);
            t.alpha = 1 - k ** 2;
          },
          () => t.destroy(),
        );
      };

      // ambient motes
      for (let i = 0; i < 26; i++) {
        const g = new Graphics().circle(0, 0, 1 + Math.random()).fill({ color: theme.mote, alpha: 0.25 + Math.random() * 0.3 });
        g.position.set(Math.random() * STAGE_W, Math.random() * GROUND_Y);
        fx.addChild(g);
        particles.push({ g, vx: -0.004 - Math.random() * 0.01, vy: -0.002 + Math.random() * 0.004, gravity: 0, life: Infinity, maxLife: Infinity });
      }

      const target = () => enemies.find((e) => e.alive);

      api.current = {
        spawn(ids) {
          for (const e of enemies) e.c.destroy({ children: true });
          enemies = ids.map((id, i) => {
            const def = getEnemy(id);
            const boss = def.tags.includes('boss');
            const c = drawEnemy(enemyKind(id, def.tags), theme.accent);
            const homeX = STAGE_W * 0.64 + i * 64 + (boss ? 30 : 0);
            c.scale.set(boss ? 1.9 : 1);
            c.position.set(STAGE_W + 60 + i * 40, GROUND_Y);
            c.alpha = 0;
            actors.addChild(c);
            const fromX = c.x;
            tween(boss ? 1400 : 600, (k) => {
              c.x = lerp(fromX, homeX, easeOut(k));
              c.alpha = Math.min(1, k * 2);
            });
            if (boss) shake = Math.max(shake, 5);
            return { c, homeX, alive: true, boss };
          });
        },
        heroStrike(crit, damage) {
          if (heroDown) return;
          const t = target();
          const fromX = HERO_X;
          tween(260, (k) => {
            const p = k < 0.35 ? easeOut(k / 0.35) : 1 - easeInOut((k - 0.35) / 0.65);
            hero.root.x = fromX + 34 * p;
            hero.sword.rotation = lerp(-1.6, 1.0, Math.min(1, k / 0.4));
            if (k === 1) hero.sword.rotation = -0.5;
          });
          if (!t) return;
          const hx = t.homeX - 6;
          const hy = GROUND_Y - (t.boss ? 70 : 38);
          setTimeout(() => {
            burst(hx, hy, crit ? 22 : 9, crit ? 0xffd77a : 0xf2efe6, crit ? 0.32 : 0.2, 0.0006, crit ? 3 : 2);
            floatText(hx, hy - 16, crit ? `${damage}!` : `${damage}`, crit ? 0xffd77a : 0xe8e2d4, crit ? 22 : 15);
            const ex = t.c.x;
            tween(180, (k) => {
              t.c.x = ex + 8 * Math.sin(k * Math.PI);
            });
            if (crit) {
              shake = Math.max(shake, 7);
              flash.alpha = 0.22;
            }
          }, 90);
        },
        enemyStrike(damage) {
          const t = target();
          if (!t) return;
          const fromX = t.c.x;
          tween(240, (k) => {
            const p = k < 0.4 ? easeOut(k / 0.4) : 1 - easeInOut((k - 0.4) / 0.6);
            t.c.x = fromX - 28 * p;
          });
          setTimeout(() => {
            burst(HERO_X + 6, GROUND_Y - 40, 8, 0xb0302a, 0.18, 0.0008);
            floatText(HERO_X, GROUND_Y - 84, `-${damage}`, 0xd0503f, 15);
            shake = Math.max(shake, 3);
            const hx = hero.root.x;
            tween(200, (k) => {
              hero.root.x = hx - 6 * Math.sin(k * Math.PI);
            });
          }, 100);
        },
        enemyDeath(judged) {
          const t = target();
          if (!t) return;
          t.alive = false;
          const c = t.c;
          if (judged) {
            const beam = new Graphics().rect(-10, -STAGE_H, 20, STAGE_H).fill({ color: 0xffe6a0, alpha: 0.8 });
            beam.filters = [new BlurFilter({ strength: 6 })];
            beam.position.set(t.homeX, GROUND_Y);
            fx.addChild(beam);
            tween(600, (k) => (beam.alpha = 1 - k), () => beam.destroy());
            flash.alpha = 0.3;
          }
          burst(c.x, GROUND_Y - 24 * c.scale.y, t.boss ? 50 : 18, 0x3a3530, 0.12, -0.0002, 3);
          tween(
            t.boss ? 1400 : 700,
            (k) => {
              c.alpha = 1 - k;
              c.y = GROUND_Y + 10 * k;
              c.rotation = 0.15 * k;
            },
            () => c.destroy({ children: true }),
          );
          if (t.boss) shake = Math.max(shake, 9);
        },
        heroDeath() {
          heroDown = true;
          tween(900, (k) => {
            hero.root.rotation = -1.45 * easeOut(k);
            hero.root.y = GROUND_Y - 4 * Math.sin(k * Math.PI);
            hero.root.alpha = 1 - 0.4 * k;
          });
          shake = Math.max(shake, 6);
        },
      };

      app.ticker.add((ticker) => {
        const dt = ticker.deltaMS;
        time += dt;
        const m = modeRef.current;

        // parallax while walking
        if (m === 'walk') {
          for (const l of layers) {
            l.c.x -= l.speed * dt;
            if (l.c.x <= -STAGE_W) l.c.x += STAGE_W;
          }
        }
        // hero idle / walk bob, cloak sway
        if (!heroDown) {
          const bob = m === 'walk' ? Math.abs(Math.sin(time / 180)) * 3 : Math.sin(time / 600) * 1;
          hero.root.y = GROUND_Y - bob;
          hero.cloak.skew.x = Math.sin(time / 400) * 0.08;
        }
        fire.visible = m === 'rest';
        if (fire.visible) {
          fireGlow.alpha = 0.6 + Math.sin(time / 90) * 0.15 + Math.random() * 0.1;
          fireCore.scale.y = 0.9 + Math.random() * 0.25;
          if (Math.random() < 0.08) burst(fire.x, fire.y - 10, 1, 0xffa040, 0.05, -0.0003, 2);
        }
        // the Evening Star breathes; brighter with corruption
        const level = starRef.current;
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
        shake *= Math.pow(0.86, dt / 16.7);
        world.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        flash.alpha *= Math.pow(0.85, dt / 16.7);
      });
    }

    return () => {
      alive = false;
      api.current = null;
      if (ready) app.destroy(true, { children: true });
    };
  }, [zoneId]);

  return <div className="combat-stage" ref={host} />;
});
