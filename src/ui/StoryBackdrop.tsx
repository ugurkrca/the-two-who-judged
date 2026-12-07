// Illustrated backdrop for story scenes. Each scene builds a small silhouette
// composition; its state is derived from the current step (so Next and Skip
// always land in a consistent picture), the current speaker is lit, and sound
// cues (Vael's descent, the chain snapping, the temple falling) get visual hits.

import { useEffect, useRef } from 'react';
import { BlurFilter, Container, Graphics } from 'pixi.js';
import {
  INK,
  drawDog,
  drawEnemy,
  drawForge,
  drawHarosChained,
  drawIlias,
  drawNan,
  drawNanLying,
  drawNanStanding,
  drawPerson,
  drawSmith,
  drawHesper, drawVael,
  lerp,
  mixColor,
  seeded,
  type Particle,
} from './pixiKit';
import { acquireApp, releaseApp, type Lease } from './pixiKit';
import { animateTownsfolk, drawAnimatedHero } from './heroSprite';
import { buildStarMemory, buildWellMemory, pastFrame, type Memory } from './memories';
import { getLine, type Scene } from './lines';

const W = 720;
const H = 250;
const GROUND_Y = H - 34;

const SPEAKER_GLOW: Record<string, number> = {
  ILIAS: 0xc8d4e0,
  THEIA: 0xd8a0c8,
  HESPER: 0xdfe6ff,
  SMITH: 0xff9a50,
  NINE: 0xffb060,
  VAEL: 0xffe9b0,
  HAROS: 0xd0704a,
  AREN: 0xc8d4e0,
  YOUNG_AREN: 0xc8d4e0,
  CULTIST: 0xa486c4,
  MARKET_WOMAN: 0xe8b884,
};

interface Ctx {
  world: Container;
  fx: Container;
  /** Index of the step that holds a line or sound id. */
  at: (id: string) => number;
  /** Index of the scene's last step. */
  last: number;
  burst: (x: number, y: number, n: number, color: number, speed: number, gravity: number, size?: number) => void;
  shake: (amount: number) => void;
  flash: (color: number, alpha: number) => void;
}

interface Built {
  /** Actors by speaker key; the speaking one gets a soft light behind it. */
  actors: Partial<Record<string, Container>>;
  update?: (time: number, dt: number, step: number) => void;
  /** Called once when a step with a sound cue starts. */
  cue?: (sfx: string) => void;
}

// ---------- shared scenery ----------

function sky(world: Container, top: number, bottom: number, horizon = GROUND_Y) {
  const g = new Graphics();
  for (let i = 0; i < 40; i++) {
    const t = i / 39;
    g.rect(0, (horizon * i) / 40, W, horizon / 40 + 1).fill(mixColor(top, bottom, t ** 1.8));
  }
  world.addChild(g);
}

function starfield(world: Container, n: number, seed: number) {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const g = new Graphics().circle(0, 0, rnd() < 0.15 ? 1.1 : 0.6).fill(0xdfe6ff);
    g.position.set(rnd() * W, rnd() * GROUND_Y * 0.6);
    g.alpha = 0.25 + rnd() * 0.5;
    world.addChild(g);
  }
}

function eveningStar(world: Container, x: number, y: number, size = 1) {
  const c = new Container();
  const glow = new Graphics().circle(0, 0, 14 * size).fill({ color: 0xc8d8ff, alpha: 0.55 });
  glow.filters = [new BlurFilter({ strength: 10 })];
  c.addChild(glow, new Graphics().circle(0, 0, 2.4 * size).fill(0xffffff));
  c.position.set(x, y);
  world.addChild(c);
  return c;
}

function ground(world: Container, color = 0x070708) {
  world.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(color));
}

/** A campfire with glow; returns its per-frame updater. */
function campfire(world: Container, fx: Container, x: number, scale = 1) {
  const glow = new Graphics().circle(x, GROUND_Y - 10, 50 * scale).fill({ color: 0xff8a30, alpha: 0.45 });
  glow.filters = [new BlurFilter({ strength: 18 })];
  const pool = new Graphics().ellipse(x, GROUND_Y + 4, 120 * scale, 14).fill({ color: 0xff8a30, alpha: 0.22 });
  pool.filters = [new BlurFilter({ strength: 12 })];
  const flame = new Graphics();
  world.addChild(pool, glow, flame);
  return (time: number, burst: Ctx['burst']) => {
    if (flame.destroyed) return;
    flame.clear();
    for (let i = 0; i < 3; i++) {
      const h = (15 + Math.sin(time / (70 + i * 23) + i) * 5 + Math.random() * 4) * scale;
      const wv = (7 - i * 2) * scale;
      flame
        .poly([x - wv, GROUND_Y - 2, x + wv, GROUND_Y - 2, x + Math.sin(time / 120 + i) * 3, GROUND_Y - 2 - h])
        .fill(i === 2 ? 0xffe0a0 : i === 1 ? 0xffa040 : 0xe0601c);
    }
    glow.alpha = 0.75 + Math.sin(time / 95) * 0.12 + Math.random() * 0.08;
    if (Math.random() < 0.1) burst(x, GROUND_Y - 12, 1, 0xffa040, 0.03, -0.00005, 1.5);
    void fx;
  };
}

function house(world: Container, x: number, doorOpen: boolean) {
  const g = new Graphics()
    .rect(x, GROUND_Y - 96, 190, 96)
    .fill(0x0f0f12)
    .poly([x - 14, GROUND_Y - 96, x + 204, GROUND_Y - 96, x + 150, GROUND_Y - 130, x + 40, GROUND_Y - 130])
    .fill(0x0b0b0e)
    .rect(x + 140, GROUND_Y - 150, 16, 36)
    .fill(0x0b0b0e);
  world.addChild(g);
  const win = new Graphics().rect(x + 120, GROUND_Y - 70, 34, 28).fill({ color: 0xffa94a, alpha: 0.85 });
  world.addChild(win);
  if (doorOpen) {
    const spill = new Graphics().poly([x + 30, GROUND_Y, x + 66, GROUND_Y, x + 120, H, x - 20, H]).fill({ color: 0xffa04a, alpha: 0.25 });
    spill.filters = [new BlurFilter({ strength: 8 })];
    world.addChild(new Graphics().rect(x + 30, GROUND_Y - 60, 36, 60).fill({ color: 0xffb060, alpha: 0.9 }), spill);
  } else {
    world.addChild(new Graphics().rect(x + 30, GROUND_Y - 60, 36, 60).fill(0x050506));
  }
}

function olive(world: Container, x: number, s = 1) {
  const g = new Graphics();
  g.moveTo(x, GROUND_Y).lineTo(x + 5 * s, GROUND_Y - 70 * s).stroke({ width: 7 * s, color: INK });
  g.ellipse(x + 3 * s, GROUND_Y - 86 * s, 46 * s, 22 * s).fill(INK).ellipse(x + 30 * s, GROUND_Y - 72 * s, 26 * s, 14 * s).fill(INK);
  world.addChild(g);
}

function temple(world: Container, x: number, y: number, color: number, s = 1) {
  const g = new Graphics();
  g.rect(x, y - 92 * s, 100 * s, 8 * s).fill(color).poly([x - 6 * s, y - 92 * s, x + 106 * s, y - 92 * s, x + 50 * s, y - 116 * s]).fill(color);
  for (let i = 0; i < 7; i++) g.rect(x + 5 * s + i * 14 * s, y - 84 * s, 6 * s, 84 * s).fill(color);
  g.rect(x - 6 * s, y, 112 * s, 6 * s).fill(color);
  world.addChild(g);
  return g;
}

function place(c: Container, x: number, y = GROUND_Y, flip = false) {
  c.position.set(x, y);
  if (flip) c.scale.x = -1;
  return c;
}

/** Moves a value toward a target each frame. */
const approach = (v: number, target: number, dt: number, ms: number) => lerp(v, target, Math.min(1, dt / ms));

// ---------- scenes ----------

