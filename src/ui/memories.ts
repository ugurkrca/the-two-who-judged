// Flashbacks drawn over a story scene: "What the Well Remembers" (the brothers'
// reign, Hesper, the word, the chains) and "What the Star Remembers" (the child
// she left, and the line she watched over). Same visual language as the cold
// open: dusk skies, figures of light, gold.
import { BlurFilter, Container, Graphics } from 'pixi.js';
import { INK, drawEnemy, drawHarosChained, drawNan, drawPerson, drawVael, mixColor, seeded } from './pixiKit';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const approach = (v: number, target: number, dt: number, ms: number) => lerp(v, target, Math.min(1, dt / ms));

export interface Memory {
  root: Container;
  /** Speakers inside the memory, for the backdrop's speaker light. */
  actors: Record<string, Container>;
  /** Called every frame while the memory is up; `beat` is the current moment. */
  update: (beat: string, time: number, dt: number) => void;
}

function sky(c: Container, W: number, H: number, top: number, bottom: number) {
  const g = new Graphics();
  for (let i = 0; i < 40; i++) g.rect(0, Math.floor((H * i) / 40), W, Math.ceil(H / 40)).fill(mixColor(top, bottom, (i / 39) ** 1.3));
  c.addChild(g);
  return g;
}

function stars(c: Container, W: number, H: number, n: number, seed: number) {
  const rnd = seeded(seed);
  const g = new Graphics();
  for (let i = 0; i < n; i++) g.circle(rnd() * W, rnd() * H * 0.6, 0.6 + rnd()).fill({ color: 0xffffff, alpha: 0.3 + rnd() * 0.5 });
  c.addChild(g);
  return g;
}

/** A sepia-gold wash and soft edges, so the memory reads as the past. */
function pastFrame(c: Container, W: number, H: number) {
  const wash = new Graphics().rect(0, 0, W, H).fill({ color: 0xd8a860, alpha: 0.08 });
  const edge = new Graphics().rect(-40, -40, W + 80, H + 80).stroke({ width: 120, color: 0x1a1008, alpha: 0.75 });
  edge.filters = [new BlurFilter({ strength: 40, quality: 4 })];
  c.addChild(wash, edge);
}

/** Crossfades a set of named pictures. */
function pictures(root: Container, names: string[]) {
  const map: Record<string, Container> = {};
  for (const n of names) {
    const p = new Container();
    p.alpha = 0;
    p.visible = false;
    map[n] = p;
    root.addChild(p);
  }
  const show = (name: string, dt: number) => {
    for (const [n, p] of Object.entries(map)) {
      p.alpha = approach(p.alpha, n === name ? 1 : 0, dt, 600);
      if (n !== name && p.alpha < 0.02) p.alpha = 0;
      p.visible = p.alpha > 0;
    }
  };
  return { map, show };
}

function kneeling(color = INK, s = 1) {
  const k = drawPerson('man', color);
  k.scale.set(s, s * 0.6);
  return k;
}

/** A small warm light: the child. */
function childLight() {
  const c = new Container();
  const glow = new Graphics().circle(0, 0, 9).fill({ color: 0xffe0a0, alpha: 0.7 });
  glow.filters = [new BlurFilter({ strength: 5 })];
  c.addChild(glow, new Graphics().circle(0, 0, 2.6).fill(0xfff6e0));
  return c;
}

