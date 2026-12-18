// Shared building blocks for the PixiJS scenes (combat strip, hub).

import { BlurFilter, Container, Graphics, Sprite, Texture } from 'pixi.js';

export const INK = 0x0a0908;


export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function mixColor(a: number, b: number, t: number): number {
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return (r << 16) | (g << 8) | bl;
}
/** Deterministic random so scenery looks the same every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export interface Tween {
  update: (t: number) => void;
  duration: number;
  elapsed: number;
  done?: () => void;
}

export interface Particle {
  g: Graphics;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
}

export interface HeroPalette {
  body: number;
  cloak: number;
  blade: number;
}

/** Silhouettes stay dark, but each part keeps a hint of its own colour. */
export const HERO_COLORS: HeroPalette = { body: 0x15171c, cloak: 0x3b1519, blade: 0x7d838e };

export function drawHero(colors: HeroPalette = { body: INK, cloak: INK, blade: 0x2a2724 }): {
  root: Container;
  sword: Graphics;
  cloak: Graphics;
} {
  const root = new Container();
  const cloak = new Graphics()
    .poly([-6, -52, 6, -52, 10, -18, -16, -10, -22, -14])
    .fill(colors.cloak);
  const body = new Graphics()
    .rect(-6, -22, 5, 22)
    .fill(colors.body)
    .rect(2, -22, 5, 22)
    .fill(colors.body)
    .poly([-9, -54, 9, -54, 8, -22, -8, -22])
    .fill(colors.body)
    // a belt and a pauldron break up the shape
    .rect(-8, -30, 16, 3)
    .fill(0x2a2420)
    .ellipse(-5, -52, 7, 4)
    .fill(0x23262c)
    .circle(0, -62, 8)
    .fill(colors.body);
  const sword = new Graphics()
    .moveTo(0, 0)
    .lineTo(34, 0)
    .stroke({ width: 3, color: colors.blade, cap: 'round' })
    .moveTo(-2, -5)
    .lineTo(-2, 5)
    .stroke({ width: 3, color: 0x2a2420 });
  sword.position.set(8, -38);
  sword.rotation = -0.5;
  root.addChild(cloak, body, sword);
  return { root, sword, cloak };
}

export type EnemyKind = 'pilgrim' | 'hound' | 'cult' | 'brute' | 'husk' | 'judge';

export function enemyKind(id: string, tags: string[]): EnemyKind {
  if (id.includes('husk') || id.includes('choir')) return 'husk';
  if (id.includes('judge') || id.includes('prophet') || id.includes('warden')) return 'judge';
  if (id.includes('colossus') || id.includes('revenant') || id.includes('mother') || id.includes('sentinel') || id.includes('echo')) return 'brute';
  if (id.includes('hound') || id.includes('stalker')) return 'hound';
  if (tags.includes('cult')) return 'cult';
  return 'pilgrim';
}

/** Body tones per enemy kind, so the Silence, cultists and brutes read differently. */
export const ENEMY_TONE: Record<EnemyKind, number> = {
  pilgrim: 0x1d2229,
  hound: 0x1b1d22,
  cult: 0x241829,
  brute: 0x2b2621,
  husk: 0x262b34,
  judge: 0x162040,
};

