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

/** The player's three volumes (0-1): music and ambience, voices, effects. */
export type VolumeKind = 'music' | 'voice' | 'sfx';
const VOLUME_KEY = 'the-two-who-judged:volumes';
const volumes: Record<VolumeKind, number> = (() => {
  try {
    return { music: 1, voice: 1, sfx: 1, ...JSON.parse(localStorage.getItem(VOLUME_KEY) ?? '{}') };
  } catch {
    return { music: 1, voice: 1, sfx: 1 };
  }
})();
const buses: Partial<Record<VolumeKind, GainNode>> = {};

export function getVolume(kind: VolumeKind): number {
  return volumes[kind];
}

export function setVolume(kind: VolumeKind, value: number): void {
  volumes[kind] = Math.max(0, Math.min(1, value));
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(volumes));
  } catch {
    // the setting lasts this visit
  }
  const bus = buses[kind];
  if (bus && ctx) bus.gain.setTargetAtTime(volumes[kind], ctx.currentTime, 0.05);
}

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
    // a bus per volume; loops go through the music bus (ducking stays on loopBus)
    for (const kind of ['music', 'voice', 'sfx'] as const) {
      const g = ctx.createGain();
      g.gain.value = volumes[kind];
      g.connect(out);
      buses[kind] = g;
    }
    loopBus = ctx.createGain();
    loopBus.connect(buses.music!);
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

/**
 * Every sound (effects and voices too, not only loops) plays through one Web Audio
 * context. Once the first click has woken it, sounds started later by timers still
 * play in every browser; separate <audio> elements started that way are silently
 * blocked by some (Safari above all).
 */
interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}
const playing = new Set<Voice>();

/** Runs fn after delayMs unless cancelPending() is called first. */
export function later(fn: () => void, delayMs: number): void {
  const t = setTimeout(() => {
    pendingTimers.delete(t);
    fn();
  }, delayMs);
  pendingTimers.add(t);
}

/**
 * Voice lines are kept as the compressed file (small) once fetched, and decoded when
 * played. Preloading them ahead of time means a line starts on its cue, not after a
 * round trip to the server.
 */
const voiceData = new Map<string, Promise<ArrayBuffer>>();
function fetchData(id: string): Promise<ArrayBuffer> {
  let p = voiceData.get(id);
  if (!p) {
    p = fetch(url(id)).then((r) => {
      if (!r.ok) throw new Error(`missing sound ${id}`);
      return r.arrayBuffer();
    });
    voiceData.set(id, p);
    p.catch(() => voiceData.delete(id));
  }
  return p;
}

const preloadQueue: string[] = [];
let preloading = 0;
function pumpPreload(): void {
  while (preloading < 4 && preloadQueue.length) {
    const id = preloadQueue.shift()!;
    if (voiceData.has(`vo/${id}`)) continue;
    preloading++;
    fetchData(`vo/${id}`)
      .catch(() => {})
      .finally(() => {
        preloading--;
        pumpPreload();
      });
  }
}

/** Fetches voice lines ahead of time; `urgent` ones (a scene about to play) go first, all at once. */
export function preloadVoices(ids: (string | undefined)[], urgent = false): void {
  const wanted = ids.filter((id): id is string => !!id && !voiceData.has(`vo/${id}`));
  if (urgent) for (const id of wanted) void fetchData(`vo/${id}`).catch(() => {});
  else {
    preloadQueue.push(...wanted);
    pumpPreload();
  }
}

/** Decoded short effects are kept; voice lines are decoded from their fetched data each time. */
const effectBuffers = new Map<string, Promise<AudioBuffer>>();
function decode(id: string, keep: boolean): Promise<AudioBuffer> {
  const cached = keep ? effectBuffers.get(id) : undefined;
  if (cached) return cached;
  const p = (keep
    ? fetch(url(id)).then((r) => {
        if (!r.ok) throw new Error(`missing sound ${id}`);
        return r.arrayBuffer();
      })
    : fetchData(id).then((data) => data.slice(0))
  ).then((data) => audio().ctx.decodeAudioData(data));
  if (keep) {
    effectBuffers.set(id, p);
    p.catch(() => effectBuffers.delete(id));
  }
  return p;
}

/**
 * Lines whose take ends with a stray click or breath after the words: where the words
 * end (seconds). Cut by hand; an automatic rule would also cut real last words.
 */