const BUILDERS: Record<string, (ctx: Ctx) => Built> = {
  prologue({ world, fx, burst }) {
    sky(world, 0x090c15, 0x2e2220);
    starfield(world, 80, 3);
    eveningStar(world, W * 0.22, 40, 1.2);
    world.addChild(new Graphics().poly([W * 0.5, GROUND_Y, W * 0.6, GROUND_Y - 34, W * 0.78, GROUND_Y - 38, W, GROUND_Y - 10, W, GROUND_Y]).fill(0x101118));
    temple(world, W * 0.64, GROUND_Y - 38, 0x141520, 0.6);
    ground(world);
    const fire = campfire(world, fx, W * 0.5);
    const nan = place(drawNan().root, W * 0.5 - 64, GROUND_Y, true);
    const kids = [W * 0.5 + 52, W * 0.5 + 80, W * 0.5 + 112].map((x) => place(drawPerson('child'), x, GROUND_Y + 4));
    kids[2].scale.set(0.95);
    world.addChild(nan, ...kids);
    return {
      actors: { NINE: nan, YOUNG_AREN: kids[0] },
      update: (time) => {
        fire(time, burst);
        nan.rotation = Math.sin(time / 1100) * 0.03;
      },
    };
  },

  'a1-light'({ world, at, burst, shake, flash }) {
    sky(world, 0x150a0a, 0x7a2e1c);
    const wall = new Graphics().rect(0, GROUND_Y - 90, W * 0.55, 90).fill(0x120d0c);
    for (let x = 0; x < W * 0.55; x += 22) wall.rect(x, GROUND_Y - 102, 12, 12).fill(0x120d0c);
    world.addChild(wall);
    ground(world, 0x0a0706);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.33);
    aren.root.rotation = -1.45;
    const pilgrims = [0, 1, 2].map((i) => place(drawEnemy('pilgrim', 0xd8b45a), W * 0.72 + i * 48));
    const vael = place(drawVael(), W * 0.47, -80);
    vael.alpha = 0;
    const beam = new Graphics().rect(-26, -H, 52, H + GROUND_Y).fill({ color: 0xffe8b0, alpha: 0.6 });
    beam.filters = [new BlurFilter({ strength: 14 })];
    beam.position.set(W * 0.47, 0);
    beam.alpha = 0;
    world.addChild(beam, aren.root, ...pilgrims, vael);
    const descend = at('vael-appear');
    const stand = at('a1.attack.04');
    return {
      actors: { AREN: aren.root, VAEL: vael },
      cue: (id) => {
        if (id === 'vael-appear') {
          flash(0xfff0c0, 0.6);
          shake(4);
          burst(W * 0.47, GROUND_Y - 40, 40, 0xffe0a0, 0.25, 0.0002, 2);
        }
      },
      update: (time, dt, step) => {
        const lit = step >= descend;
        beam.alpha = approach(beam.alpha, lit ? 0.5 + Math.sin(time / 300) * 0.1 : 0, dt, 400);
        vael.alpha = approach(vael.alpha, lit ? 1 : 0, dt, 600);
        vael.y = approach(vael.y, lit ? GROUND_Y - 10 - Math.sin(time / 800) * 3 : -80, dt, 700);
        aren.root.rotation = approach(aren.root.rotation, step >= stand ? 0 : -1.45, dt, 500);
        pilgrims.forEach((p, i) => {
          if (lit) {
            p.x = approach(p.x, W + 60 + i * 30, dt, 900);
            p.alpha = approach(p.alpha, 0, dt, 600);
          } else {
            p.x = approach(p.x, W * 0.58 + i * 46, dt, 4000);
          }
        });
      },
    };
  },

  'a1-cult'({ world }) {
    sky(world, 0x161b1e, 0x8c6a46);
    olive(world, 60);
    olive(world, W - 90, 0.8);
    temple(world, W * 0.4, GROUND_Y - 6, 0x2b2e2a, 0.55);
    ground(world, 0x0d0e0c);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.3);
    const vael = place(drawVael(), W * 0.2);
    vael.alpha = 0.3;
    const cultA = place(drawEnemy('cult', 0), W * 0.62);
    const cultB = place(drawEnemy('cult', 0), W * 0.7);
    world.addChild(vael, aren.root, cultA, cultB);
    return {
      actors: { AREN: aren.root, VAEL: vael, CULTIST: cultA },
      update: (time) => {
        cultA.x = W * 0.62 + Math.sin(time / 700) * 2;
        cultB.x = W * 0.7 + Math.sin(time / 650 + 1) * 2;
        vael.y = GROUND_Y - Math.sin(time / 800) * 3;
      },
    };
  },

  'a1-home'({ world }) {
    sky(world, 0x090c15, 0x2a2026);
    starfield(world, 60, 9);
    eveningStar(world, W * 0.15, 36);
    house(world, W * 0.52, true);
    ground(world);
    const nan = place(drawNanStanding(), W * 0.52 + 48);
    animateTownsfolk(nan, 'nan');
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.2);
    aren.sword.rotation = 1.35;
    const aura = new Graphics().ellipse(0, -36, 22, 40).fill({ color: 0xffe0a0, alpha: 0.35 });
    aura.filters = [new BlurFilter({ strength: 10 })];
    aren.root.addChildAt(aura, 0);
    world.addChild(nan, aren.root);
    return {
      actors: { NINE: nan, AREN: aren.root },
      update: (time, dt) => {
        aren.root.x = approach(aren.root.x, W * 0.4, dt, 2500);
        aura.alpha = 0.6 + Math.sin(time / 500) * 0.2;
      },
    };
  },

  'ash-join'({ world, last }) {
    sky(world, 0x090c15, 0x2a2026);
    starfield(world, 60, 19);
    eveningStar(world, W * 0.15, 36);
    house(world, W * 0.52, true);
    ground(world);
    const nan = place(drawNanStanding(), W * 0.52 + 48);
    animateTownsfolk(nan, 'nan');
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.38);
    aren.sword.rotation = 1.35;
    const dog = drawDog();
    place(dog.root, W * 0.2);
    dog.lying.visible = false;
    dog.standing.visible = true;
    world.addChild(nan, aren.root, dog.root);
    const goesIn = last;
    return {
      actors: { NINE: nan, AREN: aren.root },
      update: (time, dt, step) => {
        // the stray creeps closer as the talk goes on, then trots to the door
        const target = step >= goesIn ? W * 0.52 + 30 : W * 0.2 + Math.max(0, step) * 22;
        dog.root.x = approach(dog.root.x, target, dt, 1800);
        dog.tails.forEach((t) => (t.rotation = Math.sin(time / (step >= goesIn ? 120 : 400)) * 0.3));
        dog.standing.y = Math.abs(Math.sin(time / 160)) * (Math.abs(dog.root.x - target) > 4 ? 2 : 0);
      },
    };
  },

  'smith-meet'({ world, fx, burst }) {
    sky(world, 0x090c15, 0x2e2220);
    starfield(world, 70, 29);
    eveningStar(world, W * 0.2, 34);
    house(world, W * 0.6, false);
    ground(world);
    const fire = campfire(world, fx, W * 0.45);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.3);
    aren.sword.rotation = 1.35;
    const smith = drawSmith();
    animateTownsfolk(smith.root, 'brennos');
    place(smith.root, W * 0.53, GROUND_Y, true);
    smith.arm.rotation = 0.9;
    const dog = drawDog();
    place(dog.root, W * 0.38, GROUND_Y, true);
    world.addChild(aren.root, smith.root, dog.root);
    return {
      actors: { AREN: aren.root, SMITH: smith.root },
      update: (time) => {
        fire(time, burst);
        dog.tails.forEach((t) => (t.rotation = Math.sin(time / 260) * 0.2));
        smith.arm.rotation = 0.9 + Math.sin(time / 900) * 0.08;
      },
    };
  },

  'ilias-meet'({ world, fx, burst }) {
    sky(world, 0x090c15, 0x2e2220);
    starfield(world, 80, 23);
    eveningStar(world, W * 0.8, 34);
    house(world, W * 0.62, false);
    ground(world);
    const fire = campfire(world, fx, W * 0.42);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.3);
    aren.sword.rotation = 1.35;
    const ilias = place(drawIlias(), W * 0.53, GROUND_Y, true);
    animateTownsfolk(ilias, 'ilias');
    const dog = drawDog();
    place(dog.root, W * 0.36, GROUND_Y, true);
    world.addChild(aren.root, ilias, dog.root);
    return {
      actors: { AREN: aren.root, ILIAS: ilias },
      update: (time) => {
        fire(time, burst);
        dog.tails.forEach((t) => (t.rotation = Math.sin(time / 200) * 0.25));
      },
    };
  },

  ...ruinsScenes(),

  'a3-letters'({ world }) {
    world.addChild(new Graphics().rect(0, 0, W, H).fill(0x0c0907));
    const glow = new Graphics().circle(W * 0.5, H * 0.55, 90).fill({ color: 0xff9a40, alpha: 0.3 });
    glow.filters = [new BlurFilter({ strength: 24 })];
    world.addChild(glow, new Graphics().rect(W * 0.5 - 2, H * 0.5, 4, 14).fill(0xffe0a0));
    const papers = new Graphics();
    for (let i = 0; i < 4; i++) papers.rect(W * 0.32 + i * 70, H * 0.62 + (i % 2) * 8, 54, 38).fill({ color: 0xd8c8a8, alpha: 0.75 });
    papers.rotation = -0.02;
    world.addChild(papers);
    return { actors: {}, update: (time) => (glow.alpha = 0.85 + Math.sin(time / 120) * 0.1 + Math.random() * 0.05) };
  },

  'a4-village'({ world }) {
    sky(world, 0x2a2010, 0xf0d080);
    world.addChild(new Graphics().poly([0, GROUND_Y, 0, GROUND_Y - 20, W * 0.4, GROUND_Y - 30, W, GROUND_Y - 18, W, GROUND_Y]).fill(0x8a7040));
    ground(world, 0x201808);
    const altar = new Graphics().rect(W * 0.5 - 30, GROUND_Y - 40, 60, 40).fill(0x6a5420).rect(W * 0.5 - 40, GROUND_Y - 46, 80, 8).fill(0x8a7030);
    const altarGlow = new Graphics().circle(W * 0.5, GROUND_Y - 50, 50).fill({ color: 0xffe08a, alpha: 0.35 });
    altarGlow.filters = [new BlurFilter({ strength: 18 })];
    const thief = place(drawPerson('man'), W * 0.5, GROUND_Y - 46);
    thief.scale.set(0.8);
    const crowd = [0.18, 0.26, 0.7, 0.8, 0.88].map((x, i) => place(drawPerson(i % 2 ? 'woman' : 'man'), W * x));
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.36);
    const vael = place(drawVael(), W * 0.62);
    world.addChild(altarGlow, altar, thief, ...crowd, aren.root, vael);
    return { actors: { AREN: aren.root, VAEL: vael, THEIA: crowd[0] }, update: (time) => (vael.y = GROUND_Y - Math.sin(time / 800) * 3) };
  },

  ...sealScenes(),
  ...fallenScenes(),
  'cold-open': coldOpen,

  'a1-end'({ world }) {
    sky(world, 0x2a2a3a, 0xe0a070);
    for (const [x, w, h] of [
      [0, 110, 90],
      [100, 90, 120],
      [W - 200, 100, 110],
      [W - 110, 110, 86],
    ])
      world.addChild(new Graphics().rect(x, GROUND_Y - h, w, h).fill(0x17131a).poly([x - 6, GROUND_Y - h, x + w + 6, GROUND_Y - h, x + w / 2, GROUND_Y - h - 20]).fill(0x17131a));
    world.addChild(new Graphics().poly([W * 0.38, GROUND_Y, W * 0.62, GROUND_Y, W * 0.53, GROUND_Y - 30, W * 0.47, GROUND_Y - 30]).fill(0x2c2228));
    ground(world, 0x0e0b0d);
    const woman = place(drawPerson('woman'), W * 0.24);
    woman.addChild(new Graphics().rect(8, -26, 12, 9).fill(INK));
    const crowd = [W * 0.15, W * 0.31, W * 0.7, W * 0.78].map((x, i) => place(drawPerson(i % 2 ? 'woman' : 'man'), x));
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.5);
    aren.sword.rotation = 1.35;
    const vael = place(drawVael(), W * 0.6);
    vael.alpha = 0.75;
    const nan = place(drawNanStanding(), W * 0.88);
    animateTownsfolk(nan, 'nan');
    nan.scale.set(0.8);
    world.addChild(...crowd, woman, vael, aren.root, nan);
    return {
      actors: { MARKET_WOMAN: woman, AREN: aren.root, VAEL: vael, NINE: nan },
      update: (time) => {
        vael.y = GROUND_Y - Math.sin(time / 800) * 3;
      },
    };
  },

  'a2-road'({ world, fx, burst }) {
    sky(world, 0x2a2430, 0xd8bf98);
    const dunes = new Graphics().poly([0, GROUND_Y, 0, GROUND_Y - 20, 200, GROUND_Y - 34, 420, GROUND_Y - 16, W, GROUND_Y - 28, W, GROUND_Y]).fill(0x75665a);
    world.addChild(dunes);
    const lamp = new Graphics().circle(W * 0.86, GROUND_Y - 22, 2).fill(0xffc070);
    const lampGlow = new Graphics().circle(W * 0.86, GROUND_Y - 22, 8).fill({ color: 0xffa040, alpha: 0.5 });
    lampGlow.filters = [new BlurFilter({ strength: 6 })];
    world.addChild(new Graphics().rect(W * 0.83, GROUND_Y - 32, 40, 14).fill(0x4a3e36), lampGlow, lamp);
    ground(world, 0x1b1713);
    const fire = campfire(world, fx, W * 0.45);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.33);
    aren.sword.rotation = 1.35;
    const vael = place(drawVael(), W * 0.58);
    world.addChild(aren.root, vael);
    return {
      actors: { AREN: aren.root, VAEL: vael },
      update: (time) => {
        fire(time, burst);
        lampGlow.alpha = 0.4 + Math.random() * 0.2;
        vael.y = GROUND_Y - Math.sin(time / 800) * 3;
      },
    };
  },

  'a2-haros'({ world, fx, at, burst, shake }) {
    // inside the Well: stone walls, a shaft of light from far above
    world.addChild(new Graphics().rect(0, 0, W, H).fill(0x07070a));
    const rnd = seeded(5);
    const bricks = new Graphics();
    for (let y = 0; y < H; y += 14) {
      for (let x = (y / 14) % 2 ? -20 : 0; x < W; x += 40) bricks.rect(x + 1, y + 1, 38, 12).fill(mixColor(0x09090c, 0x101014, rnd()));
    }
    world.addChild(bricks);
    const shaft = new Graphics().poly([W * 0.45, 0, W * 0.57, 0, W * 0.64, H, W * 0.4, H]).fill({ color: 0xa8b8e0, alpha: 0.22 });
    shaft.filters = [new BlurFilter({ strength: 12 })];
    world.addChild(shaft);
    const stairs = new Graphics();
    for (let i = 0; i < 6; i++) stairs.rect(i * 26, GROUND_Y - 80 + i * 14, 40, 10).fill(0x101014);
    world.addChild(stairs);
    ground(world, 0x050507);
    const backlight = new Graphics().ellipse(W * 0.52, GROUND_Y - 80, 70, 90).fill({ color: 0x8a9ccc, alpha: 0.35 });
    backlight.filters = [new BlurFilter({ strength: 24 })];
    backlight.alpha = 0;
    world.addChild(backlight);
    const haros = place(drawHarosChained(0x5a4a40), W * 0.52, GROUND_Y - 40);
    haros.alpha = 0;
    const aren = drawAnimatedHero();
    place(aren.root, 20, GROUND_Y - 80);
    aren.sword.rotation = 1.35;
    world.addChild(haros, aren.root);
    const reveal = at('well-echo');
    return {
      actors: { HAROS: haros, AREN: aren.root },
      cue: (id) => {
        if (id === 'well-echo') shake(2);
      },
      update: (time, dt, step) => {
        // Aren walks down the stairs, then stands facing the chained figure
        const down = step >= reveal;
        aren.root.x = approach(aren.root.x, down ? W * 0.3 : 130, dt, 2200);
        aren.root.y = approach(aren.root.y, down ? GROUND_Y : GROUND_Y - 10, dt, 2200);
        haros.alpha = approach(haros.alpha, down ? 1 : 0, dt, 1600);
        backlight.alpha = haros.alpha * (0.85 + Math.sin(time / 1500) * 0.15);
        haros.rotation = Math.sin(time / 2400) * 0.02;
        shaft.alpha = 0.8 + Math.sin(time / 1700) * 0.2;
        if (Math.random() < 0.03) burst(W * (0.4 + Math.random() * 0.2), 0, 1, 0x8fa0c0, 0.02, 0.0005, 1.5);
        void fx;
      },
    };
  },

  'a2-change'({ world }) {
    sky(world, 0x090c15, 0x22202c);
    starfield(world, 70, 11);
    eveningStar(world, W * 0.8, 34, 1.4);
    temple(world, W * 0.12, GROUND_Y - 24, 0x141520, 0.7);
    ground(world);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.35);
    aren.sword.rotation = 1.35;
    const vael = place(drawVael(true), W * 0.58);
    vael.scale.set(1.35);
    world.addChild(aren.root, vael);
    return {
      actors: { AREN: aren.root, VAEL: vael },
      update: (time) => {
        vael.y = GROUND_Y - 4 - Math.sin(time / 900) * 3;
      },
    };
  },

  'a2-catastrophe'({ world, at, burst, shake, flash }) {
    // four phases that crossfade: sickbed, the ritual, the collapse, Vael revealed
    const phases = [new Container(), new Container(), new Container(), new Container()];
    phases.forEach((p, i) => {
      p.alpha = i === 0 ? 1 : 0;
      world.addChild(p);
    });

    // 1. sickbed by candlelight
    const [bed, ritual, ruin, reveal] = phases;
    bed.addChild(new Graphics().rect(0, 0, W, H).fill(0x15110e));
    const moon = new Graphics().rect(W * 0.18, 40, 60, 80).fill({ color: 0x8fa4d0, alpha: 0.5 });
    const moonSpill = new Graphics().poly([W * 0.18, 120, W * 0.18 + 60, 120, W * 0.4, GROUND_Y, W * 0.26, GROUND_Y]).fill({ color: 0x8fa4d0, alpha: 0.12 });
    moonSpill.filters = [new BlurFilter({ strength: 10 })];
    bed.addChild(moon, moonSpill, new Graphics().rect(W * 0.18 + 28, 40, 4, 80).fill(0x15110e));
    const candle = new Graphics().circle(W * 0.62, GROUND_Y - 60, 60).fill({ color: 0xff9a40, alpha: 0.3 });
    candle.filters = [new BlurFilter({ strength: 20 })];
    bed.addChild(candle, new Graphics().rect(W * 0.62 - 2, GROUND_Y - 58, 4, 10).fill(0xffe0a0));
    bed.addChild(new Graphics().rect(W * 0.38, GROUND_Y - 22, 150, 8).fill(0x1a1410).rect(W * 0.38, GROUND_Y - 14, 6, 14).fill(0x1a1410).rect(W * 0.38 + 144, GROUND_Y - 14, 6, 14).fill(0x1a1410));
    const nanBed = place(drawNanLying(), W * 0.38 + 80, GROUND_Y - 22);
    const arenBed = drawAnimatedHero();
    place(arenBed.root, W * 0.3);
    arenBed.sword.rotation = 1.35;
    bed.addChild(nanBed, arenBed.root);

    // 2. dawn at the gate: the ritual
    const dawn = new Graphics();
    for (let i = 0; i < 30; i++) dawn.rect(0, (GROUND_Y * i) / 30, W, GROUND_Y / 30 + 1).fill(mixColor(0x1c1a22, 0x6a5a5a, i / 29));
    ritual.addChild(dawn);
    const gate = new Graphics().rect(W * 0.7, GROUND_Y - 120, 30, 120).fill(INK).rect(W * 0.7 + 90, GROUND_Y - 120, 30, 120).fill(INK).rect(W * 0.7 - 10, GROUND_Y - 136, 140, 18).fill(INK);
    ritual.addChild(gate, new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x0a0909));
    const silence = new Graphics();
    for (let i = 0; i < 9; i++) silence.circle(W * 0.74 + i * 14, GROUND_Y - 20 - (i % 3) * 18, 26).fill({ color: 0x000000, alpha: 0.6 });
    silence.filters = [new BlurFilter({ strength: 10 })];
    const circle = new Graphics().ellipse(0, 0, 70, 12).stroke({ width: 3, color: 0xd02020 });
    circle.position.set(W * 0.4, GROUND_Y + 4);
    circle.alpha = 0;
    const circleGlow = new Graphics().ellipse(0, 0, 80, 18).fill({ color: 0xff2a1a, alpha: 0.5 });
    circleGlow.filters = [new BlurFilter({ strength: 12 })];
    circleGlow.position.copyFrom(circle.position);
    circleGlow.alpha = 0;
    const arenRit = drawAnimatedHero();
    place(arenRit.root, W * 0.34);
    const vaelRit = place(drawVael(), W * 0.48);
    ritual.addChild(silence, circleGlow, circle, arenRit.root, vaelRit);

    // 3. the temple falls
    ruin.addChild(new Graphics().rect(0, 0, W, H).fill(0x15110f));
    const columns: Graphics[] = [];
    for (let i = 0; i < 6; i++) {
      const col = new Graphics().rect(-7, -110, 14, 110).fill(0x2a2420);
      col.position.set(W * 0.32 + i * 46, GROUND_Y);
      columns.push(col);
      ruin.addChild(col);
    }
    ruin.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x0b0908));
    const rubble = new Graphics();
    for (let i = 0; i < 26; i++) rubble.rect(W * 0.3 + Math.random() * 300, GROUND_Y - Math.random() * 26, 14 + Math.random() * 24, 10 + Math.random() * 10).fill(0x1e1a17);
    rubble.alpha = 0;
    const nanRubble = place(drawNanLying(), W * 0.52, GROUND_Y);
    nanRubble.alpha = 0;
    const arenKneel = drawAnimatedHero('kneel');
    place(arenKneel.root, W * 0.42);
    arenKneel.root.scale.y = 0.8;
    arenKneel.sword.visible = false;
    arenKneel.root.alpha = 0;
    ruin.addChild(rubble, nanRubble, arenKneel.root);

    // 4. Vael revealed
    const red = new Graphics();
    for (let i = 0; i < 30; i++) red.rect(0, (H * i) / 30, W, H / 30 + 1).fill(mixColor(0x0a0404, 0x5a1610, i / 29));
    reveal.addChild(red, new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x050303));
    const vaelBig = place(drawVael(true), W * 0.6, GROUND_Y + 10);
    vaelBig.scale.set(2.4);
    const core = new Graphics().poly([-8, 0, 8, 0, 5, -56, 0, -62, -5, -56]).fill(INK);
    vaelBig.addChild(core);
    const arenSmall = drawAnimatedHero('kneel');
    place(arenSmall.root, W * 0.28);
    arenSmall.root.scale.set(0.9, 0.75);
    arenSmall.sword.visible = false;
    reveal.addChild(vaelBig, arenSmall.root);

    const phaseStart = [0, at('cat.ritual.01') - 1, at('temple-collapse'), at('cat.vael.04')];
    const sealAt = at('seal-ritual');
    // the speaking actors change with the phase, so this object is updated each frame
    const actors: Built['actors'] = { NINE: nanBed, AREN: arenBed.root, VAEL: vaelRit };

    return {
      actors,
      cue: (id) => {
        if (id === 'seal-ritual') burst(W * 0.4, GROUND_Y, 30, 0xff3020, 0.12, -0.0002, 2);
        if (id === 'chains-break') {
          flash(0xffffff, 0.8);
          shake(12);
          burst(W * 0.4, GROUND_Y, 50, 0xff4030, 0.3, 0.0004, 2.5);
        }
        if (id === 'temple-collapse') {
          shake(16);
          burst(W * 0.5, GROUND_Y - 40, 70, 0x5a5048, 0.2, 0.0003, 3);
        }
      },
      update: (time, dt, step) => {
        let phase = 0;
        phaseStart.forEach((s, i) => {
          if (s >= 0 && step >= s) phase = i;
        });
        phases.forEach((p, i) => {
          p.alpha = approach(p.alpha, i === phase ? 1 : 0, dt, 600);
          if (i !== phase && p.alpha < 0.02) p.alpha = 0;
          p.visible = p.alpha > 0;
        });
        // the speaking actor depends on the phase
        actors.NINE = phase === 2 ? nanRubble : nanBed;
        actors.AREN = [arenBed.root, arenRit.root, arenKneel.root, arenSmall.root][phase];
        actors.VAEL = phase === 3 ? vaelBig : vaelRit;

        candle.alpha = 0.8 + Math.random() * 0.2;
        const sealing = step >= sealAt;
        circle.alpha = approach(circle.alpha, sealing ? 1 : 0, dt, 800);
        circleGlow.alpha = sealing ? 0.6 + Math.sin(time / 120) * 0.3 : 0;
        silence.x = Math.sin(time / 900) * 6;
        vaelRit.y = GROUND_Y - Math.sin(time / 800) * 3;
        if (step >= phaseStart[2]) {
          columns.forEach((c, i) => {
            c.rotation = approach(c.rotation, (i % 2 ? 1 : -1) * (1.2 + i * 0.05), dt, 500 + i * 120);
            c.alpha = approach(c.alpha, 0.5, dt, 2000);
          });
          rubble.alpha = approach(rubble.alpha, 1, dt, 900);
          nanRubble.alpha = approach(nanRubble.alpha, 1, dt, 1500);
          arenKneel.root.alpha = approach(arenKneel.root.alpha, 1, dt, 1500);
        }
        vaelBig.y = GROUND_Y + 10 - Math.sin(time / 1000) * 4;
        // the last step fades everything to black
        if (step >= phaseStart[3] + 3) world.alpha = approach(world.alpha, 0.15, dt, 2500);
      },
    };
  },
};