export function drawEnemy(kind: EnemyKind, eye: number, tone: number = INK): Container {
  const c = new Container();
  const g = new Graphics();
  const eyes = new Graphics();
  switch (kind) {
    case 'pilgrim':
      g.poly([-10, 0, 10, 0, 8, -34, -4, -46, -14, -30]).fill(tone).circle(-10, -48, 7).fill(tone);
      g.moveTo(-18, 2).lineTo(-22, -58).stroke({ width: 2, color: tone });
      eyes.circle(-13, -49, 1.4).fill({ color: eye, alpha: 0.9 });
      break;
    case 'hound':
      g.ellipse(0, -18, 22, 9).fill(tone).circle(-22, -24, 7).fill(tone);
      g.poly([-28, -22, -36, -18, -28, -16]).fill(tone);
      for (const x of [-14, -6, 8, 16]) g.rect(x, -12, 3, 12).fill(tone);
      g.moveTo(20, -20).lineTo(32, -30).stroke({ width: 2, color: tone });
      eyes.circle(-25, -26, 1.5).fill({ color: eye, alpha: 0.95 });
      break;
    case 'cult':
      g.poly([-13, 0, 13, 0, 7, -44, -7, -44]).fill(tone).poly([-9, -42, 9, -42, 6, -60, 0, -64, -6, -60]).fill(tone);
      g.moveTo(-10, -28).lineTo(-24, -22).stroke({ width: 2, color: 0x2a2724 });
      break;
    case 'brute':
      g.rect(-16, -18, 12, 18).fill(tone).rect(4, -18, 12, 18).fill(tone);
      g.poly([-22, -18, 22, -18, 26, -58, -26, -58]).fill(tone).rect(-10, -74, 20, 16).fill(tone);
      g.rect(-34, -56, 10, 34).fill(tone).rect(24, -56, 10, 34).fill(tone);
      eyes.rect(-6, -69, 3, 2).fill({ color: eye, alpha: 0.9 }).rect(3, -69, 3, 2).fill({ color: eye, alpha: 0.9 });
      break;
    case 'husk':
      g.poly([-20, 0, 20, 0, 14, -60, -14, -60]).fill(tone);
      g.poly([-16, -58, 16, -58, 12, -84, 0, -92, -12, -84]).fill(tone);
      g.moveTo(-14, -50).lineTo(-30, -20).stroke({ width: 4, color: tone });
      g.moveTo(14, -50).lineTo(30, -20).stroke({ width: 4, color: tone });
      eyes.circle(-5, -76, 2).fill({ color: eye, alpha: 0.8 }).circle(5, -76, 2).fill({ color: eye, alpha: 0.8 });
      break;
    case 'judge':
      g.rect(-22, -10, 44, 10).fill(tone);
      g.poly([-18, -10, 18, -10, 14, -62, -14, -62]).fill(tone).circle(0, -72, 10).fill(tone);
      g.poly([-12, -80, -8, -92, -3, -82, 0, -96, 3, -82, 8, -92, 12, -80]).fill(tone);
      g.moveTo(16, -50).lineTo(32, -90).stroke({ width: 3, color: tone });
      eyes.circle(-4, -73, 1.8).fill({ color: eye }).circle(4, -73, 1.8).fill({ color: eye });
      break;
  }
  const glow = new Container();
  glow.addChild(eyes.clone());
  glow.filters = [new BlurFilter({ strength: 4 })];
  c.addChild(g, glow, eyes);
  return c;
}

export function drawNan(): { root: Container; head: Graphics; body: Graphics } {
  const root = new Container();
  // stool
  const stool = new Graphics().rect(-12, -14, 24, 4).fill(INK).rect(-10, -10, 3, 10).fill(INK).rect(7, -10, 3, 10).fill(INK);
  // seated, hunched body wrapped in a shawl, cane leaning forward
  const body = new Graphics()
    .poly([-16, -14, 14, -14, 10, -30, 2, -44, -10, -42, -18, -26])
    .fill(INK)
    .poly([-20, -14, -26, -2, -6, -2, -4, -14])
    .fill(INK)
    .moveTo(-14, -30)
    .lineTo(-30, 0)
    .stroke({ width: 2, color: INK });
  const head = new Graphics()
    .circle(-6, -50, 7)
    .fill(INK)
    .poly([-14, -50, 2, -56, 4, -46, -12, -42])
    .fill(INK);
  root.addChild(stool, body, head);
  return { root, head, body };
}