const WORDS_END: Record<string, number> = {
  'cle.theia.02': 3.55,
};

/** Starts a decoded sound on the master output (not ducked with the music). */
function start(buffer: AudioBuffer, volume: number, endAt?: number, kind: VolumeKind = 'sfx'): Voice {
  const { ctx: c } = audio();
  if (c.state !== 'running') void c.resume();
  const src = c.createBufferSource();
  src.buffer = buffer;
  const gain = c.createGain();
  gain.gain.value = volume;
  src.connect(gain);
  gain.connect(buses[kind] ?? out!);
  if (endAt !== undefined && endAt < buffer.duration - 0.01) {
    // stop where the words end, with a quick fade so the cut makes no click of its own
    const t = c.currentTime;
    src.start(t, 0, endAt + 0.03);
    gain.gain.setValueAtTime(volume, t + Math.max(0, endAt - 0.02));
    gain.gain.linearRampToValueAtTime(0, t + endAt + 0.03);
  } else src.start();
  return { src, gain };
}

/** Fades a sound out quickly instead of cutting it off. */
function fadeAndStop(v: Voice, ms = 250): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  v.gain.gain.cancelScheduledValues(now);
  v.gain.gain.setValueAtTime(v.gain.gain.value, now);
  v.gain.gain.linearRampToValueAtTime(0, now + ms / 1000);
  try {
    v.src.stop(now + ms / 1000 + 0.02);
  } catch {
    // already stopped
  }
}

function playEffect(id: string, volume: number): void {
  decode(id, true)
    .then((buffer) => {
      if (muted) return;
      const v = start(buffer, volume);
      playing.add(v);
      v.src.onended = () => playing.delete(v);
    })
    .catch(() => {});
}

export function sfx(id: string, volume = 0.7, delayMs = 0): void {
  if (muted) return;
  if (delayMs <= 0) playEffect(id, volume);
  else later(() => !muted && playEffect(id, volume), delayMs);
}

/** Cancels every scheduled sound and stops one-shots and speech that are still playing. */
export function cancelPending(): void {
  for (const t of pendingTimers) clearTimeout(t);
  pendingTimers.clear();
  for (const v of playing) fadeAndStop(v);
  playing.clear();
  stopVoice();
}

// ---------- speech ----------

let currentVoice: Voice | null = null;
/** Bumped whenever speech is stopped, so a line still loading never starts late. */
let voiceToken = 0;
let voiceDone: (() => void) | null = null;
const idleWaiters: Array<() => void> = [];

function notifyIdle(): void {
  while (idleWaiters.length) idleWaiters.shift()!();
}

export function isSpeaking(): boolean {
  return currentVoice !== null || voiceDone !== null;
}

/** Resolves as soon as nobody is speaking. */
export function whenVoiceIdle(): Promise<void> {
  return isSpeaking() ? new Promise((r) => idleWaiters.push(r)) : Promise.resolve();
}

export function stopVoice(): void {
  voiceToken++;
  const v = currentVoice;
  currentVoice = null;
  if (v) fadeAndStop(v);
  voiceDone?.();
  voiceDone = null;
  duck(false);
  notifyIdle();
}

/** Plays one voice line (vo/<id>.mp3), fading out any line still playing. Resolves when it ends. */
export function speak(lineId: string, volume = 1): Promise<void> {
  if (isSpeaking()) stopVoice();
  if (muted) return Promise.resolve();
  const mine = ++voiceToken;
  return new Promise((resolve) => {
    voiceDone = resolve;
    duck(true);
    const finish = () => {
      if (mine === voiceToken) {
        currentVoice = null;
        voiceDone = null;
        duck(false);
        notifyIdle();
      }
      resolve();
    };
    decode(`vo/${lineId}`, false)
      .then((buffer) => {
        if (mine !== voiceToken || muted) return finish();
        const v = start(buffer, volume, WORDS_END[lineId], 'voice');
        currentVoice = v;
        v.src.onended = finish;
      })
      .catch(finish);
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
  // create the context inside the gesture itself (a context first made later, from a
  // timer, starts suspended), and play one silent sample, which Safari needs
  const resume = () => {
    const { ctx: c } = audio();
    if (c.state !== 'running') void c.resume();
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start();
  };
  for (const ev of ['pointerdown', 'mousedown', 'click', 'touchend', 'keydown'])
    document.addEventListener(ev, resume, { capture: true });
}