/** Myrrhane burning, for the Act 3 scenes; each scene adds its own people. */
function ruinsScenes(): Record<string, (ctx: Ctx) => Built> {
  const base = (ctx: Ctx, extra: 'ash' | 'keepers' | 'vael' | 'ilias') => {
    const { world, fx, burst } = ctx;
    sky(world, 0x140806, 0x7a2a12);
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 120;
      world.addChild(new Graphics().rect(x, GROUND_Y - 60 - (i % 3) * 20, 70, 80).fill(0x1a0e0a));
    }
    const fires: Graphics[] = [];
    for (const x of [W * 0.15, W * 0.42, W * 0.7, W * 0.9]) {
      const f = new Graphics().circle(x, GROUND_Y - 50, 40).fill({ color: 0xff5a1a, alpha: 0.5 });
      f.filters = [new BlurFilter({ strength: 18 })];
      world.addChild(f);
      fires.push(f);
    }
    world.addChild(
      new Graphics()
        .poly([W * 0.3, GROUND_Y, W * 0.48, GROUND_Y - 18, W * 0.49, GROUND_Y - 12, W * 0.31, GROUND_Y + 6])
        .fill(0x2a2420),
    );
    ground(world, 0x0e0806);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.35);
    aren.sword.rotation = 1.35;
    const dog = drawDog();
    place(dog.root, W * 0.28, GROUND_Y, true);
    dog.lying.visible = false;
    dog.standing.visible = true;
    world.addChild(aren.root, dog.root);
    const actors: Built['actors'] = { AREN: aren.root };
    let vael: Container | null = null;
    if (extra === 'ash') {
      const ilias = place(drawIlias(), W * 0.55, GROUND_Y, true);
      animateTownsfolk(ilias, 'ilias');
      const smith = drawSmith();
      animateTownsfolk(smith.root, 'brennos');
      place(smith.root, W * 0.8, GROUND_Y, true);
      world.addChild(ilias, smith.root);
      Object.assign(actors, { ILIAS: ilias, SMITH: smith.root });
    } else if (extra === 'keepers') {
      const theia = place(drawPerson('woman'), W * 0.58);
      animateTownsfolk(theia, 'theia');
      const hoods = [0.66, 0.74, 0.82].map((x) => place(drawEnemy('cult', 0), W * x));
      world.addChild(theia, ...hoods);
      actors.THEIA = theia;
    } else if (extra === 'vael') {
      const grave = new Graphics().rect(W * 0.5 - 6, GROUND_Y - 30, 12, 30).fill(0x2a2420).rect(W * 0.5 - 16, GROUND_Y - 22, 32, 6).fill(0x2a2420);
      vael = place(drawVael(true), W * 0.65);
      vael.scale.set(1.2);
      world.addChild(grave, vael);
      actors.VAEL = vael;
    } else {
      const ilias = place(drawIlias(), W * 0.55, GROUND_Y, true);
      animateTownsfolk(ilias, 'ilias');
      world.addChild(ilias);
      actors.ILIAS = ilias;
    }
    return {
      actors,
      update: (time: number) => {
        fires.forEach((f, i) => (f.alpha = 0.6 + Math.sin(time / (100 + i * 23)) * 0.2 + Math.random() * 0.1));
        if (Math.random() < 0.12) burst(W * Math.random(), GROUND_Y - 40, 1, 0xff9a40, 0.04, -0.0004, 1.5);
        if (vael) vael.y = GROUND_Y - Math.sin(time / 900) * 3;
        void fx;
      },
    };
  };
  return {
    'a3-ashes': (ctx) => base(ctx, 'ash'),
    'a3-keepers': (ctx) => base(ctx, 'keepers'),
    'a3-vael': (ctx) => base(ctx, 'vael'),
    'a3-ilias': (ctx) => base(ctx, 'ilias'),
  };
}