export function drawVael(cold = false): Container {
  // Vael, the Envoy: a tall figure of light with feathered wings, a halo ring and a
  // spear of light. Cold (after Aren learns the truth), the warmth drains to ice.
  const light = cold ? 0xe6efff : 0xfff3d0;
  const soft = cold ? 0xcfe0ff : 0xffe9b0;
  const deep = cold ? 0x9fb8e8 : 0xe8c870;
  const c = new Container();

  const aura = new Graphics().ellipse(0, -50, 34, 66).fill({ color: soft, alpha: 0.32 });
  aura.filters = [new BlurFilter({ strength: 18 })];

  // wings: a fan of long feathers from each shoulder, primaries longest at the top
  const wings = new Graphics();
  for (const side of [-1, 1]) {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const ang = (cold ? 1.95 : 1.85) - t * (cold ? 1.25 : 1.1); // radians from straight down, sweeping up
      const len = (cold ? 30 : 24) + (1 - Math.abs(t - 0.75)) * (cold ? 26 : 22);
      const w = cold ? 2.2 : 3.4;
      const rx = side * 5;
      const ry = -54;
      const dx = side * Math.sin(ang);
      const dy = -Math.cos(ang);
      const tipX = rx + dx * len;
      const tipY = ry + dy * len;
      // perpendicular for the feather's width
      const px = -dy * w;
      const py = dx * w;
      wings
        .poly([rx + px, ry + py, tipX + px * 0.4, tipY + py * 0.4, tipX + dx * 4, tipY + dy * 4, tipX - px * 0.4, tipY - py * 0.4, rx - px, ry - py])
        .fill({ color: i % 2 ? soft : light, alpha: 0.28 + t * 0.2 });
    }
  }
  wings.filters = [new BlurFilter({ strength: 0.8 })];

  // the robe: an A-line of light with a mantle over the shoulders and a few folds
  const robe = new Graphics()
    .poly([-12, 0, -5, 1, 0, -1, 6, 1, 12, 0, 8, -50, 0, -58, -8, -50])
    .fill({ color: light, alpha: 0.82 })
    .poly([-11, -52, 11, -52, 9, -40, 0, -44, -9, -40])
    .fill({ color: soft, alpha: 0.9 })
    .poly([-9, -48, -15, -22, -11, -20, -6, -38])
    .fill({ color: soft, alpha: 0.75 })
    .poly([9, -48, 15, -22, 11, -20, 6, -38])
    .fill({ color: soft, alpha: 0.75 });
  for (const x of [-5, 0, 5]) robe.moveTo(x * 0.6, -38).lineTo(x * 1.6, -2).stroke({ width: 0.8, color: deep, alpha: 0.35 });

  // the head lost in its own light, and a thin ring behind it
  const halo = new Graphics().ellipse(0, -70, 13, 4).stroke({ width: 1.4, color: light, alpha: 0.85 });
  const head = new Graphics().circle(0, -66, 6.5).fill({ color: 0xffffff, alpha: 0.95 });
  const headGlow = new Graphics().circle(0, -66, 11).fill({ color: light, alpha: 0.6 });
  headGlow.filters = [new BlurFilter({ strength: 5 })];

  // a spear of light held upright at his side
  const spear = new Graphics()
    .moveTo(15, 4)
    .lineTo(17, -92)
    .stroke({ width: 1.4, color: light, alpha: 0.9 })
    .poly([17, -100, 19.5, -92, 17, -86, 14.5, -92])
    .fill({ color: 0xffffff, alpha: 0.95 });
  const spearGlow = spear.clone();
  spearGlow.filters = [new BlurFilter({ strength: 4 })];

  const figure = new Container();
  figure.addChild(wings, robe, spearGlow, spear, headGlow, head, halo);
  figure.filters = [new BlurFilter({ strength: 0.9 })];
  c.addChild(aura, figure);
  return c;
}

/**
 * Hesper, the Evening Star: the opposite of Vael. Not a figure of light but of the
 * night sky itself: a tall, wingless woman of deep indigo with stars inside her robe,
 * a crescent halo, one bright star on her brow, and a hem that trails off like a comet.
 * She hovers; her feet never touch the ground.
 */
