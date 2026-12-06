// Audio layer for the prototype.
// - One-shot effects: sfx(id)
// - Looping ambience in two slots ('base' and 'overlay') via Web Audio.
//   Loops are trimmed of encoder silence and each pass overlaps the previous
//   one with an equal-power crossfade, so the seam is not audible.
// Browsers block audio until the first user gesture; everything resumes then.

const ROOT = `${import.meta.env.BASE_URL}audio/`;
/** 'hit-crit' -> sfx folder; 'music/town' or 'vo/a1.gift.01' -> that folder. */
const url = (id: string) => `${ROOT}${id.includes('/') ? id : `sfx/${id}`}.mp3`;
const MUTE_KEY = 'the-two-who-judged:muted';
const SILENCE_THRESHOLD = 0.002;
const MAX_CROSSFADE_S = 3;
const SLOT_FADE_S = 1.5;

let muted = readMuted();
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let loopBus: GainNode | null = null;

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function audio(): { ctx: AudioContext; out: GainNode } {
  if (!ctx || !out || !loopBus) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 1;
    out.connect(ctx.destination);
    loopBus = ctx.createGain();
    loopBus.connect(out);
  }
  return { ctx, out: loopBus };
}

/** Lowers music and ambience while someone speaks. */
function duck(on: boolean): void {
  if (!ctx || !loopBus) return;
  loopBus.gain.setTargetAtTime(on ? 0.45 : 1, ctx.currentTime, 0.25);
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Ignore.
  }
  if (out && ctx) out.gain.setTargetAtTime(value ? 0 : 1, ctx.currentTime, 0.1);
  if (value) cancelPending();
}

const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
const playing = new Set<HTMLAudioElement>();

/** Runs fn after delayMs unless cancelPending() is called first. */
export function later(fn: () => void, delayMs: number): void {
  const t = setTimeout(() => {
    pendingTimers.delete(t);
    fn();
  }, delayMs);
  pendingTimers.add(t);
}

function playElement(id: string, volume: number): HTMLAudioElement {
  const a = new Audio(url(id));
  a.volume = volume;
  playing.add(a);
  a.onended = () => playing.delete(a);
  void a.play().catch(() => playing.delete(a));
  return a;
}

export function sfx(id: string, volume = 0.7, delayMs = 0): void {
  if (muted) return;
  if (delayMs <= 0) playElement(id, volume);
  else later(() => !muted && playElement(id, volume), delayMs);
}

/** Cancels every scheduled sound and stops one-shots and speech that are still playing. */
export function cancelPending(): void {
  for (const t of pendingTimers) clearTimeout(t);
  pendingTimers.clear();
  for (const a of playing) fadeAndStop(a);
  playing.clear();
  stopVoice();
}

// ---------- speech ----------

let currentVoice: HTMLAudioElement | null = null;
let voiceDone: (() => void) | null = null;
const idleWaiters: Array<() => void> = [];

function notifyIdle(): void {
  while (idleWaiters.length) idleWaiters.shift()!();
}

export function isSpeaking(): boolean {
  return currentVoice !== null;
}

/** Resolves as soon as nobody is speaking. */
export function whenVoiceIdle(): Promise<void> {
  return currentVoice ? new Promise((r) => idleWaiters.push(r)) : Promise.resolve();
}

/** Fades an element out quickly instead of cutting it off. */
function fadeAndStop(a: HTMLAudioElement, ms = 250): void {
  const steps = 10;
  const dec = a.volume / steps;
  let n = 0;
  const id = setInterval(() => {
    a.volume = Math.max(0, a.volume - dec);
    if (++n >= steps) {
      clearInterval(id);
      a.pause();
    }
  }, ms / steps);
}

export function stopVoice(): void {
  const a = currentVoice;
  currentVoice = null;
  if (a) fadeAndStop(a);
  voiceDone?.();
  voiceDone = null;
  duck(false);
  notifyIdle();
}

/** Plays one voice line (vo/<id>.mp3), fading out any line still playing. Resolves when it ends. */
export function speak(lineId: string, volume = 1): Promise<void> {
  if (currentVoice) stopVoice();
  if (muted) return Promise.resolve();
  return new Promise((resolve) => {
    const a = new Audio(url(`vo/${lineId}`));
    a.volume = volume;
    currentVoice = a;
    voiceDone = resolve;
    duck(true);
    const finish = () => {
      if (currentVoice === a) {
        currentVoice = null;
        voiceDone = null;
        duck(false);
        notifyIdle();
      }
      resolve();
    };
    a.onended = finish;
    a.onerror = finish;
    void a.play().catch(finish);
  });
}