/** Ur-Sakkar under the last seal, and the gate in the sky. */
function sealScenes(): Record<string, (ctx: Ctx) => Built> {
  const seal = (ctx: Ctx, mode: 'end' | 'hand' | 'keepers' | 'gate') => {
    const { world, burst } = ctx;
    const gate = mode === 'gate';
    sky(world, gate ? 0x100408 : 0x04040c, gate ? 0x6a2030 : 0x30205a);
    starfield(world, 60, 41);
    const ring = new Graphics().circle(0, 0, 46).stroke({ width: 3, color: gate ? 0xffffff : 0xc8a0ff });
    const ringGlow = new Graphics().circle(0, 0, 70).fill({ color: gate ? 0xdfe6ff : 0xb090ff, alpha: 0.35 });
    ringGlow.filters = [new BlurFilter({ strength: 22 })];
    const sealC = new Container();
    sealC.addChild(ringGlow, ring);
    sealC.position.set(W * 0.5, 70);
    world.addChild(sealC);
    for (let i = 0; i < 5; i++) world.addChild(new Graphics().rect(W * 0.3 + i * 24, GROUND_Y - 22 - i * 16, 300 - i * 48, 22).fill(0x0e0a1a));
    ground(world, 0x06050c);
    const aren = drawAnimatedHero();
    place(aren.root, W * 0.4);
    const vael = place(drawVael(gate), W * 0.6);
    world.addChild(aren.root, vael);
    const actors: Built['actors'] = { AREN: aren.root, VAEL: vael };
    if (mode === 'end' || mode === 'hand') {
      const dog = drawDog();
      place(dog.root, W * 0.32, GROUND_Y, true);
      dog.lying.visible = false;
      dog.standing.visible = true;
      world.addChild(dog.root);
    }
    if (mode === 'keepers' || mode === 'hand') {
      const theia = place(drawPerson('woman'), W * 0.2);
      animateTownsfolk(theia, 'theia');
      world.addChild(theia);
      actors.THEIA = theia;
    }
    let hesper: Container | null = null;
    if (gate) {
      hesper = place(drawHesper(), W * 0.5, 40);
      hesper.scale.set(1.6);
      world.addChild(hesper);
      actors.HESPER = hesper;
    }
    return {
      actors,
      update: (time: number, dt: number) => {
        ring.rotation += dt / 4000;
        ringGlow.alpha = 0.8 + Math.sin(time / 400) * 0.2;
        vael.y = GROUND_Y - Math.sin(time / 800) * 3;
        if (hesper) hesper.y = approach(hesper.y, GROUND_Y - 10, dt, 3000);
        if (Math.random() < 0.06) burst(W * 0.5 + (Math.random() - 0.5) * 80, 70, 1, gate ? 0xffffff : 0xc8a0ff, 0.05, 0.0002, 1.5);
      },
    };
  };
  return {
    'a4-end': (ctx) => seal(ctx, 'end'),
    'a4-road': (ctx) => seal(ctx, 'keepers'),
    'f5-hand': (ctx) => seal(ctx, 'hand'),
    'f5-haros': (ctx) => seal(ctx, 'keepers'),
    'f5-hesper': (ctx) => seal(ctx, 'gate'),
    'f5-end': (ctx) => seal(ctx, 'gate'),
  };
}

