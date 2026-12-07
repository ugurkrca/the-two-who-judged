#!/usr/bin/env node
// Voices every line in src/data/voice-lines.json with the speaker's voice from
// audio/voices.lock.json (ElevenLabs v3). Output: public/audio/vo/<id>.mp3.
// Unchanged lines (same text and voice) are skipped, so it is safe to re-run.
//
// Usage: node scripts/generate-vo.mjs [--force] [--speaker VAEL] [--only id1,id2] [--exclude-text Nine]

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'public/audio/vo');
const MANIFEST = join(OUT_DIR, 'manifest.json');
const MODEL = 'eleven_v3';
const CONCURRENCY = 3;

try {
  process.loadEnvFile(join(ROOT, '.env'));
} catch {
  // Fall back to the real environment.
}
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) {
  console.error('ELEVENLABS_API_KEY is missing (put it in .env).');
  process.exit(1);
}

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const force = args.includes('--force');
const speakerFilter = arg('--speaker');
const only = arg('--only') ? new Set(arg('--only').split(',')) : null;
const exclude = arg('--exclude-text');

const lines = JSON.parse(readFileSync(join(ROOT, 'src/data/voice-lines.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(ROOT, 'audio/voices.lock.json'), 'utf8'));
mkdirSync(OUT_DIR, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const ENDINGS_FILE = join(ROOT, 'audio/vo-endings.json');
const ENDINGS = new Set(existsSync(ENDINGS_FILE) ? JSON.parse(readFileSync(ENDINGS_FILE, 'utf8')) : []);

const jobs = [];
const skipped = [];
for (const line of lines) {
  if (line.silent || !line.tts) continue;
  if (speakerFilter && line.speaker !== speakerFilter) continue;
  if (only && !only.has(line.id)) continue;
  if (exclude && line.tts.includes(exclude)) {
    skipped.push(line.id);
    continue;
  }
  const voiceId = lock[line.speaker]?.voiceId;
  if (!voiceId) {
    skipped.push(`${line.id} (no voice for ${line.speaker})`);
    continue;
  }
  // lines whose last syllable the model cut off get a short pause after them (audio/vo-endings.json)
  if (ENDINGS.has(line.id) && !line.tts.endsWith('[pause]')) line.tts = `${line.tts} [pause]`;
  const hash = createHash('sha256').update(`${MODEL}|${voiceId}|${line.tts}`).digest('hex').slice(0, 16);
  const file = `${line.id}.mp3`;
  if (!force && existsSync(join(OUT_DIR, file)) && manifest[file]?.hash === hash) continue;
  jobs.push({ line, voiceId, hash, file });
}

async function generate({ line, voiceId, hash, file }) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: line.tts, model_id: MODEL }),
    });
    if (res.ok) {
      writeFileSync(join(OUT_DIR, file), Buffer.from(await res.arrayBuffer()));
      const cost = Number(res.headers.get('character-cost') ?? 0);
      manifest[file] = { id: line.id, speaker: line.speaker, hash, text: line.tts, cost, generatedAt: new Date().toISOString() };
      console.log(`ok   ${file} (${cost})`);
      return cost;
    }
    const detail = await res.text();
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    throw new Error(`${file}: HTTP ${res.status} ${detail.slice(0, 300)}`);
  }
  throw new Error(`${file}: gave up after retries`);
}

let total = 0;
const failures = [];
const queue = [...jobs];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const job = queue.shift();
      try {
        total += await generate(job);
      } catch (err) {
        failures.push(err.message);
        console.error(`FAIL ${err.message}`);
      }
      writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
    }
  }),
);

console.log(`\n${jobs.length - failures.length}/${jobs.length} voiced, ${total} credits used.`);
if (skipped.length) console.log(`Skipped: ${skipped.join(', ')}`);
if (failures.length) process.exit(1);