export function drawHesper(): Container {
  const c = new Container();
  // a cold violet glow behind her, tall and narrow
  const aura = new Graphics().ellipse(0, -46, 26, 64).fill({ color: 0x8a7ad8, alpha: 0.28 });
  aura.filters = [new BlurFilter({ strength: 20 })];
  // the comet-tail of her robe sweeping back and down
  const tail = new Graphics()
    .poly([-8, -8, 10, -6, 46, 2, 70, 10, 40, 6, 14, 2, -10, 0])
    .fill({ color: 0x2a2458, alpha: 0.55 })
    .poly([0, -4, 30, 4, 58, 12, 26, 6])
    .fill({ color: 0x6a5cc0, alpha: 0.25 });
  tail.filters = [new BlurFilter({ strength: 3 })];
  // the robe and hood: night, not light
  const body = new Graphics()
    // frayed hem, lifted off the ground
    .poly([-14, -4, -9, 0, -4, -5, 1, 0, 6, -5, 11, -1, 15, -6, 8, -58, 0, -66, -8, -58])
    .fill(0x15122c)
    // hood framing the face
    .poly([-9, -60, 0, -80, 9, -60, 6, -56, 0, -70, -6, -56])
    .fill(0x1c1840)
    .circle(0, -64, 5.5)
    .fill(0x0c0a1c)
    // long sleeves held open at her sides
    .poly([-8, -50, -22, -26, -17, -24, -6, -40])
    .fill(0x1c1840)
    .poly([8, -50, 22, -26, 17, -24, 6, -40])
    .fill(0x1c1840);
  // stars inside the robe
  const inner = new Graphics();
  const STARS: [number, number, number][] = [
    [-5, -14, 1], [4, -22, 1.3], [-2, -32, 0.9], [7, -38, 1], [-6, -44, 1.1], [2, -8, 0.8], [-9, -26, 0.8], [10, -12, 0.9],
  ];
  // the stars are joined like a constellation drawn on her
  const lines = new Graphics();
  const LINKS: [number, number][] = [[0, 6], [6, 2], [2, 1], [1, 3], [3, 4], [2, 4], [0, 7], [7, 1], [5, 0]];
  for (const [i, j] of LINKS) lines.moveTo(STARS[i][0], STARS[i][1]).lineTo(STARS[j][0], STARS[j][1]);
  lines.stroke({ width: 0.5, color: 0xaab8ff, alpha: 0.45 });
  inner.addChild(lines);
  for (const [x, y, r] of STARS) inner.circle(x, y, r).fill({ color: 0xe6ecff, alpha: 0.9 });
  // a long veil streaming back from the hood
  const veil = new Graphics()
    .poly([4, -74, 14, -70, 30, -58, 46, -50, 38, -48, 22, -52, 10, -60])
    .fill({ color: 0x2a2458, alpha: 0.6 })
    .poly([6, -72, 20, -64, 34, -54, 24, -56, 12, -62])
    .fill({ color: 0x5a4cb0, alpha: 0.3 });
  veil.filters = [new BlurFilter({ strength: 1.2 })];
  // sparks breaking off the comet hem
  const sparks = new Graphics();
  for (const [x, y, r] of [[52, 8, 0.9], [62, 12, 0.7], [72, 14, 0.6], [44, 4, 1], [80, 17, 0.5], [58, 6, 0.6]] as const) {
    sparks.circle(x, y, r).fill({ color: 0xdfe6ff, alpha: 0.85 });
  }
  // a thin crescent halo behind her head
  const crescent = new Graphics()
    .arc(0, -66, 15, Math.PI * 0.95, Math.PI * 2.25)
    .stroke({ width: 1.6, color: 0xcfd8ff, alpha: 0.8 });
  // the Evening Star on her brow, with a soft four-point glint
  const brow = new Graphics()
    .circle(0, -70, 2.2)
    .fill(0xfff6d8)
    .moveTo(0, -78)
    .lineTo(0, -62)
    .moveTo(-8, -70)
    .lineTo(8, -70)
    .stroke({ width: 0.8, color: 0xfff0c0, alpha: 0.9 });
  const browGlow = new Graphics().circle(0, -70, 7).fill({ color: 0xffe9b0, alpha: 0.7 });
  browGlow.filters = [new BlurFilter({ strength: 6 })];
  c.addChild(aura, veil, tail, sparks, body, inner, crescent, browGlow, brow);
  // hovering
  c.pivot.y = 10;
  return c;
}