/** Before the tale: two proud judges on a balcony of heaven; the gods answer; they fall. */
function coldOpen(ctx: Ctx): Built {
  const { world, fx, at, last, burst, flash, shake } = ctx;
  // heaven at dusk: deep blue above, gold below, so figures of light stand out
  const sky = new Graphics();
  for (let i = 0; i < 40; i++) sky.rect(0, Math.floor((H * i) / 40), W, Math.ceil(H / 40)).fill(mixColor(0x1c2548, 0xd8a860, (i / 39) ** 1.3));
  world.addChild(sky);
  starfield(world, 40, 61);
  // far below, through a gap in the clouds, the lights of Myrrhane
  const earth = new Graphics().ellipse(W * 0.5, H + 10, W * 0.3, 50).fill(0x1a2030);
  const town = new Graphics();
  const rnd = seeded(23);
  for (let i = 0; i < 26; i++) town.circle(W * 0.32 + rnd() * W * 0.36, H - 6 - rnd() * 18, 0.8 + rnd() * 0.8).fill({ color: 0xffb060, alpha: 0.9 });
  world.addChild(earth, town);
  // drifting cloud banks
  const clouds: { g: Graphics; speed: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const y = H * 0.55 + (i % 3) * 22 + rnd() * 10;
    const g = new Graphics().ellipse(0, 0, 90 + rnd() * 120, 16 + rnd() * 12).fill({ color: 0xf4d8b0, alpha: 0.45 + rnd() * 0.3 });
    g.filters = [new BlurFilter({ strength: 8 })];
    g.position.set(rnd() * W, y);
    // leave the gap over the town clear
    if (Math.abs(g.x - W * 0.5) < 110) g.x += g.x < W * 0.5 ? -140 : 140;
    world.addChild(g);
    clouds.push({ g, speed: 0.004 + rnd() * 0.006 });
  }
  // the balcony: a marble ledge between two columns
  const ledgeY = H * 0.62;
  const balcony = new Graphics()
    .rect(W * 0.2, ledgeY, W * 0.6, 10)
    .fill(0xe8dcc0)
    .rect(W * 0.2, ledgeY + 10, W * 0.6, 5)
    .fill(0xb8a888)
    .rect(W * 0.2, 0, 22, ledgeY)
    .fill(0xeadfc6)
    .rect(W * 0.8 - 22, 0, 22, ledgeY)
    .fill(0xeadfc6);
  for (let i = 0; i < 12; i++) balcony.rect(W * 0.23 + i * W * 0.046, ledgeY - 14, 4, 14).fill(0xd8ccae);
  balcony.rect(W * 0.21, ledgeY - 17, W * 0.58, 4).fill(0xe8dcc0);
  world.addChild(balcony);
  // the two judges, figures of light: Vael gold, Haros copper
  const vael = place(drawVael(), W * 0.42, ledgeY);
  const haros = place(drawVael(), W * 0.58, ledgeY, true);
  haros.tint = 0xffd2b4;
  world.addChild(vael, haros);
  // the gods: a light above everything that grows when it speaks, with rays reaching down
  const godLight = new Container();
  const core = new Graphics().circle(W * 0.5, -30, 150).fill({ color: 0xfff6e0, alpha: 0.95 });
  core.filters = [new BlurFilter({ strength: 50, quality: 4 })];
  const rays = new Graphics();
  for (let i = 0; i < 9; i++) {
    const a = -0.9 + (i / 8) * 1.8;
    rays.poly([W * 0.5 - 6, -20, W * 0.5 + 6, -20, W * 0.5 + Math.sin(a) * 420 + 30, H, W * 0.5 + Math.sin(a) * 420 - 30, H]).fill({ color: 0xfff0c8, alpha: 0.12 });
  }
  rays.filters = [new BlurFilter({ strength: 10 })];
  godLight.addChild(rays, core);
  godLight.alpha = 0;
  world.addChild(godLight);
  // the scene fades out over black, not by thinning the world (that shows the sky's seams)
  const fade = new Graphics().rect(0, 0, W, H).fill(0x000000);
  fade.alpha = 0;
  const trails = new Graphics();
  fx.addChild(trails, fade);

  const godsAt = at('co.gods.01') - 1;
  const fallAt = last;
  let fell = false;
  return {
    actors: { YOUNG_VAEL: vael, YOUNG_HAROS: haros, GODS: godLight },
    update: (time, dt, step) => {
      for (const c of clouds) {
        c.g.x += c.speed * dt;
        if (c.g.x > W + 200) c.g.x = -200;
      }
      town.alpha = 0.7 + Math.sin(time / 700) * 0.2;
      const speaking = step >= godsAt && step < fallAt;
      godLight.alpha = approach(godLight.alpha, speaking ? 1 : 0, dt, 1500);
      godLight.scale.set(1 + (speaking ? Math.sin(time / 900) * 0.05 : 0));
      if (step >= fallAt) {
        if (!fell) {
          fell = true;
          flash(0xffffff, 0.6);
          shake(6);
        }
        // they fall through the clouds, trailing light
        for (const [fig, x0] of [[vael, W * 0.42], [haros, W * 0.58]] as const) {
          fig.y = approach(fig.y, H + 120, dt, 1600);
          fig.x = approach(fig.x, x0 + (x0 < W / 2 ? -30 : 30), dt, 1600);
          fig.alpha = approach(fig.alpha, 0.4, dt, 2000);
          if (Math.random() < 0.5) burst(fig.x, fig.y - 40, 1, x0 < W / 2 ? 0xffe8a0 : 0xffb890, 0.02, -0.0002, 2);
        }
        trails.clear();
        trails.moveTo(W * 0.42, ledgeY - 40).lineTo(vael.x, vael.y - 40).stroke({ width: 3, color: 0xffe8a0, alpha: 0.5 });
        trails.moveTo(W * 0.58, ledgeY - 40).lineTo(haros.x, haros.y - 40).stroke({ width: 3, color: 0xffb890, alpha: 0.5 });
        fade.alpha = approach(fade.alpha, 0.65, dt, 3000);
      } else {
        vael.y = ledgeY - Math.sin(time / 900) * 2;
        haros.y = ledgeY - Math.sin(time / 900 + 1.2) * 2;
      }
    },
  };
}

