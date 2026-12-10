// Hub scene: Myrrhane at night, Nan's house, the fire, the Evening Star.
// Characters react to who is speaking; clicking Nan makes her talk.

import { useEffect, useRef } from 'react';
import { BlurFilter, Container, Graphics, type Application } from 'pixi.js';
import { INK, drawDog, drawForge, drawIlias, drawNan, drawPerson, drawSmith, drawVael, lerp, mixColor, seeded, type Particle } from './pixiKit';
import { COMPANION_ANIMS, FigureAnimator, animateTownsfolk, drawAnimatedHero, loadSheets, type CompanionAnim } from './heroSprite';
import { acquireApp, releaseApp, type Lease } from './pixiKit';

const W = 1100;
const H = 230;
const GROUND_Y = H - 30;
const FIRE_X = W * 0.5;
const NAN_X = FIRE_X + 58;
const AREN_X = FIRE_X - 64;
const VAEL_X = W * 0.18;
const HOUSE_X = W * 0.66;

interface Props {
  starLevel: number;
  /** Speaker key of the line currently playing, if any. */
  speaker: string | null;
  /** Act 2: Nan is ill. */
  frail: boolean;
  /** After the first seal: Myrrhane burns and Nan is gone. */
  ruined?: boolean;
  /** Theia of the Keepers visits the fire. */
  hasTheia?: boolean;
  onNanClick: () => void;
  /** Ash has joined. */
  hasDog?: boolean;
  /** Ilias has been met. */
  hasIlias?: boolean;
  onDogClick?: () => void;
  onIliasClick?: () => void;
  /** Show a speech balloon over Nan / Ilias when they have something new to say. */
  nanHasNews?: boolean;
  iliasHasNews?: boolean;
  /** The smith has been met; his forge glows on the right. */
  hasSmith?: boolean;
  smithHasNews?: boolean;
  onSmithClick?: () => void;
  /** Hired companions at the fire (the one walking with Aren in front). */
  companions?: { id: string; active: boolean }[];
  /** Steps of the Silence (0-5): a grey mist creeps in from the edges. */
  silence?: number;
  /** Theia (after the fire) cleanses the Silence. */
  onTheiaClick?: () => void;
  /** A new companion can be hired: a balloon where they gather. */
  companionNews?: boolean;
  onCompanionClick?: () => void;
}