export function buildWellMemory(W: number, H: number, GROUND: number): Memory {
  const root = new Container();
  const { map, show } = pictures(root, ['court', 'cell', 'word', 'keepers', 'chains']);

  // the court of light: old Ur-Sakkar, a throne on the ziggurat, the city kneeling
  const court = map.court;
  sky(court, W, H, 0x24203a, 0xd89a50);
  const night = new Graphics().rect(0, 0, W, H).fill(0x0a0c24);
  night.alpha = 0;
  for (let i = 0; i < 5; i++) {
    court.addChild(new Graphics().rect(W * 0.3 + i * 22, GROUND - 26 - i * 18, W * 0.4 - i * 44, 20).fill(mixColor(0x3a2818, 0x5a3a20, i / 4)));
  }
  const throne = new Graphics().ellipse(W * 0.5, GROUND - 120, 60, 26).fill({ color: 0xffe8b0, alpha: 0.35 });
  throne.filters = [new BlurFilter({ strength: 14 })];
  court.addChild(throne);
  const vael = drawVael();
  vael.scale.set(0.8);
  vael.position.set(W * 0.45, GROUND - 106);
  const haros = drawVael();
  haros.scale.set(-0.8, 0.8);
  haros.position.set(W * 0.55, GROUND - 106);
  haros.tint = 0xffd2b4;
  court.addChild(vael, haros);
  court.addChild(new Graphics().rect(0, GROUND, W, H - GROUND).fill(0x1a120a));
  const crowd = new Container();
  const rnd = seeded(7);
  for (let i = 0; i < 18; i++) {
    const x = W * 0.06 + i * (W * 0.88) / 17 + (rnd() - 0.5) * 8;
    if (Math.abs(x - W * 0.5) < 26) continue;
    const k = kneeling(0x120c08, 0.75 + rnd() * 0.15);
    k.position.set(x, GROUND + 4 + rnd() * 6);
    crowd.addChild(k);
  }
  court.addChild(crowd);
  // the forbidden fire in men's hands, gold raining toward the throne
  const fires = new Graphics();
  for (let i = 0; i < 7; i++) fires.circle(W * 0.1 + i * W * 0.13, GROUND - 22, 3).fill({ color: 0xff7030, alpha: 0.9 });
  fires.filters = [new BlurFilter({ strength: 2 })];
  const gold: Graphics[] = [];
  for (let i = 0; i < 24; i++) {
    const g = new Graphics().circle(0, 0, 1.6).fill(0xffd860);
    g.position.set(W * 0.2 + rnd() * W * 0.6, GROUND - rnd() * 80);
    gold.push(g);
    court.addChild(g);
  }
  court.addChild(fires);
  // the woman who would not kneel
  const woman = drawPerson('woman', 0x0c0a08);
  woman.position.set(W * 0.5, GROUND + 2);
  woman.scale.set(1.05);
  court.addChild(woman, night);

  // the cell: bars, the woman, a judge's light at the door; later, a child
  const cell = map.cell;
  cell.addChild(new Graphics().rect(0, 0, W, H).fill(0x0c0a0c));
  const brick = new Graphics();
  for (let y = 0; y < H; y += 14) for (let x = (y / 14) % 2 ? -20 : 0; x < W; x += 40) brick.rect(x + 1, y + 1, 38, 12).fill(mixColor(0x121014, 0x1a161a, rnd()));
  cell.addChild(brick);
  const moon = new Graphics().rect(W * 0.46, 40, 50, 36).fill({ color: 0x8aa0d8, alpha: 0.5 });
  for (let i = 0; i < 4; i++) moon.rect(W * 0.46 + 6 + i * 12, 40, 3, 36).fill(0x0c0a0c);
  cell.addChild(moon, new Graphics().rect(0, GROUND, W, H - GROUND).fill(0x080608));
  const shaft = new Graphics().poly([W * 0.46, 76, W * 0.46 + 50, 76, W * 0.58, GROUND, W * 0.38, GROUND]).fill({ color: 0x8aa0d8, alpha: 0.12 });
  shaft.filters = [new BlurFilter({ strength: 8 })];
  cell.addChild(shaft);
  const seated = drawPerson('woman', 0x0a0808);
  seated.scale.set(1, 0.7);
  seated.position.set(W * 0.5, GROUND);
  const bars = new Graphics();
  for (let i = 0; i < 6; i++) bars.rect(W * 0.66 + i * 10, GROUND - 90, 3, 90).fill(0x2a2420);
  const visitor = drawVael();
  visitor.tint = 0xffd2b4;
  visitor.alpha = 0.75;
  visitor.scale.set(-0.75, 0.75);
  visitor.position.set(W * 0.74, GROUND);
  const baby = childLight();
  baby.position.set(W * 0.5 + 2, GROUND - 24);
  baby.alpha = 0;
  cell.addChild(seated, baby, visitor, bars);

  // the word: she rises in a column of light; the child stays in his arms; the gods answer
  const word = map.word;
  sky(word, W, H, 0x0a0c24, 0x3a2a4a);
  stars(word, W, H, 70, 31);
  word.addChild(new Graphics().rect(0, GROUND, W, H - GROUND).fill(0x0a0808));
  const column = new Graphics().rect(W * 0.5 - 22, 0, 44, GROUND).fill({ color: 0xfff0d0, alpha: 0.5 });
  column.filters = [new BlurFilter({ strength: 14 })];
  const rising = drawPerson('woman', 0xfff4e0);
  rising.position.set(W * 0.5, GROUND);
  const holder = drawVael();
  holder.tint = 0xffd2b4;
  holder.scale.set(0.8);
  holder.position.set(W * 0.38, GROUND);
  const held = childLight();
  held.position.set(W * 0.38 + 6, GROUND - 40);
  const angry = drawVael(true);
  angry.scale.set(-0.8, 0.8);
  angry.position.set(W * 0.7, GROUND);
  const gods = new Container();
  const godCore = new Graphics().circle(W * 0.5, -40, 140).fill({ color: 0xfff6e0, alpha: 0.95 });
  godCore.filters = [new BlurFilter({ strength: 50, quality: 4 })];
  const rays = new Graphics();
  for (let i = 0; i < 9; i++) {
    const a = -0.9 + (i / 8) * 1.8;
    rays.poly([W * 0.5 - 6, -20, W * 0.5 + 6, -20, W * 0.5 + Math.sin(a) * 420 + 30, H, W * 0.5 + Math.sin(a) * 420 - 30, H]).fill({ color: 0xfff0c8, alpha: 0.12 });
  }
  rays.filters = [new BlurFilter({ strength: 10 })];
  gods.addChild(rays, godCore);
  gods.alpha = 0;
  word.addChild(column, rising, holder, held, angry, gods);

  // the Keepers: hooded figures around the child
  const keepers = map.keepers;
  sky(keepers, W, H, 0x08080e, 0x1c1420);
  keepers.addChild(new Graphics().rect(0, GROUND, W, H - GROUND).fill(0x060506));
  const giver = drawVael();
  giver.tint = 0xffd2b4;
  giver.alpha = 0.7;
  giver.scale.set(0.8);
  giver.position.set(W * 0.4, GROUND);
  const given = childLight();
  given.position.set(W * 0.47, GROUND - 38);
  keepers.addChild(giver, given);
  for (const [x, flip] of [[0.54, false], [0.6, false], [0.66, false], [0.72, false]] as const) {
    const h = drawEnemy('cult', 0x000000);
    h.position.set(W * x, GROUND);
    if (!flip) h.scale.x = 1;
    keepers.addChild(h);
  }

  // the Well: both chained, the door closing above
  const chains = map.chains;
  chains.addChild(new Graphics().rect(0, 0, W, H).fill(0x060608));
  const opening = new Graphics().ellipse(W * 0.5, 30, 70, 18).fill({ color: 0xfff0c8, alpha: 0.7 });
  opening.filters = [new BlurFilter({ strength: 8 })];
  chains.addChild(opening);
  const left = drawHarosChained(0x4a3e34);
  left.position.set(W * 0.36, GROUND - 30);
  left.tint = 0xe8e0d0;
  const right = drawHarosChained(0x4a3e34);
  right.position.set(W * 0.64, GROUND - 30);
  right.tint = 0xffd2b4;
  chains.addChild(left, right);

  const picture: Record<string, string> = {
    throne: 'court', teach: 'court', drink: 'court', woman: 'court',
    cell: 'cell', child: 'cell', word: 'word', rise: 'word', keepers: 'keepers', chains: 'chains',
  };
  let riseY = 0;
  return {
    root,
    actors: { YOUNG_VAEL: vael, YOUNG_HAROS: haros, GODS: gods },
    update(beat, time, dt) {
      show(picture[beat] ?? 'court', dt);
      // the court
      const teaching = beat === 'teach';
      fires.alpha = approach(fires.alpha, teaching ? 1 : 0, dt, 400);
      for (const g of gold) {
        g.visible = teaching;
        if (teaching) {
          g.y -= dt * 0.03;
          g.x += (W * 0.5 - g.x) * 0.002 * dt * 0.06;
          if (g.y < GROUND - 130) g.y = GROUND - 4;
        }
      }
      night.alpha = approach(night.alpha, beat === 'drink' ? 0.55 : 0, dt, 600);
      haros.alpha = approach(haros.alpha, beat === 'drink' ? 0.55 : 1, dt, 600);
      woman.visible = beat === 'woman';
      throne.alpha = 0.8 + Math.sin(time / 700) * 0.2;
      // the cell
      baby.alpha = approach(baby.alpha, beat === 'child' ? 1 : 0, dt, 900);
      visitor.alpha = 0.6 + Math.sin(time / 900) * 0.15;
      // the word
      const risen = beat === 'rise';
      riseY = risen ? riseY + dt * 0.05 : 0;
      rising.y = GROUND - Math.min(riseY, GROUND + 60);
      rising.alpha = risen ? Math.max(0, 1 - riseY / (GROUND + 40)) : 1;
      column.alpha = 0.7 + Math.sin(time / 300) * 0.3;
      held.alpha = 0.7 + Math.sin(time / 500) * 0.3;
      gods.alpha = approach(gods.alpha, risen ? 1 : 0, dt, 1500);
      angry.alpha = approach(angry.alpha, risen ? 0.4 : 1, dt, 800);
      // the Well
      opening.scale.x = approach(opening.scale.x, beat === 'chains' ? 0.02 : 1, dt, 3500);
    },
  };
}