/** The fallen ending: Haros's last chain, then what comes after the gate. */
function fallenScenes(): Record<string, (ctx: Ctx) => Built> {
  /** Cross-fades between phase containers as the scene moves on. */
  const phased = (world: Container, n: number) => {
    const phases = Array.from({ length: n }, () => new Container());
    phases.forEach((p, i) => {
      p.alpha = i === 0 ? 1 : 0;
      p.visible = i === 0;
      world.addChild(p);
    });
    const show = (phase: number, dt: number) =>
      phases.forEach((p, i) => {
        p.alpha = approach(p.alpha, i === phase ? 1 : 0, dt, 700);
        if (i !== phase && p.alpha < 0.02) p.alpha = 0;
        p.visible = p.alpha > 0;
      });
    return { phases, show };
  };
  const phaseOf = (starts: number[], step: number) => {
    let phase = 0;
    starts.forEach((s, i) => {
      if (s >= 0 && step >= s) phase = i;
    });
    return phase;
  };
  const gradient = (c: Container, top: number, bottom: number, h = H) => {
    const g = new Graphics();
    for (let i = 0; i < 30; i++) g.rect(0, (h * i) / 30, W, h / 30 + 1).fill(mixColor(top, bottom, (i / 29) ** 1.6));
    c.addChild(g);
  };
  const kneeling = (color = INK) => {
    const k = drawPerson('woman', color);
    k.scale.set(1, 0.62);
    return k;
  };

  const lastSeal = (ctx: Ctx): Built => {
    const { world, at, burst } = ctx;
    const { phases, show } = phased(world, 2);
    const [stairs, depths] = phases;

    // 1. the stairs of the Well: Theia on her knees, the Keepers scattered
    gradient(stairs, 0x04040c, 0x30205a, GROUND_Y);
    for (let i = 0; i < 5; i++) stairs.addChild(new Graphics().rect(W * 0.3 + i * 24, GROUND_Y - 22 - i * 16, 300 - i * 48, 22).fill(0x0e0a1a));
    stairs.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x06050c));
    const fallen = [0.14, 0.24, 0.78].map((x, i) => {
      const k = place(drawEnemy('cult', 0), W * x, GROUND_Y - 2);
      k.rotation = i % 2 ? 1.5 : -1.5;
      k.alpha = 0.8;
      return k;
    });
    const theia = place(kneeling(), W * 0.56);
    const arenTop = drawAnimatedHero();
    place(arenTop.root, W * 0.4);
    arenTop.sword.rotation = 1.2;
    // the light in his eyes now
    const eyes = new Graphics().circle(3, -63, 1.4).fill(0xffe08a).circle(-1, -63, 1.2).fill(0xffe08a);
    arenTop.root.addChild(eyes);
    const vaelTop = place(drawVael(), W * 0.3);
    stairs.addChild(...fallen, theia, arenTop.root, vaelTop);

    // 2. the bottom of the Well: Haros in his last chain
    depths.addChild(new Graphics().rect(0, 0, W, H).fill(0x07070a));
    const rnd = seeded(9);
    const bricks = new Graphics();
    for (let y = 0; y < H; y += 14) for (let x = (y / 14) % 2 ? -20 : 0; x < W; x += 40) bricks.rect(x + 1, y + 1, 38, 12).fill(mixColor(0x09090c, 0x121014, rnd()));
    depths.addChild(bricks);
    const glow = new Graphics().ellipse(W * 0.55, GROUND_Y - 70, 80, 90).fill({ color: 0xffd890, alpha: 0.25 });
    glow.filters = [new BlurFilter({ strength: 26 })];
    depths.addChild(glow);
    depths.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x050507));
    const haros = place(drawHarosChained(0x5a4a40), W * 0.6, GROUND_Y - 40);
    const arenLow = drawAnimatedHero();
    place(arenLow.root, W * 0.3);
    arenLow.root.addChild(eyes.clone());
    arenLow.sword.visible = false;
    depths.addChild(haros, arenLow.root);

    const starts = [0, at('f5.haros.01') - 1];
    const actors: Built['actors'] = { THEIA: theia, AREN: arenTop.root, VAEL: vaelTop, HAROS: haros };
    return {
      actors,
      update: (time, dt, step) => {
        const phase = phaseOf(starts, step);
        show(phase, dt);
        actors.AREN = phase === 0 ? arenTop.root : arenLow.root;
        vaelTop.y = GROUND_Y - Math.sin(time / 800) * 3;
        haros.y = GROUND_Y - 40 + Math.sin(time / 1500) * 1.5;
        glow.alpha = 0.8 + Math.sin(time / 700) * 0.2;
        if (phase === 1 && Math.random() < 0.04) burst(W * 0.55, GROUND_Y - 140, 1, 0x8a7a68, 0.02, 0.0002, 1.5);
      },
    };
  };

  const afterTheGate = (ctx: Ctx): Built => {
    const { world, at, last, burst } = ctx;
    const { phases, show } = phased(world, 5);
    const [heavens, kneel, waiting, years, end] = phases;

    // 1. beyond the gate: pale, endless, and empty thrones
    gradient(heavens, 0xd8d4c8, 0x8a8478);
    const gateRing = new Graphics().circle(W * 0.5, 60, 120).stroke({ width: 6, color: 0xf6f2e6, alpha: 0.5 });
    gateRing.filters = [new BlurFilter({ strength: 3 })];
    heavens.addChild(gateRing);
    const floor = new Graphics().rect(W * 0.12, GROUND_Y - 6, W * 0.76, 12).fill({ color: 0xb8b2a4, alpha: 0.8 });
    heavens.addChild(floor);
    for (let i = 0; i < 7; i++) {
      const x = W * 0.18 + i * W * 0.1;
      const throne = new Graphics()
        .rect(x - 12, GROUND_Y - 34 - (i === 3 ? 16 : 0), 24, 34 + (i === 3 ? 16 : 0))
        .fill(0x9a9486)
        .rect(x - 14, GROUND_Y - 16, 28, 6)
        .fill(0x8a8476);
      // one or two have crumbled
      if (i === 1 || i === 5) throne.rotation = i === 1 ? -0.12 : 0.1;
      heavens.addChild(throne);
    }
    const arenH = drawAnimatedHero('idle', { body: 0x2a2620, cloak: 0x2a2620, blade: 0x3a3630 });
    place(arenH.root, W * 0.42, GROUND_Y - 6);
    const vaelH = place(drawVael(), W * 0.56, GROUND_Y - 6);
    heavens.addChild(arenH.root, vaelH);

    // 2. Myrrhane kneels; one man does not
    gradient(kneel, 0x1a0e12, 0x8a5a30, GROUND_Y);
    for (let i = 0; i < 9; i++) kneel.addChild(new Graphics().rect(i * 90 - 10, GROUND_Y - 50 - (i % 3) * 18, 70, 70).fill(0x1a120e));
    kneel.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x0a0706));
    const skyLights = new Graphics().circle(W * 0.42, 40, 6).fill(0xfff0c0).circle(W * 0.5, 34, 8).fill(0xfff6d8);
    const skyGlow = new Graphics().ellipse(W * 0.46, 40, 90, 40).fill({ color: 0xffe0a0, alpha: 0.4 });
    skyGlow.filters = [new BlurFilter({ strength: 20 })];
    kneel.addChild(skyGlow, skyLights);
    const crowd = new Container();
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const k = kneeling(row ? 0x0c0908 : 0x120e0c);
        k.position.set(W * 0.08 + i * 46 + row * 22, GROUND_Y - row * 6);
        k.scale.set(0.9 - row * 0.15, 0.55 - row * 0.08);
        crowd.addChild(k);
      }
    }
    kneel.addChild(crowd);
    const forge = drawForge();
    forge.root.position.set(W * 0.8, GROUND_Y);
    const smith = drawSmith();
    animateTownsfolk(smith.root, 'brennos');
    place(smith.root, W * 0.86, GROUND_Y, true);
    kneel.addChild(forge.root, smith.root);

    // 3. at the top of the Well's stairs, a grey dog waits
    gradient(waiting, 0x0a0c18, 0x5a3a4a, GROUND_Y);
    starfield(waiting, 40, 77);
    for (let i = 0; i < 5; i++) waiting.addChild(new Graphics().rect(W * 0.1 + i * 26, GROUND_Y - 70 + i * 14, W * 0.5 - i * 26, 14).fill(0x14101a));
    waiting.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x07060a));
    const dog = drawDog();
    place(dog.root, W * 0.3, GROUND_Y - 70, true);
    dog.standing.visible = false;
    dog.lying.visible = true;
    const bowl = new Graphics().ellipse(W * 0.36, GROUND_Y - 72, 7, 3).fill(0x3a3028);
    waiting.addChild(bowl, dog.root);

    // 4. years later: Aren on a throne of the old temple, Ilias kneeling to learn
    gradient(years, 0x0c0806, 0x3a2414);
    const hall = new Graphics();
    for (let i = 0; i < 6; i++) hall.rect(W * 0.1 + i * W * 0.16, 20, 16, GROUND_Y - 20).fill(0x1a120c);
    years.addChild(hall, new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x080504));
    const shaftY = new Graphics().poly([W * 0.48, 0, W * 0.56, 0, W * 0.62, GROUND_Y, W * 0.44, GROUND_Y]).fill({ color: 0xffe0a0, alpha: 0.18 });
    shaftY.filters = [new BlurFilter({ strength: 14 })];
    years.addChild(shaftY);
    const throne = new Graphics().rect(W * 0.53 - 20, GROUND_Y - 70, 40, 70).fill(0x241810).rect(W * 0.53 - 26, GROUND_Y - 30, 52, 8).fill(0x2a1c12);
    years.addChild(throne);
    const arenY = drawAnimatedHero('kneel');
    place(arenY.root, W * 0.53, GROUND_Y - 22);
    arenY.root.scale.set(1, 0.85);
    arenY.sword.rotation = 1.5;
    const eyesY = new Graphics().circle(3, -63, 1.6).fill(0xffe08a).circle(-1, -63, 1.4).fill(0xffe08a);
    const eyesGlow = eyesY.clone();
    eyesGlow.filters = [new BlurFilter({ strength: 3 })];
    arenY.root.addChild(eyesGlow, eyesY);
    const vaelGhost = place(drawVael(), W * 0.62, GROUND_Y - 20);
    vaelGhost.alpha = 0.35;
    const ilias = place(drawIlias(), W * 0.38, GROUND_Y);
    animateTownsfolk(ilias, 'ilias');
    ilias.scale.set(-1, 0.7);
    const candles = new Graphics();
    for (const x of [0.44, 0.62]) candles.rect(W * x, GROUND_Y - 14, 3, 14).fill(0xd8c8a0).circle(W * x + 1.5, GROUND_Y - 17, 2.5).fill(0xffc060);
    years.addChild(vaelGhost, arenY.root, ilias, candles);

    // 5. the end: an empty sky, and something moving in it
    gradient(end, 0x020205, 0x0a0a18);
    starfield(end, 90, 13);
    const mover = new Graphics().circle(0, 0, 2.2).fill(0xfff6d8);
    const moverGlow = new Graphics().circle(0, 0, 8).fill({ color: 0xffe9b0, alpha: 0.6 });
    moverGlow.filters = [new BlurFilter({ strength: 6 })];
    const moving = new Container();
    moving.addChild(moverGlow, mover);
    moving.position.set(W * 0.2, 40);
    end.addChild(moving);

    const brennos = at('f5.brennos.01');
    const epi = at('f5.epi.01');
    const starts = [0, brennos - 1, brennos + 1, epi - 1, last];
    const actors: Built['actors'] = { AREN: arenH.root, VAEL: vaelH, SMITH: smith.root, ILIAS: ilias };
    return {
      actors,
      update: (time, dt, step) => {
        const phase = phaseOf(starts, step);
        show(phase, dt);
        actors.AREN = phase === 3 ? arenY.root : arenH.root;
        actors.VAEL = phase === 3 ? vaelGhost : vaelH;
        vaelH.y = GROUND_Y - 6 - Math.sin(time / 800) * 3;
        gateRing.alpha = 0.6 + Math.sin(time / 1400) * 0.15;
        if (phase === 0 && Math.random() < 0.05) burst(W * Math.random(), 0, 1, 0xf6f2e6, 0.01, 0.00005, 1.5);
        skyLights.alpha = 0.8 + Math.sin(time / 300) * 0.2;
        forge.glow.alpha = 0.6 + Math.random() * 0.2;
        dog.tails.forEach((t) => (t.rotation = Math.sin(time / 1400) * 0.08));
        eyesGlow.alpha = 0.7 + Math.sin(time / 900) * 0.3;
        candles.alpha = 0.85 + Math.random() * 0.15;
        if (phase === 4) {
          moving.x = approach(moving.x, W * 0.75, dt, 9000);
          moving.y = 40 + Math.sin(time / 1300) * 6;
        }
      },
    };
  };

  return { 'f5-haros': lastSeal, 'f5-end': afterTheGate };
}

