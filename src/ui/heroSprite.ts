import { AnimatedSprite, Assets, Rectangle, Texture } from 'pixi.js';
import { INK, drawHero, type HeroPalette } from './pixiKit';

/**
 * Animated silhouettes rendered from Mixamo animations in Blender
 * (art/scripts/render_aren.py for Aren, render_figure.py for everyone else).
 * Each animation is a white sheet the game tints.
 */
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
export type Sheets<N extends string> = Record<N, Sheet>;

const cache = new Map<string, Promise<Sheets<string>>>();

/** Loads a figure's sheets once (sprites/<dir>/<name>.png + .json); later calls share it. */
export function loadSheets<N extends string>(dir: string, names: readonly N[]): Promise<Sheets<N>> {
  const key = `${dir}|${names.join(',')}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        const base = `${import.meta.env.BASE_URL}sprites/${dir}/`;
        const entries = await Promise.all(
          names.map(async (name) => {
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
        return Object.fromEntries(entries) as Sheets<string>;
      })(),
    );
  }
  return cache.get(key)! as Promise<Sheets<N>>;
}

export type AnimName = 'idle' | 'flourish' | 'slash' | 'slash2' | 'block' | 'impact' | 'death' | 'walk' | 'kneel';
const AREN: AnimName[] = ['idle', 'flourish', 'slash', 'slash2', 'block', 'impact', 'death', 'walk', 'kneel'];
export const loadAren = () => loadSheets('aren', AREN);

/** Plays one animation at a time; one-shot animations hand back to a resting one. */
export class FigureAnimator<N extends string> {
  readonly sprite: AnimatedSprite;
  private current: N;

  constructor(
    private sheets: Sheets<N>,
    tint: number,
    /** The looping animation to return to after a one-shot (idle, walk...). */
    private resting: () => N,
    /** On-screen scale; the renders face left, so facing right flips them. */
    scale: number,
    faceRight: boolean,
    /** Animations that stay on their last frame when they end (kneeling). */
    private holds: readonly N[] = [],
  ) {
    const first = resting();
    this.current = first;
    this.sprite = new AnimatedSprite(sheets[first].frames);
    this.sprite.anchor.set(0.5, sheets[first].anchorY);
    this.sprite.scale.set(faceRight ? -scale : scale, scale);
    this.sprite.tint = tint;
    this.rest();
  }

  /**
   * Plays an animation. `ms` squeezes a one-shot into that many milliseconds so
   * it fits the beat of the fight; `hold` keeps the last frame (death).
   */
  play(name: N, opts: { loop?: boolean; ms?: number; hold?: boolean } = {}) {
    const sheet = this.sheets[name];
    if (!sheet) return;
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
    if (this.holds.includes(name)) this.play(name, { hold: true });
    else this.play(name, { loop: true });
  }

  get playing(): N {
    return this.current;
  }
}

/** Aren: the one figure with every animation. */
export class HeroAnimator extends FigureAnimator<AnimName> {
  constructor(sheets: Sheets<AnimName>, tint: number, resting: () => AnimName) {
    super(sheets, tint, resting, 0.64, true, ['kneel']);
  }
}

/** Enemies and companions share a smaller set. */
export type FoeAnim = 'idle' | 'attack' | 'hit' | 'death';
export type CompanionAnim = 'idle' | 'attack' | 'walk';
export const FOE_ANIMS: FoeAnim[] = ['idle', 'attack', 'hit', 'death'];
export const COMPANION_ANIMS: CompanionAnim[] = ['idle', 'attack', 'walk'];

/**
 * Aren for story scenes and the hub: the drawn figure at once (scenes position it
 * and set its pose), swapped for the animated silhouette when the sheets arrive.
 * 'kneel' holds the kneeling pose; anything a scene added to the figure later
 * (the Evening Star in his eyes) is lowered to the rendered head.
 */
export function drawAnimatedHero(pose: 'idle' | 'kneel' = 'idle', colors?: HeroPalette) {
  const hero = drawHero(colors);
  const original = new Set(hero.root.children);
  void loadAren().then((sheets) => {
    if (hero.root.destroyed) return;
    const anim = new HeroAnimator(sheets, colors?.body ?? INK, () => pose);
    for (const c of hero.root.children) {
      if (original.has(c)) c.visible = false;
      else c.y += 8;
    }
    hero.root.addChildAt(anim.sprite, 0);
    // scenes squash the drawn figure to make it kneel; the sprite kneels by itself
    if (pose === 'kneel') hero.root.scale.y = Math.abs(hero.root.scale.x);
  });
  return hero;
}