export function buildStarMemory(W: number, H: number, GROUND: number): Memory {
  const root = new Container();
  const { map, show } = pictures(root, ['rise', 'left', 'watch', 'fire']);
  const rnd = seeded(41);

  const night = (c: Container) => {
    sky(c, W, H, 0x05060f, 0x1c1830);
    stars(c, W, H, 90, 53);
    c.addChild(new Graphics().rect(0, GROUND, W, H - GROUND).fill(0x05040a));
  };
  const theStar = (c: Container, x: number, y: number) => {
    const glow = new Graphics().circle(x, y, 16).fill({ color: 0xffe9b0, alpha: 0.7 });
    glow.filters = [new BlurFilter({ strength: 10 })];
    const core = new Graphics().circle(x, y, 3.2).fill(0xfff6d8);
    c.addChild(glow, core);
    return glow;
  };

  // she rises, holding the child
  const rise = map.rise;
  night(rise);
  const column = new Graphics().rect(W * 0.5 - 20, 0, 40, GROUND).fill({ color: 0xfff0d0, alpha: 0.45 });
  column.filters = [new BlurFilter({ strength: 14 })];
  const her = drawPerson('woman', 0xfff4e0);
  her.position.set(W * 0.5, GROUND - 20);
  const inArms = childLight();
  inArms.position.set(W * 0.5 + 4, GROUND - 46);
  rise.addChild(column, her, inArms);

  // the child left on the ground; she is a star now
  const left = map.left;
  night(left);
  theStar(left, W * 0.5, 50);
  const alone = childLight();
  alone.position.set(W * 0.5, GROUND - 6);
  left.addChild(alone);

  // a thousand years: generations walk beneath her light
  const watch = map.watch;
  night(watch);
  const starGlow = theStar(watch, W * 0.5, 44);
  const gens: Container[] = [];
  for (let i = 0; i < 9; i++) {
    const kind = (['man', 'woman', 'man', 'woman', 'child'] as const)[i % 5];
    const p = drawPerson(kind, 0x0e0c14);
    p.position.set(W * 0.08 + i * (W * 0.84) / 8, GROUND);
    p.scale.set(0.8 + rnd() * 0.2);
    p.alpha = 0;
    gens.push(p);
    watch.addChild(p);
  }
  const beam = new Graphics();
  watch.addChild(beam);

  // an old woman by the fire, a boy asleep
  const fire = map.fire;
  night(fire);
  theStar(fire, W * 0.62, 46);
  const nan = drawNan();
  nan.root.position.set(W * 0.56, GROUND);
  const boy = drawPerson('child', 0x0e0c14);
  boy.rotation = -1.4;
  boy.position.set(W * 0.42, GROUND - 2);
  const flame = new Graphics().poly([-6, 0, 6, 0, 0, -16]).fill(0xffa040);
  flame.position.set(W * 0.49, GROUND);
  const fireGlow = new Graphics().circle(W * 0.49, GROUND - 8, 40).fill({ color: 0xff9040, alpha: 0.35 });
  fireGlow.filters = [new BlurFilter({ strength: 16 })];
  fire.addChild(fireGlow, nan.root, boy, flame);

  const picture: Record<string, string> = { 'star-rise': 'rise', 'star-left': 'left', 'star-watch': 'watch', 'star-fire': 'fire' };
  let watchT = 0;
  return {
    root,
    actors: {},
    update(beat, time, dt) {
      show(picture[beat] ?? 'rise', dt);
      her.y = beat === 'star-rise' ? approach(her.y, GROUND - 90, dt, 6000) : GROUND - 20;
      inArms.y = her.y - 26;
      column.alpha = 0.7 + Math.sin(time / 300) * 0.3;
      alone.alpha = 0.6 + Math.sin(time / 600) * 0.3;
      // generations appear one by one, each touched by her light in turn
      watchT = beat === 'star-watch' ? watchT + dt : 0;
      const shown = Math.min(gens.length, Math.floor(watchT / 550));
      beam.clear();
      gens.forEach((g, i) => {
        g.alpha = approach(g.alpha, i < shown ? 1 : 0, dt, 400);
        if (i === shown - 1) beam.moveTo(W * 0.5, 44).lineTo(g.x, g.y - 30).stroke({ width: 1.2, color: 0xffe9b0, alpha: 0.5 });
      });
      starGlow.alpha = 0.6 + Math.sin(time / 700) * 0.2;
      flame.scale.y = 0.85 + Math.random() * 0.3;
      fireGlow.alpha = 0.3 + Math.random() * 0.1;
    },
  };
}

export { pastFrame };