interface Props {
  scene: Scene;
  /** -1 on the title card. */
  step: number;
}

/** Scenes that reuse another scene's picture. */
const ALIAS: Record<string, string> = { 'a4-haros': 'a2-haros', 'h5-down': 'a2-haros', 'h5-chains': 'a2-haros' };

export function StoryBackdrop({ scene, step }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stepRef = useRef(step);
  const cueRef = useRef<((id: string) => void) | null>(null);

  useEffect(() => {
    stepRef.current = step;
    const sfx = step >= 0 ? scene.steps[step]?.sfx : undefined;
    if (sfx) cueRef.current?.(sfx);
  }, [step, scene]);

  useEffect(() => {
    const builder = BUILDERS[scene.id] ?? BUILDERS[ALIAS[scene.id] ?? ''];
    if (!builder) return;
    let alive = true;
    let lease: Lease | null = null;
    void acquireApp(W, H, 0x000000).then((l) => {
        if (!alive) {
          releaseApp(l);
          return;
        }
        lease = l;
        const app = l.app;
        host.current?.appendChild(app.canvas);

        const world = new Container();
        const fx = new Container();
        const flashG = new Graphics().rect(0, 0, W, H).fill(0xffffff);
        flashG.alpha = 0;
        const vignette = new Graphics().rect(-40, -40, W + 80, H + 80).stroke({ width: 110, color: 0x000000, alpha: 0.6 });
        vignette.filters = [new BlurFilter({ strength: 40, quality: 4 })];
        app.stage.addChild(world);

        const particles: Particle[] = [];
        let shakeAmt = 0;
        const ctx: Ctx = {
          world,
          fx,
          at: (id) => scene.steps.findIndex((s) => s.line === id || s.sfx === id),
          last: scene.steps.length - 1,
          burst: (x, y, n, color, speed, gravity, size = 2) => {
            for (let i = 0; i < n; i++) {
              const g = new Graphics().rect(-size / 2, -size / 2, size, size).fill(color);
              g.position.set(x, y);
              fx.addChild(g);
              const a = Math.random() * Math.PI * 2;
              const v = speed * (0.3 + Math.random() * 0.9);
              const life = 600 + Math.random() * 900;
              particles.push({ g, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, gravity, life, maxLife: life });
            }
          },
          shake: (n) => (shakeAmt = Math.max(shakeAmt, n)),
          flash: (color, alpha) => {
            flashG.tint = color;
            flashG.alpha = alpha;
          },
        };
        const built = builder(ctx);
        // flashbacks: a memory drawn over the present while its steps play
        const memoryKinds = new Set(scene.steps.map((st) => st.memory).filter(Boolean));
        const memories: Partial<Record<'well' | 'star', Memory & { holder: Container }>> = {};
        for (const kind of memoryKinds) {
          const m = kind === 'well' ? buildWellMemory(W, H, GROUND_Y) : buildStarMemory(W, H, GROUND_Y);
          const holder = new Container();
          holder.addChild(m.root);
          pastFrame(holder, W, H);
          holder.alpha = 0;
          holder.visible = false;
          app.stage.addChild(holder);
          memories[kind!] = { ...m, holder };
        }
        app.stage.addChild(fx, flashG, vignette);

        // a soft light behind whoever is speaking
        const glow = new Graphics().ellipse(0, 0, 30, 44).fill(0xffffff);
        glow.filters = [new BlurFilter({ strength: 16 })];
        glow.alpha = 0;
        world.addChildAt(glow, Math.max(0, world.children.length - 1));
        cueRef.current = (id) => built.cue?.(id);

        let time = 0;
        lease!.tick((ticker) => {
          const dt = ticker.deltaMS;
          time += dt;
          const s = stepRef.current;
          built.update?.(time, dt, s);

          const def = s >= 0 ? scene.steps[s] : undefined;
          for (const [kind, m] of Object.entries(memories)) {
            const on = def?.memory === kind;
            // a linear fade that always lands on fully opaque, so the present never shows through
            m!.holder.alpha = on ? Math.min(1, m!.holder.alpha + dt / 600) : Math.max(0, m!.holder.alpha - dt / 600);
            m!.holder.visible = m!.holder.alpha > 0.01;
            if (m!.holder.visible) m!.update(on ? def!.beat ?? '' : '', time, dt);
          }
          const speaker = def?.line ? lineSpeaker(def.line) : null;
          const inMemory = def?.memory ? memories[def.memory] : undefined;
          const actor = speaker ? (inMemory?.actors[speaker] ?? built.actors[speaker]) : undefined;
          if (actor && actor.parent && effectiveAlpha(actor) > 0.3) {
            const b = actor.getBounds();
            glow.position.set(b.x + b.width / 2 - world.x, b.y + b.height / 2 - world.y);
            glow.scale.set(Math.min(1.6, Math.max(0.6, b.width / 50)), Math.min(1.6, Math.max(0.6, b.height / 80)));
            glow.tint = SPEAKER_GLOW[speaker!] ?? 0xffffff;
            glow.alpha = approach(glow.alpha, 0.4, dt, 300);
          } else {
            glow.alpha = approach(glow.alpha, 0, dt, 300);
          }

          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.vy += p.gravity * dt;
            p.g.x += p.vx * dt;
            p.g.y += p.vy * dt;
            p.life -= dt;
            p.g.alpha = Math.max(0, p.life / p.maxLife);
            if (p.life <= 0) {
              p.g.destroy();
              particles.splice(i, 1);
            }
          }
          shakeAmt *= Math.pow(0.88, dt / 16.7);
          world.position.set((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt);
          flashG.alpha *= Math.pow(0.9, dt / 16.7);
        });
      });

    return () => {
      alive = false;
      cueRef.current = null;
      if (lease) releaseApp(lease);
    };
  }, [scene]);

  if (!BUILDERS[scene.id] && !BUILDERS[ALIAS[scene.id] ?? '']) return null;
  return <div className="story-backdrop" ref={host} />;
}

/** Alpha after all parents are applied. */
function effectiveAlpha(c: Container): number {
  let a = 1;
  for (let n: Container | null = c; n; n = n.parent) a *= n.alpha * (n.visible ? 1 : 0);
  return a;
}

function lineSpeaker(id: string): string | null {
  return getLine(id)?.speaker ?? null;
}
