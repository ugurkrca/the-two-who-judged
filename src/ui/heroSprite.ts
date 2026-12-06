import { AnimatedSprite, Assets, Rectangle, Texture } from 'pixi.js';

/**
 * Aren's animated silhouette, rendered from Mixamo animations in Blender
 * (art/scripts/render_aren.py). Each animation is a white sheet the game tints.
 */
export type AnimName = 'idle' | 'flourish' | 'slash' | 'slash2' | 'block' | 'impact' | 'death' | 'walk' | 'kneel';
const NAMES: AnimName[] = ['idle', 'flourish', 'slash', 'slash2', 'block', 'impact', 'death', 'walk', 'kneel'];

interface SheetMeta {
  frames: number;
  cols: number;
  w: number;
  h: number;
  anchorY: number;
  fps: number;
}
export interface Sheet {
  frames: Texture[];
  fps: number;
  anchorY: number;
}

let loading: Promise<Record<AnimName, Sheet>> | null = null;

/** Loads every sheet once; later calls share the same promise. */
export function loadAren(): Promise<Record<AnimName, Sheet>> {
  loading ??= (async () => {
    const base = `${import.meta.env.BASE_URL}sprites/aren/`;
    const entries = await Promise.all(
      NAMES.map(async (name) => {
        const [meta, tex] = await Promise.all([
          fetch(`${base}${name}.json`).then((r) => r.json() as Promise<SheetMeta>),
          Assets.load<Texture>(`${base}${name}.png`),
        ]);
        const frames = Array.from(
          { length: meta.frames },
          (_, i) =>
            new Texture({
              source: tex.source,
              frame: new Rectangle((i % meta.cols) * meta.w, Math.floor(i / meta.cols) * meta.h, meta.w, meta.h),
            }),
        );
        return [name, { frames, fps: meta.fps, anchorY: meta.anchorY }] as const;
      }),
    );
    return Object.fromEntries(entries) as Record<AnimName, Sheet>;
  })();
  return loading;
}

/** Height of the figure on screen, roughly matching the drawn characters. */
const SCALE = 0.64;

/** Plays one animation at a time; one-shot animations hand back to a resting one. */
export class HeroAnimator {
  readonly sprite: AnimatedSprite;
  private current: AnimName = 'idle';

  constructor(
    private sheets: Record<AnimName, Sheet>,
    tint: number,
    /** The looping animation to return to after a one-shot (idle, walk...). */
    private resting: () => AnimName,
  ) {
    this.sprite = new AnimatedSprite(sheets.idle.frames);
    this.sprite.anchor.set(0.5, sheets.idle.anchorY);
    // the renders face left; Aren faces the enemies on the right
    this.sprite.scale.set(-SCALE, SCALE);
    this.sprite.tint = tint;
    this.play('idle');
  }

  /**
   * Plays an animation. `ms` squeezes a one-shot into that many milliseconds so
   * it fits the beat of the fight; `hold` keeps the last frame (death, kneeling).
   */
  play(name: AnimName, opts: { loop?: boolean; ms?: number; hold?: boolean } = {}) {
    const sheet = this.sheets[name];
    const loop = opts.loop ?? false;
    this.current = name;
    this.sprite.textures = sheet.frames;
    this.sprite.anchor.set(0.5, sheet.anchorY);
    this.sprite.loop = loop;
    // AnimatedSprite counts frames per 60 Hz tick
    const fps = opts.ms ? (sheet.frames.length * 1000) / opts.ms : sheet.fps;
    this.sprite.animationSpeed = fps / 60;
    this.sprite.onComplete = loop || opts.hold ? undefined : () => this.rest();
    this.sprite.gotoAndPlay(0);
  }

  /** Back to the looping animation for the current situation. */
  rest() {
    const name = this.resting();
    if (name === 'kneel') this.play('kneel', { hold: true });
    else this.play(name, { loop: true });
  }

  get playing(): AnimName {
    return this.current;
  }
}