export function pick<T>(...options: T[]): T {
  return options[Math.floor(Math.random() * options.length)];
}

// ---------- seamless loops ----------

const buffers = new Map<string, Promise<AudioBuffer>>();

function loadBuffer(id: string): Promise<AudioBuffer> {
  let p = buffers.get(id);
  if (!p) {
    p = fetch(url(id))
      .then((r) => r.arrayBuffer())
      .then((data) => audio().ctx.decodeAudioData(data));
    buffers.set(id, p);
  }
  return p;
}

/** Start and end (seconds) of the audible part, skipping encoder padding and silence. */
function audibleRange(buffer: AudioBuffer): { start: number; end: number } {
  let first = buffer.length;
  let last = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    let i = 0;
    while (i < data.length && Math.abs(data[i]) < SILENCE_THRESHOLD) i++;
    let j = data.length - 1;
    while (j > i && Math.abs(data[j]) < SILENCE_THRESHOLD) j--;
    first = Math.min(first, i);
    last = Math.max(last, j);
  }
  if (last <= first) return { start: 0, end: buffer.duration };
  return { start: first / buffer.sampleRate, end: (last + 1) / buffer.sampleRate };
}

function curve(fadeIn: boolean): Float32Array {
  const n = 64;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    c[i] = fadeIn ? Math.sin((x * Math.PI) / 2) : Math.cos((x * Math.PI) / 2);
  }
  return c;
}
const FADE_IN = curve(true);
const FADE_OUT = curve(false);

class CrossfadeLoop {
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly master: GainNode;
  private readonly sources: AudioBufferSourceNode[] = [];

  constructor(
    private readonly id: string,
    volume: number,
  ) {
    const { ctx, out } = audio();
    this.master = ctx.createGain();
    this.master.gain.setValueAtTime(0, ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(volume, ctx.currentTime + SLOT_FADE_S);
    this.master.connect(out);
    void this.begin();
  }

  private async begin(): Promise<void> {
    const buffer = await loadBuffer(this.id);
    if (this.stopped) return;
    const { start, end } = audibleRange(buffer);
    const length = end - start;
    const fade = Math.min(MAX_CROSSFADE_S, length / 4);
    this.schedule(buffer, start, length, fade, audio().ctx.currentTime + 0.05, true);
  }

  private schedule(buffer: AudioBuffer, offset: number, length: number, fade: number, at: number, first: boolean) {
    if (this.stopped) return;
    const { ctx } = audio();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    // The very first pass starts at full level; the slot master already fades in.
    if (first) g.gain.setValueAtTime(1, at);
    else g.gain.setValueCurveAtTime(FADE_IN, at, fade);
    g.gain.setValueCurveAtTime(FADE_OUT, at + length - fade, fade);
    src.connect(g).connect(this.master);
    src.start(at, offset, length);
    this.sources.push(src);
    src.onended = () => this.sources.splice(this.sources.indexOf(src), 1);

    const next = at + length - fade;
    const wait = Math.max(0, (next - ctx.currentTime - 1) * 1000);
    this.timer = setTimeout(() => this.schedule(buffer, offset, length, fade, next, false), wait);
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
    const { ctx } = audio();
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setValueAtTime(this.master.gain.value, ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + SLOT_FADE_S);
    setTimeout(() => {
      for (const s of this.sources) s.stop();
      this.master.disconnect();
    }, SLOT_FADE_S * 1000 + 100);
  }
}

type SlotName = 'music' | 'base' | 'overlay';
const slots: Record<SlotName, { id: string | null; loop: CrossfadeLoop | null }> = {
  music: { id: null, loop: null },
  base: { id: null, loop: null },
  overlay: { id: null, loop: null },
};

export function setLoop(slotName: SlotName, id: string | null, volume = 0.35): void {
  const slot = slots[slotName];
  if (slot.id === id) return;
  slot.loop?.stop();
  slot.id = id;
  slot.loop = id ? new CrossfadeLoop(id, volume) : null;
}

// Unlock audio on the first click or key press.
if (typeof document !== 'undefined') {
  const resume = () => {
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  };
  document.addEventListener('pointerdown', resume);
  document.addEventListener('keydown', resume);
}