/** Generic standing figure. */
export function drawPerson(kind: 'man' | 'woman' | 'child', color = INK): Container {
  const c = new Container();
  const g = new Graphics();
  if (kind === 'child') {
    g.poly([-7, 0, 7, 0, 5, -20, -5, -20]).fill(color).circle(0, -26, 5.5).fill(color);
  } else if (kind === 'woman') {
    g.poly([-11, 0, 11, 0, 6, -40, -6, -40]).fill(color).circle(0, -47, 6.5).fill(color);
  } else {
    g.rect(-6, -22, 5, 22).fill(color).rect(2, -22, 5, 22).fill(color);
    g.poly([-9, -50, 9, -50, 8, -22, -8, -22]).fill(color).circle(0, -58, 7.5).fill(color);
  }
  c.addChild(g);
  return c;
}

/** Nan standing, bent over a cane. Faces left like the seated version. */
export function drawNanStanding(): Container {
  const c = new Container();
  const g = new Graphics()
    .poly([-12, 0, 12, 0, 10, -36, 0, -50, -10, -46, -14, -30])
    .fill(INK)
    .circle(-8, -54, 7)
    .fill(INK)
    .poly([-16, -54, 0, -60, 2, -50, -14, -46])
    .fill(INK)
    .moveTo(-14, -32)
    .lineTo(-22, 0)
    .stroke({ width: 2, color: INK });
  c.addChild(g);
  return c;
}

/** Nan lying in bed (or under rubble). */
export function drawNanLying(): Container {
  const c = new Container();
  const g = new Graphics()
    .ellipse(0, -8, 34, 9)
    .fill(INK)
    .circle(-36, -12, 7)
    .fill(INK)
    .poly([-44, -12, -30, -20, -28, -8])
    .fill(INK);
  c.addChild(g);
  return c;
}

/** Haros hanging in chains, arms spread, head bowed. */
export function drawHarosChained(chainColor = 0x3a2a22): Container {
  const c = new Container();
  const chains = new Graphics();
  for (const [x0, y0, x1, y1] of [
    [-26, -70, -150, -190],
    [26, -70, 150, -190],
    [-6, 0, -40, 40],
    [6, 0, 40, 40],
  ]) {
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      chains.ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 8, 3, 2).stroke({ width: 1.5, color: chainColor });
    }
  }
  const body = new Graphics()
    .poly([-9, 0, 9, 0, 11, -56, -11, -56])
    .fill(INK)
    .poly([-11, -56, -28, -72, -24, -76, -6, -62])
    .fill(INK)
    .poly([11, -56, 28, -72, 24, -76, 6, -62])
    .fill(INK)
    .circle(0, -60, 8)
    .fill(INK)
    .poly([-7, -66, 7, -66, 0, -48])
    .fill(INK);
  c.addChild(chains, body);
  return c;
}

// ---------- application pool ----------
//
// PixiJS breaks other live applications when one is destroyed (shared batcher
// state), so applications are never destroyed: they are parked in a pool and
// reused. This also keeps the number of WebGL contexts small.

import { Application, type Ticker } from 'pixi.js';

export interface Lease {
  app: Application;
  /** Watches whether the canvas is on screen (drawing stops when it is not). */
  seen: IntersectionObserver;
  /** Adds a per-frame callback that is removed automatically on release. */
  tick: (fn: (ticker: Ticker) => void) => void;
  ticks: Array<(ticker: Ticker) => void>;
}

const pool: Application[] = [];

/** A blur computed at half resolution: soft effects look the same and cost a quarter. */
export function softBlur(strength: number, quality?: number): BlurFilter {
  const f = new BlurFilter({ strength, ...(quality ? { quality } : {}) });
  f.resolution = 0.5;
  return f;
}

let glowTexture: Texture | null = null;
/**
 * A soft round glow without any filter: one radial-gradient texture, made once,
 * tinted and stretched. Far cheaper than blurring a shape every frame, and never
 * cut off at the shape's edge. Returned in a container so callers can scale it.
 */
export function softGlow(color: number, rx: number, ry = rx, alpha = 1): Container {
  if (!glowTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    glowTexture = Texture.from(canvas);
  }
  const sprite = new Sprite(glowTexture);
  sprite.anchor.set(0.5);
  sprite.tint = color;
  sprite.width = rx * 2;
  sprite.height = ry * 2;
  const c = new Container();
  c.addChild(sprite);
  c.alpha = alpha;
  return c;
}