export function HubScene({
  starLevel,
  speaker,
  frail,
  ruined = false,
  hasTheia = false,
  onNanClick,
  hasDog = false,
  hasIlias = false,
  onDogClick,
  onIliasClick,
  nanHasNews = false,
  iliasHasNews = false,
  hasSmith = false,
  smithHasNews = false,
  onSmithClick,
  companions = [],
  silence = 0,
  onTheiaClick,
  companionNews = false,
  onCompanionClick,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const props = {
    starLevel,
    speaker,
    frail,
    ruined,
    hasTheia,
    onNanClick,
    hasDog,
    hasIlias,
    onDogClick,
    onIliasClick,
    nanHasNews,
    iliasHasNews,
    hasSmith,
    smithHasNews,
    onSmithClick,
    companions,
    silence,
    onTheiaClick,
    companionNews,
    onCompanionClick,
  };
  const live = useRef(props);
  live.current = props;

  useEffect(() => {
    let alive = true;
    let lease: Lease | null = null;
    void acquireApp(W, H, 0x0b0e16).then((l) => {
        if (!alive) {
          releaseApp(l);
          return;
        }
        lease = l;
        const app = l.app;
        host.current?.appendChild(app.canvas);
        build(app);
      });

    function build(app: Application) {
      const rnd = seeded(42);
      const world = new Container();
      app.stage.addChild(world);

      // night sky with a warm glow over the city
      const sky = new Graphics();
      for (let i = 0; i < 48; i++) {
        const t = i / 47;
        sky.rect(0, (GROUND_Y * i) / 48, W, GROUND_Y / 48 + 1).fill(mixColor(0x090c15, 0x3b2a24, t ** 2.2));
      }
      world.addChild(sky);

      const stars: Graphics[] = [];
      for (let i = 0; i < 110; i++) {
        const g = new Graphics().circle(0, 0, rnd() < 0.15 ? 1.2 : 0.7).fill(0xdfe6ff);
        g.position.set(rnd() * W, rnd() * GROUND_Y * 0.6);
        g.alpha = 0.3 + rnd() * 0.5;
        world.addChild(g);
        stars.push(g);
      }

      const evening = new Container();
      const eGlow = new Graphics().circle(0, 0, 14).fill({ color: 0xc8d8ff, alpha: 0.5 });
      eGlow.filters = [new BlurFilter({ strength: 10 })];
      const eCore = new Graphics().circle(0, 0, 2.4).fill(0xffffff);
      evening.addChild(eGlow, eCore);
      evening.position.set(W * 0.82, 30);
      world.addChild(evening);

      // far city: the temple hill and rooftops with lit windows
      const far = new Graphics();
      far.poly([0, GROUND_Y - 20, 60, GROUND_Y - 40, 170, GROUND_Y - 70, 260, GROUND_Y - 62, 330, GROUND_Y - 34, W, GROUND_Y - 30, W, GROUND_Y, 0, GROUND_Y]).fill(0x161722);
      const tx = 150;
      far.rect(tx, GROUND_Y - 112, 86, 7).fill(0x161722).poly([tx - 6, GROUND_Y - 112, tx + 92, GROUND_Y - 112, tx + 43, GROUND_Y - 132]).fill(0x161722);
      for (let i = 0; i < 7; i++) far.rect(tx + 4 + i * 12, GROUND_Y - 105, 5, 40).fill(0x161722);
      for (let x = 300; x < W; x += 34 + rnd() * 26) {
        const h = 26 + rnd() * 34;
        far.rect(x, GROUND_Y - 30 - h, 30, h + 30).fill(0x12131c).poly([x - 3, GROUND_Y - 30 - h, x + 33, GROUND_Y - 30 - h, x + 15, GROUND_Y - 40 - h]).fill(0x12131c);
      }
      world.addChild(far);
      const windows: Graphics[] = [];
      for (let i = 0; i < 14; i++) {
        const w = new Graphics().rect(0, 0, 3, 4).fill(0xffb35c);
        w.position.set(310 + rnd() * (W - 340), GROUND_Y - 40 - rnd() * 40);
        world.addChild(w);
        windows.push(w);
      }

      // Nan's house
      const house = new Graphics()
        .rect(HOUSE_X, GROUND_Y - 78, 150, 78)
        .fill(0x0f0f12)
        .poly([HOUSE_X - 12, GROUND_Y - 78, HOUSE_X + 162, GROUND_Y - 78, HOUSE_X + 120, GROUND_Y - 106, HOUSE_X + 30, GROUND_Y - 106])
        .fill(0x0b0b0e)
        .rect(HOUSE_X + 112, GROUND_Y - 122, 14, 30)
        .fill(0x0b0b0e)
        .rect(HOUSE_X + 20, GROUND_Y - 46, 26, 46)
        .fill(0x050506);
      world.addChild(house);
      const windowGlow = new Graphics().rect(HOUSE_X + 82, GROUND_Y - 58, 30, 24).fill({ color: 0xffa94a, alpha: 0.9 });
      const windowHalo = new Graphics().circle(HOUSE_X + 97, GROUND_Y - 46, 34).fill({ color: 0xff9a3a, alpha: 0.3 });
      windowHalo.filters = [new BlurFilter({ strength: 14 })];
      const mullion = new Graphics().rect(HOUSE_X + 96, GROUND_Y - 58, 2, 24).fill(0x0f0f12).rect(HOUSE_X + 82, GROUND_Y - 47, 30, 2).fill(0x0f0f12);
      world.addChild(windowHalo, windowGlow, mullion);

      // olive tree on the left and a low stone wall
      const near = new Graphics();
      near.moveTo(56, GROUND_Y).lineTo(62, GROUND_Y - 70).stroke({ width: 7, color: INK });
      near.ellipse(60, GROUND_Y - 86, 46, 22).fill(INK).ellipse(86, GROUND_Y - 72, 26, 14).fill(INK).ellipse(30, GROUND_Y - 70, 22, 12).fill(INK);
      near.rect(W * 0.3, GROUND_Y - 10, 70, 10).fill(0x08080a);
      world.addChild(near);

      // ground and the fire's light pool
      world.addChild(new Graphics().rect(0, GROUND_Y, W, H - GROUND_Y).fill(0x070708));
      const pool = new Graphics().ellipse(FIRE_X, GROUND_Y + 4, 120, 16).fill({ color: 0xff8a30, alpha: 0.25 });
      pool.filters = [new BlurFilter({ strength: 12 })];
      world.addChild(pool);

      // characters
      const vael = drawVael();
      vael.position.set(VAEL_X, GROUND_Y);
      vael.alpha = 0;
      world.addChild(vael);

      const aren = drawAnimatedHero();
      aren.sword.rotation = 1.35; // sheathed at home
      aren.sword.position.set(-2, -30);
      aren.root.position.set(AREN_X, GROUND_Y);
      world.addChild(aren.root);

      const nan = drawNan();
      nan.root.position.set(NAN_X, GROUND_Y);
      animateTownsfolk(nan.root, 'nan');
          // warm rim light behind Nan when she speaks
      const nanGlow = new Graphics().ellipse(NAN_X, GROUND_Y - 30, 30, 34).fill({ color: 0xffb060, alpha: 0.45 });
      nanGlow.filters = [new BlurFilter({ strength: 14 })];
      nanGlow.alpha = 0;
      world.addChild(nanGlow, nan.root);
      nan.root.eventMode = 'static';
      nan.root.cursor = 'pointer';
      nan.root.hitArea = { contains: (x: number, y: number) => x > -34 && x < 34 && y > -64 && y < 4 };
      nan.root.on('pointertap', () => live.current.onNanClick());

      // Ash lies between Aren and the fire
      const dog = drawDog();
      dog.root.position.set(FIRE_X - 30, GROUND_Y);
      dog.root.scale.x = -1; // facing the fire
      dog.root.eventMode = 'static';
      dog.root.cursor = 'pointer';
      dog.root.hitArea = { contains: (x: number, y: number) => x > -34 && x < 34 && y > -34 && y < 4 };
      dog.root.on('pointertap', () => {
        wagBoost = 1;
        live.current.onDogClick?.();
      });
      world.addChild(dog.root);
      let wagBoost = 0;

      // Ilias by the olive tree, broom in hand
      const ilias = drawIlias();
      ilias.position.set(W * 0.3, GROUND_Y);
      animateTownsfolk(ilias, 'ilias');
      const iliasGlow = new Graphics().ellipse(W * 0.3, GROUND_Y - 30, 26, 36).fill({ color: 0xc8d4e0, alpha: 0.35 });
      iliasGlow.filters = [new BlurFilter({ strength: 12 })];
      iliasGlow.alpha = 0;
      ilias.eventMode = 'static';
      ilias.cursor = 'pointer';
      ilias.hitArea = { contains: (x: number, y: number) => x > -16 && x < 22 && y > -64 && y < 4 };
      ilias.on('pointertap', () => live.current.onIliasClick?.());
      world.addChild(iliasGlow, ilias);

      // the Silence: grey mist creeping in from both edges
      const mist = new Container();
      for (const side of [0, 1]) {
        const band = new Graphics().rect(0, 0, W * 0.34, H).fill({ color: 0x9a96a8, alpha: 1 });
        band.filters = [new BlurFilter({ strength: 40 })];
        band.x = side ? W * 0.72 : -W * 0.06;
        mist.addChild(band);
      }
      const veil = new Graphics().rect(0, 0, W, H).fill({ color: 0x8a8698, alpha: 1 });
      mist.addChild(veil);
      mist.alpha = 0;

      // the companions Aren has hired gather between Ilias and the fire: the one who
      // walks with him stands at his side, the others a little back
      const crew = new Container();
      const crewGlow = new Graphics().ellipse(0, -30, 70, 44).fill({ color: 0xffd8a0, alpha: 0.25 });
      crewGlow.filters = [new BlurFilter({ strength: 14 })];
      crewGlow.alpha = 0;
      crew.addChild(crewGlow);
      crew.eventMode = 'static';
      crew.cursor = 'pointer';
      crew.hitArea = { contains: (x: number, y: number) => x > -86 && x < 56 && y > -70 && y < 4 };
      crew.on('pointertap', () => live.current.onCompanionClick?.());
      let hoverCrew = false;
      crew.on('pointerover', () => (hoverCrew = true)).on('pointerout', () => (hoverCrew = false));
      crew.position.set(AREN_X - 40, GROUND_Y);
      world.addChild(crew);
      let crewKey = '';
      const crewAnims: FigureAnimator<CompanionAnim>[] = [];
      const buildCrew = (list: { id: string; active: boolean }[]) => {
        for (const c of crew.children.slice(1)) c.destroy({ children: true });
        crewAnims.length = 0;
        // the active one first (front), the rest behind it, further left
        const sorted = [...list].sort((a, b) => Number(b.active) - Number(a.active));
        sorted.forEach((m, i) => {
          const spot = new Container();
          spot.position.set(i === 0 && m.active ? 0 : -28 - i * 22, i === 0 && m.active ? 0 : -2);
          spot.alpha = m.active ? 1 : 0.72;
          crew.addChild(spot);
          void loadSheets(`companions/${m.id}`, COMPANION_ANIMS).then((sheets) => {
            if (!alive || spot.destroyed) return;
            const a = new FigureAnimator<CompanionAnim>(sheets, 0x101016, () => 'idle', m.active ? 0.5 : 0.44, true);
            spot.addChild(a.sprite);
            crewAnims.push(a);
          });
        });
      };
      const crewBalloon = new Container();
      crewBalloon.addChild(
        new Graphics()
          .roundRect(-14, -12, 28, 20, 8)
          .fill({ color: 0xf2e8d4, alpha: 0.95 })
          .poly([-4, 7, 4, 7, -2, 14])
          .fill({ color: 0xf2e8d4, alpha: 0.95 }),
        new Graphics().rect(-1.5, -8, 3, 8).fill(0x3a3026).circle(0, 3, 1.8).fill(0x3a3026),
      );
      crewBalloon.eventMode = 'static';
      crewBalloon.cursor = 'pointer';
      crewBalloon.on('pointertap', () => live.current.onCompanionClick?.());
      crewBalloon.position.set(AREN_X - 52, GROUND_Y - 84);
      world.addChild(crewBalloon);

      // the smith's forge, right of Nan's house
      const FORGE_X = W * 0.9;
      const forge = drawForge();
      forge.root.position.set(FORGE_X, GROUND_Y);
      const smith = drawSmith();
      smith.root.position.set(FORGE_X - 36, GROUND_Y);
      const smithBody = animateTownsfolk(smith.root, 'brennos');
      let lastCycle = 0;
      const smithGlow = new Graphics().ellipse(FORGE_X - 36, GROUND_Y - 34, 30, 40).fill({ color: 0xff8a40, alpha: 0.35 });
      smithGlow.filters = [new BlurFilter({ strength: 12 })];
      smithGlow.alpha = 0;
      const smithArea = new Container();
      smithArea.addChild(forge.root, smithGlow, smith.root);
      smithArea.eventMode = 'static';
      smithArea.cursor = 'pointer';
      smithArea.hitArea = { contains: (x: number, y: number) => x > FORGE_X - 64 && x < FORGE_X + 56 && y > GROUND_Y - 84 && y < GROUND_Y + 4 };
      smithArea.on('pointertap', () => live.current.onSmithClick?.());
      let hoverSmith = false;
      smithArea.on('pointerover', () => (hoverSmith = true)).on('pointerout', () => (hoverSmith = false));
      world.addChild(smithArea);

      // after the first seal: fires in the city, smoke, a fallen temple
      const ruin = new Container();
      const fires: Graphics[] = [];
      for (const fx of [W * 0.2, W * 0.34, W * 0.47, W * 0.58, W * 0.78]) {
        const g = new Graphics().circle(0, 0, 26).fill({ color: 0xff5a1a, alpha: 0.5 });
        g.filters = [new BlurFilter({ strength: 16 })];
        g.position.set(fx, GROUND_Y - 44 - Math.random() * 24);
        ruin.addChild(g);
        fires.push(g);
      }
      // the temple's roof is gone and two columns lie in the grass
      ruin.addChild(
        new Graphics()
          .rect(150 - 10, GROUND_Y - 140, 110, 34)
          .fill(0x0b0e16)
          .poly([150, GROUND_Y - 70, 236, GROUND_Y - 84, 238, GROUND_Y - 78, 152, GROUND_Y - 64])
          .fill(0x161722),
      );
      const theia = drawPerson('woman');
      theia.position.set(NAN_X + 6, GROUND_Y);
      animateTownsfolk(theia, 'theia');
      // Theia keeps the fire after Nan: she cleanses the Silence
      const theiaGlow = new Graphics().ellipse(NAN_X + 6, GROUND_Y - 30, 26, 36).fill({ color: 0xc8d8ff, alpha: 0.35 });
      theiaGlow.filters = [new BlurFilter({ strength: 12 })];
      theiaGlow.alpha = 0;
      theia.eventMode = 'static';
      theia.cursor = 'pointer';
      theia.hitArea = { contains: (x: number, y: number) => x > -18 && x < 18 && y > -64 && y < 4 };
      theia.on('pointertap', () => live.current.onTheiaClick?.());
      let hoverTheia = false;
      theia.on('pointerover', () => (hoverTheia = true)).on('pointerout', () => (hoverTheia = false));
      ruin.addChild(theiaGlow, theia);
      world.addChild(ruin);

      // speech balloons over characters with something new to say
      const balloon = (onTap: () => void) => {
        const b = new Container();
        b.addChild(
          new Graphics()
            .roundRect(-14, -12, 28, 20, 8)
            .fill({ color: 0xf2e8d4, alpha: 0.95 })
            .poly([-4, 7, 4, 7, -2, 14])
            .fill({ color: 0xf2e8d4, alpha: 0.95 }),
          new Graphics().circle(-6, -2, 2).fill(0x3a3026).circle(0, -2, 2).fill(0x3a3026).circle(6, -2, 2).fill(0x3a3026),
        );
        b.eventMode = 'static';
        b.cursor = 'pointer';
        b.on('pointertap', onTap);
        b.visible = false;
        world.addChild(b);
        return b;
      };
      const nanBalloon = balloon(() => live.current.onNanClick());
      nanBalloon.position.set(NAN_X - 6, GROUND_Y - 80);
      const iliasBalloon = balloon(() => live.current.onIliasClick?.());
      const smithBalloon = balloon(() => live.current.onSmithClick?.());
      smithBalloon.position.set(W * 0.9 - 36, GROUND_Y - 96);
      iliasBalloon.position.set(W * 0.3, GROUND_Y - 84);

      // a soft highlight when the pointer is over someone you can talk to
      let hoverNan = false;
      let hoverIlias = false;
      nan.root.on('pointerover', () => (hoverNan = true)).on('pointerout', () => (hoverNan = false));
      ilias.on('pointerover', () => (hoverIlias = true)).on('pointerout', () => (hoverIlias = false));

      // the fire
      const fireGlow = new Graphics().circle(FIRE_X, GROUND_Y - 10, 48).fill({ color: 0xff8a30, alpha: 0.45 });
      fireGlow.filters = [new BlurFilter({ strength: 18 })];
      const logs = new Graphics()
        .moveTo(FIRE_X - 14, GROUND_Y)
        .lineTo(FIRE_X + 14, GROUND_Y - 6)
        .stroke({ width: 4, color: 0x1a120c })
        .moveTo(FIRE_X + 14, GROUND_Y)
        .lineTo(FIRE_X - 14, GROUND_Y - 6)
        .stroke({ width: 4, color: 0x1a120c });
      const flame = new Graphics();
      world.addChild(fireGlow, logs, flame);

      const fx = new Container();
      world.addChild(fx);
      const vignette = new Graphics().rect(-40, -40, W + 80, H + 80).stroke({ width: 110, color: 0x000000, alpha: 0.55 });
      vignette.filters = [new BlurFilter({ strength: 40, quality: 4 })];
      app.stage.addChild(vignette);

      const particles: Particle[] = [];
      const spawn = (x: number, y: number, color: number, vx: number, vy: number, life: number, size: number) => {
        const g = new Graphics().circle(0, 0, size).fill(color);
        g.position.set(x, y);
        fx.addChild(g);
        particles.push({ g, vx, vy, gravity: 0, life, maxLife: life });
      };

      let time = 0;
      let vaelLevel = 0;
      let nanLevel = 0;
      lease!.tick((ticker) => {
        const dt = ticker.deltaMS;
        time += dt;
        const { starLevel, speaker, frail } = live.current;

        // fire
        const f = frail ? 0.75 : 1;
        flame.clear();
        for (let i = 0; i < 3; i++) {
          const h = (16 + Math.sin(time / (70 + i * 23) + i) * 5 + Math.random() * 4) * f;
          const wv = 7 - i * 2;
          flame.poly([FIRE_X - wv, GROUND_Y - 3, FIRE_X + wv, GROUND_Y - 3, FIRE_X + Math.sin(time / 120 + i) * 3, GROUND_Y - 3 - h]).fill(i === 2 ? 0xffe0a0 : i === 1 ? 0xffa040 : 0xe0601c);
        }
        fireGlow.alpha = (0.75 + Math.sin(time / 95) * 0.12 + Math.random() * 0.08) * f;
        pool.alpha = fireGlow.alpha;
        if (Math.random() < 0.12) spawn(FIRE_X + (Math.random() - 0.5) * 10, GROUND_Y - 12, 0xffa040, (Math.random() - 0.5) * 0.02, -0.04 - Math.random() * 0.03, 900, 1);
        // chimney smoke
        if (Math.random() < 0.05) spawn(HOUSE_X + 119, GROUND_Y - 124, 0x2a2a30, -0.006, -0.015, 4000, 5 + Math.random() * 4);
        // window flicker, city lights
        windowGlow.alpha = (frail ? 0.55 : 0.85) + Math.sin(time / 400) * 0.05;
        windowHalo.alpha = windowGlow.alpha * 0.6;
        for (let i = 0; i < windows.length; i++) windows[i].alpha = 0.5 + 0.4 * Math.sin(time / (700 + i * 130) + i);
        for (let i = 0; i < stars.length; i += 3) stars[i].alpha = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(time / (500 + i * 40) + i));

        // Evening Star
        eGlow.scale.set(0.8 + starLevel * 0.35 + Math.sin(time / 900) * 0.08);
        eGlow.alpha = 0.35 + starLevel * 0.15;
        eCore.scale.set(1 + starLevel * 0.25);

        // Aren breathes
        aren.root.y = GROUND_Y - Math.sin(time / 700) * 0.8;
        aren.cloak.skew.x = Math.sin(time / 500) * 0.06;

        // Nan rocks slowly; when ill she coughs now and then
        nanLevel = lerp(nanLevel, speaker === 'NINE' ? 1 : 0, Math.min(1, dt / 200));
        nanGlow.alpha = Math.max(nanLevel, hoverNan ? 0.5 : 0);
        nanBalloon.visible = !live.current.ruined && live.current.nanHasNews && speaker !== 'NINE';
        nanBalloon.y = GROUND_Y - 80 - Math.abs(Math.sin(time / 500)) * 4;
        const rock = Math.sin(time / 1100) * 0.03;
        const cough = frail && time % 7000 < 600 ? Math.sin(time / 40) * 0.05 : 0;
        nan.root.rotation = rock + cough;
        nan.root.y = GROUND_Y + (frail ? 3 : 0);
        nan.head.y = speaker === 'NINE' ? Math.sin(time / 160) * 0.8 : 0;

        // Act 3: the city burns, Nan is gone, Theia sometimes keeps the fire
        const ruinedNow = live.current.ruined;
        ruin.visible = ruinedNow;
        nan.root.visible = !ruinedNow;
        theia.visible = ruinedNow && live.current.hasTheia;
        if (ruinedNow) {
          fires.forEach((f, i) => (f.alpha = 0.6 + Math.sin(time / (110 + i * 17)) * 0.2 + Math.random() * 0.15));
          if (Math.random() < 0.08) spawn(fires[Math.floor(Math.random() * fires.length)].x, GROUND_Y - 60, 0x2a2626, -0.004, -0.012, 5000, 6 + Math.random() * 5);
          windowGlow.alpha = 0.15;
          windowHalo.alpha = 0.05;
        }

        // Ash: lies by the fire and wags; stands and growls when the Envoy is near
        dog.root.visible = live.current.hasDog;
        const alarmed = speaker === 'VAEL';
        dog.lying.visible = !alarmed;
        dog.standing.visible = alarmed;
        wagBoost = Math.max(0, wagBoost - dt / 1500);
        const wag = Math.sin(time / (alarmed ? 400 : 140 - wagBoost * 60)) * (alarmed ? 0.05 : 0.25 + wagBoost * 0.3);
        dog.tails.forEach((t) => (t.rotation = wag));
        dog.standing.x = alarmed ? Math.sin(time / 30) * 0.6 : 0;
        dog.head.y = -26 + (alarmed ? 3 : 0);
        dog.lying.y = Math.sin(time / 900) * 0.4;

        theiaGlow.alpha = lerp(theiaGlow.alpha, speaker === 'THEIA' ? 1 : hoverTheia ? 0.6 : 0, Math.min(1, dt / 200));

        // the mist thickens with each step of the Silence, and breathes
        const step = live.current.silence ?? 0;
        if (!mist.parent) world.addChild(mist);
        const target = step ? 0.06 + 0.07 * step : 0;
        mist.alpha = lerp(mist.alpha, target + (step ? 0.03 * Math.sin(time / 1800) : 0), Math.min(1, dt / 600));
        veil.alpha = step >= 5 ? 0.18 : step * 0.025;
        aren.root.alpha = step >= 5 ? 0.6 : 1;

        // the companions: rebuilt when who is hired (or who walks with Aren) changes
        const key = (live.current.companions ?? []).map((m) => `${m.id}${m.active ? '*' : ''}`).join(',');
        if (key !== crewKey) {
          crewKey = key;
          buildCrew(live.current.companions ?? []);
        }
        crewGlow.alpha = lerp(crewGlow.alpha, hoverCrew && crewKey ? 1 : 0, Math.min(1, dt / 200));
        crewBalloon.visible = !!live.current.companionNews;
        crewBalloon.y = GROUND_Y - 84 - Math.abs(Math.sin(time / 450 + 2)) * 4;

        // Ilias, lit when he speaks
        ilias.visible = live.current.hasIlias;
        iliasGlow.visible = live.current.hasIlias;
        iliasGlow.alpha = lerp(iliasGlow.alpha, speaker === 'ILIAS' ? 1 : hoverIlias ? 0.6 : 0, Math.min(1, dt / 200));
        iliasBalloon.visible = live.current.hasIlias && live.current.iliasHasNews && speaker !== 'ILIAS';
        iliasBalloon.y = GROUND_Y - 84 - Math.abs(Math.sin(time / 500 + 1)) * 4;
        ilias.y = GROUND_Y - Math.sin(time / 800) * 0.6;

        // the smith hammers; every blow throws a few sparks
        smithArea.visible = live.current.hasSmith;
        if (live.current.hasSmith) {
          const cycle = (time % 1400) / 1400;
          // the animated Brennos swings so the hammer lands as the sparks fly
          if (smithBody.anim && lastCycle < 0.25 && cycle >= 0.25) smithBody.anim.play('hammer', { ms: 1300 });
          lastCycle = cycle;
          smith.arm.rotation = cycle < 0.7 ? -1.1 * (cycle / 0.7) : -1.1 + 1.1 * ((cycle - 0.7) / 0.3);
          if (cycle > 0.97 && Math.random() < 0.5) {
            for (let k = 0; k < 4; k++) spawn(W * 0.9 - 14, GROUND_Y - 26, 0xffb050, (Math.random() - 0.3) * 0.06, -0.03 - Math.random() * 0.04, 500, 1);
          }
          forge.glow.alpha = 0.7 + Math.sin(time / 120) * 0.15 + Math.random() * 0.1;
          smithGlow.alpha = lerp(smithGlow.alpha, speaker === 'SMITH' ? 1 : hoverSmith ? 0.6 : 0, Math.min(1, dt / 200));
        }
        smithBalloon.visible = live.current.hasSmith && live.current.smithHasNews && speaker !== 'SMITH';
        smithBalloon.y = GROUND_Y - 96 - Math.abs(Math.sin(time / 500 + 2)) * 4;

        // Vael appears as light while he speaks
        vaelLevel = lerp(vaelLevel, speaker === 'VAEL' ? 1 : 0, Math.min(1, dt / 500));
        vael.alpha = vaelLevel;
        vael.y = GROUND_Y - 6 - Math.sin(time / 800) * 3;

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.g.x += p.vx * dt;
          p.g.y += p.vy * dt;
          p.life -= dt;
          p.g.alpha = Math.max(0, p.life / p.maxLife) * 0.8;
          if (p.life <= 0) {
            p.g.destroy();
            particles.splice(i, 1);
          }
        }
      });
    }

    return () => {
      alive = false;
      if (lease) releaseApp(lease);
    };
  }, []);

  return <div className="combat-stage hub-scene" ref={host} />;
}
