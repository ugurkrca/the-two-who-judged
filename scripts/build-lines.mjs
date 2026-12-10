#!/usr/bin/env node
// Reads ticked lines from writing/script-options.md and writes src/data/voice-lines.json.
// A ticked line with an id is taken as is. A ticked bold block ("**Version B**") takes
// every indented line under it. Stage directions in parentheses become ElevenLabs v3
// audio tags for speech and are removed from the on-screen text.
//
// Usage: node scripts/build-lines.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
// Every options file contributes its ticked lines.
const SOURCES = [
  'writing/script-options.md',
  'writing/hub-options.md',
  'writing/armorer-options.md',
  'writing/act3-4-options.md',
  'writing/act5-options.md',
  'writing/companions-options.md',
  'writing/steel-options.md',
  'writing/tutorial-options.md',
  'writing/cold-open-options.md',
  'writing/consequences-options.md',
  'writing/silence-lines-options.md',
  'writing/flashbacks-options.md',
];
const md = SOURCES.flatMap((f) => readFileSync(join(ROOT, f), 'utf8').split('\n'));

const SPEAKER_KEYS = {
  NINE: 'NINE',
  NAN: 'NINE',
  ILIAS: 'ILIAS',
  HESPER: 'HESPER',
  WANDERER: 'WANDERER',
  'THE MOURNING CHOIR': 'MOURNING_CHOIR',
  'THE WARDEN OF THE SEAL': 'SEAL_WARDEN',
  VAEL: 'VAEL',
  HAROS: 'HAROS',
  AREN: 'AREN',
  'YOUNG AREN': 'YOUNG_AREN',
  NARRATOR: 'NARRATOR',
  CULTIST: 'CULTIST',
  PRIEST: 'PRIEST',
  'MARKET WOMAN': 'MARKET_WOMAN',
  CHILD: 'CHILD',
  'THE TEMPLE HUSK': 'TEMPLE_HUSK',
  'THE SALT COLOSSUS': 'SALT_COLOSSUS',
  'THE LAPIS JUDGE': 'LAPIS_JUDGE',
  'THE GILDED PROPHET': 'GILDED_PROPHET',
  'THE HOLLOW MOTHER': 'HOLLOW_MOTHER',
  'YOUNG VAEL': 'YOUNG_VAEL',
  'YOUNG HAROS': 'YOUNG_HAROS',
  'THE GODS': 'GODS',
  PELOS: 'PELOS',
  NYSA: 'NYSA',
  AKHET: 'AKHET',
  LYSA: 'LYSA',
  AURIA: 'AURIA',
};

/** Speaker for lines written without a "SPEAKER:" prefix, by id prefix. */
const DEFAULT_SPEAKER = [
  ['perk.vael.', 'VAEL'],
  ['perk.haros.', 'HAROS'],
  ['perk.gods.', 'NARRATOR'],
  ['enemy.cult.', 'CULTIST'],
  ['enemy.silence.', 'SILENCE'],
];

/** Stage direction -> v3 audio tag. Unknown directions are dropped from speech. */
const DIRECTION_TAGS = [
  [/^beat$/i, '[pause]'],
  [/^long pause$/i, '[long pause]'],
  [/laugh/i, '[laughs softly]'],
  [/^quietly/i, '[whispers]'],
  [/to herself/i, '[quietly]'],
  [/catches herself/i, '[hesitates]'],
  [/forced lightness/i, '[lightly]'],
];

function toTag(direction) {
  for (const [re, tag] of DIRECTION_TAGS) if (re.test(direction)) return tag;
  return '';
}

function parseLine(id, rest) {
  let speaker = null;
  let body = rest.trim();
  const m = body.match(/^([A-Z][A-Z ]+?)(?: \(([^)]*)\))?: (.*)$/);
  let lead = '';
  if (m) {
    speaker = SPEAKER_KEYS[m[1].trim()] ?? m[1].trim().replace(/ /g, '_');
    lead = m[2] ? toTag(m[2]) : '';
    body = m[3];
  } else {
    speaker = DEFAULT_SPEAKER.find(([prefix]) => id.startsWith(prefix))?.[1] ?? 'NARRATOR';
  }
  body = body.replace(/^\*(.*)\*$/, '$1').trim();
  // "[corruption +2]" marks a choice's effect: kept as data, never spoken
  let corruption;
  body = body
    .replace(/\s*\[corruption ([+-]?\d+)\]\s*$/i, (_, n) => {
      corruption = Number(n);
      return '';
    })
    .trim();

  const silent = /^\(no line/i.test(body);
  const directions = [];
  const display = body
    .replace(/\(([^)]*)\)/g, (_, d) => {
      directions.push(d);
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
  const tts = `${lead ? `${lead} ` : ''}${body.replace(/\(([^)]*)\)/g, (_, d) => toTag(d))}`
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    id,
    speaker,
    text: silent ? '' : display,
    tts: silent ? '' : tts,
    ...(directions.length ? { direction: directions.join('; ') } : {}),
    ...(corruption !== undefined ? { corruption } : {}),
    ...(silent ? { silent: true } : {}),
  };
}

const lines = [];
let inBlock = false;
for (const raw of md) {
  // ticked lines may be indented (variants nested under a heading line)
  const ticked = raw.match(/^\s*- \[[xX]\] (.*)$/);
  if (ticked) {
    const withId = ticked[1].match(/^`([a-z0-9.-]+)` (.*)$/);
    inBlock = !withId && /^\*\*.*\*\*$/.test(ticked[1].trim());
    if (withId) lines.push(parseLine(withId[1], withId[2]));
    continue;
  }
  const sub = raw.match(/^\s+- `([a-z0-9.-]+)` (.*)$/);
  if (sub && inBlock) {
    lines.push(parseLine(sub[1], sub[2]));
    continue;
  }
  if (!/^\s+- /.test(raw)) inBlock = false;
}

const ids = new Set();
for (const l of lines) {
  if (ids.has(l.id)) throw new Error(`Duplicate line id: ${l.id}`);
  ids.add(l.id);
}

writeFileSync(join(ROOT, 'src/data/voice-lines.json'), `${JSON.stringify(lines, null, 2)}\n`);
const bySpeaker = {};
for (const l of lines) bySpeaker[l.speaker] = (bySpeaker[l.speaker] ?? 0) + 1;
console.log(`${lines.length} lines`, bySpeaker);