/**
 * `fps` caps the frame rate: a 120 Hz screen would otherwise redraw everything 120
 * times a second. Ambient scenes need 30; fights 60.
 */
export async function acquireApp(width: number, height: number, background: number, fps = 60): Promise<Lease> {
  const pooled = pool.pop();
  const app = pooled ?? new Application();
  if (!pooled) {
    await app.init({
      width,
      height,
      background,
      antialias: true,
      // 1.5x is sharp on retina and costs far less to fill than 2x
      resolution: Math.min(1.5, window.devicePixelRatio || 1),
      autoDensity: true,
    });
  } else {
    app.renderer.resize(width, height);
    app.renderer.background.color = background;
    app.ticker.start();
  }
  app.ticker.maxFPS = fps;
  // blurred glows are drawn into a texture once instead of re-blurred every frame (see bakeBlurs)
  let sinceBake = 0;
  app.canvas.style.width = '100%';
  app.canvas.style.height = 'auto';
  // a canvas scrolled out of sight is not drawn at all
  const seen = new IntersectionObserver(([entry]) => {
    if (!pool.includes(app)) entry.isIntersecting ? app.ticker.start() : app.ticker.stop();
  });
  seen.observe(app.canvas);
  const lease: Lease = {
    app,
    seen,
    ticks: [],
    tick: (fn) => {
      lease.ticks.push(fn);
      app.ticker.add(fn);
    },
  };
  // a slow device: after ~3 s well under the frame cap, draw at 1x instead of up to 1.5x (less than half the pixels)
  let slow = 0;
  lease.tick(() => {
    if (sinceBake++ % 30 === 1) bakeBlurs(app.stage);
    if (app.renderer.resolution > 1 && sinceBake > 60) {
      slow = app.ticker.FPS < fps * 0.7 ? slow + 1 : 0;
      if (slow > fps * 3) app.renderer.resize(app.renderer.screen.width, app.renderer.screen.height, 1);
    }
  });
  return lease;
}

/**
 * Bakes every blurred shape under `root` that is a plain drawing (a Graphics with no
 * children): it is drawn, blurred and kept as a texture, so moving, fading or scaling it
 * costs nothing extra. None of the scenes redraws or re-blurs these, so the bake holds;
 * a shape that one day does must not be a childless Graphics with filters, or must
 * call updateCacheTexture().
 */
export function bakeBlurs(root: Container): void {
  for (const child of root.children) {
    if (child.destroyed) continue;
    if (child instanceof Graphics && child.children.length === 0 && child.filters && (child.filters as unknown[]).length && !child.isCachedAsTexture) child.cacheAsTexture(true);
    else if (child.children.length) bakeBlurs(child);
  }
}

export function releaseApp(lease: Lease): void {
  const { app } = lease;
  lease.seen.disconnect();
  for (const fn of lease.ticks) app.ticker.remove(fn);
  lease.ticks.length = 0;
  app.ticker.stop();
  for (const child of app.stage.removeChildren()) child.destroy({ children: true });
  app.canvas.remove();
  pool.push(app);
}

// ---------- companions ----------

export const DOG_TONE = 0x3a3c42;

