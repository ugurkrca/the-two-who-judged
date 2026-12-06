#!/usr/bin/env node
// Designs character voices from audio/voices.json with ElevenLabs Voice Design.
// For each speaker: saves 3 previews to audio/voice-previews/<SPEAKER>-<n>.mp3,
// creates a voice from the chosen preview, and records it in audio/voices.lock.json.
//
// Usage:
//   node scripts/design-voices.mjs                 design every speaker missing from the lock file
//   node scripts/design-voices.mjs --pick VAEL=2   switch VAEL to its 2nd preview (re-run generate-vo after)
//   node scripts/design-voices.mjs --redo VAEL     design VAEL again from scratch

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PREVIEW_DIR = join(ROOT, 'audio/voice-previews');
const LOCK = join(ROOT, 'audio/voices.lock.json');
const API = 'https://api.elevenlabs.io/v1';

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

const voices = JSON.parse(readFileSync(join(ROOT, 'audio/voices.json'), 'utf8'));
const lock = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : {};
mkdirSync(PREVIEW_DIR, { recursive: true });

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);

async function api(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function createVoice(speaker, generatedId) {
  const created = await api('/text-to-voice', {
    voice_name: `TTWJ ${speaker}`,
    voice_description: voices[speaker].description,
    generated_voice_id: generatedId,
  });
  return created.voice_id;
}

const save = () => writeFileSync(LOCK, `${JSON.stringify(lock, null, 2)}\n`);

const pick = arg('--pick');
if (pick) {
  const [speaker, n] = pick.split('=');
  const entry = lock[speaker];
  const generatedId = entry?.previews?.[Number(n) - 1];
  if (!generatedId) throw new Error(`No preview ${n} recorded for ${speaker}`);
  entry.voiceId = await createVoice(speaker, generatedId);
  entry.chosen = Number(n);
  save();
  console.log(`${speaker} now uses preview ${n} (${entry.voiceId}). Re-run: node scripts/generate-vo.mjs --speaker ${speaker}`);
  process.exit(0);
}

const redo = arg('--redo');
for (const [speaker, spec] of Object.entries(voices)) {
  if (lock[speaker]?.voiceId && speaker !== redo) continue;
  try {
    const design = await api('/text-to-voice/design', {
      voice_description: spec.description,
      model_id: 'eleven_ttv_v3',
      text: spec.sample,
    });
    const previews = design.previews.map((p, i) => {
      writeFileSync(join(PREVIEW_DIR, `${speaker}-${i + 1}.mp3`), Buffer.from(p.audio_base_64, 'base64'));
      return p.generated_voice_id;
    });
    const voiceId = await createVoice(speaker, previews[0]);
    lock[speaker] = { voiceId, chosen: 1, previews };
    save();
    console.log(`ok   ${speaker}: ${voiceId} (3 previews saved)`);
  } catch (err) {
    console.error(`FAIL ${speaker}: ${err.message}`);
  }
}