/** Ash, the grey stray. Two poses: lying by the fire, or standing (alert or trotting). */
export function drawDog(): { root: Container; lying: Container; standing: Container; tails: Graphics[]; head: Graphics } {
  const root = new Container();

  const lying = new Container();
  const lyingTail = new Graphics().moveTo(0, 0).quadraticCurveTo(10, -2, 14, -8).stroke({ width: 3, color: DOG_TONE, cap: 'round' });
  lyingTail.position.set(16, -6);
  lying.addChild(
    lyingTail,
    new Graphics()
      .ellipse(0, -6, 18, 6.5)
      .fill(DOG_TONE)
      .circle(-17, -9, 5.5)
      .fill(DOG_TONE)
      .poly([-21, -9, -29, -6, -21, -5])
      .fill(DOG_TONE)
      .poly([-15, -14, -13, -20, -11, -13])
      .fill(DOG_TONE)
      .rect(-22, -2, 10, 3)
      .fill(DOG_TONE),
  );

  const standing = new Container();
  const standTail = new Graphics().moveTo(0, 0).quadraticCurveTo(8, -6, 12, -16).stroke({ width: 3, color: DOG_TONE, cap: 'round' });
  standTail.position.set(15, -20);
  const head = new Graphics()
    .circle(0, 0, 5.5)
    .fill(DOG_TONE)
    .poly([-4, 0, -13, 3, -4, 4])
    .fill(DOG_TONE)
    .poly([1, -4, 3, -11, 5, -3])
    .fill(DOG_TONE);
  head.position.set(-17, -26);
  standing.addChild(
    standTail,
    new Graphics()
      .ellipse(0, -18, 17, 7)
      .fill(DOG_TONE)
      .poly([-16, -20, -14, -28, -9, -22])
      .fill(DOG_TONE)
      .rect(-13, -14, 3, 14)
      .fill(DOG_TONE)
      .rect(-6, -14, 3, 14)
      .fill(DOG_TONE)
      .rect(6, -14, 3, 14)
      .fill(DOG_TONE)
      .rect(12, -14, 3, 14)
      .fill(DOG_TONE),
    head,
  );
  standing.visible = false;
  root.addChild(lying, standing);
  return { root, lying, standing, tails: [lyingTail, standTail], head };
}

/** Ilias, the temple apprentice, with his broom. */
export function drawIlias(): Container {
  const c = new Container();
  const tone = 0x1c1e24;
  c.addChild(
    new Graphics()
      .moveTo(12, 0)
      .lineTo(16, -52)
      .stroke({ width: 2, color: 0x2a2218 })
      .poly([8, 0, 18, 0, 14, -10])
      .fill(0x3a2e20)
      .rect(-5, -20, 4, 20)
      .fill(tone)
      .rect(1, -20, 4, 20)
      .fill(tone)
      .poly([-8, -46, 8, -46, 9, -18, -9, -18])
      .fill(tone)
      .circle(0, -53, 7)
      .fill(tone),
  );
  return c;
}

/** The smith: broad shoulders, leather apron, a hammer arm that can swing. */
export function drawSmith(): { root: Container; arm: Container } {
  const root = new Container();
  const tone = 0x1a1714;
  root.addChild(
    new Graphics()
      .rect(-8, -24, 7, 24)
      .fill(tone)
      .rect(2, -24, 7, 24)
      .fill(tone)
      .poly([-14, -58, 14, -58, 12, -22, -12, -22])
      .fill(tone)
      .poly([-10, -50, 10, -50, 11, -14, -11, -14])
      .fill(0x3a2618)
      .circle(0, -66, 8.5)
      .fill(tone)
      .poly([-6, -60, 6, -60, 0, -52])
      .fill(0x2a2a2a),
  );
  const arm = new Container();
  arm.addChild(
    new Graphics()
      .rect(0, -3, 22, 6)
      .fill(tone)
      .rect(20, -1, 4, 18)
      .fill(0x2a2420)
      .rect(16, 14, 14, 8)
      .fill(0x3a3a40),
  );
  arm.position.set(10, -52);
  root.addChild(arm);
  return { root, arm };
}

/** An anvil on a stump, with a glowing coal bed beside it. */
export function drawForge(): { root: Container; coals: Graphics; glow: Graphics } {
  const root = new Container();
  const glow = new Graphics().circle(0, 0, 50).fill({ color: 0xff5a20, alpha: 0.45 });
  glow.filters = [new BlurFilter({ strength: 18 })];
  glow.position.set(34, -14);
  const coals = new Graphics().ellipse(34, -8, 16, 6).fill(0xff6a28);
  root.addChild(
    glow,
    new Graphics()
      .rect(-14, -16, 20, 16)
      .fill(0x120f0d)
      .poly([-22, -26, 16, -26, 20, -20, 10, -16, -12, -16, -26, -20])
      .fill(0x24252a)
      .rect(22, -10, 26, 10)
      .fill(0x18120e),
    coals,
  );
  return { root, coals, glow };
}
