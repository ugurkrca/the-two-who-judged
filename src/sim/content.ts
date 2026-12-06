import perksJson from '../data/perks.json';
import enemiesJson from '../data/enemies.json';
import zonesJson from '../data/zones.json';
import starsJson from '../data/stars.json';
import type { Enemy, Perk, Star, Zone } from './types';

// JSON shapes are checked by content.test.ts, so the casts here are safe.
export const PERKS = perksJson as unknown as Perk[];
export const ENEMIES = enemiesJson as unknown as Enemy[];
export const ZONES = zonesJson as unknown as Zone[];
export const STARS = starsJson as unknown as Star[];

const perkById = new Map(PERKS.map((p) => [p.id, p]));
const enemyById = new Map(ENEMIES.map((e) => [e.id, e]));
const zoneById = new Map(ZONES.map((z) => [z.id, z]));
const starById = new Map(STARS.map((s) => [s.id, s]));

function lookup<T>(map: Map<string, T>, kind: string, id: string): T {
  const value = map.get(id);
  if (!value) throw new Error(`Unknown ${kind}: ${id}`);
  return value;
}

export const getPerk = (id: string) => lookup(perkById, 'perk', id);
export const getEnemy = (id: string) => lookup(enemyById, 'enemy', id);
export const getZone = (id: string) => lookup(zoneById, 'zone', id);
export const getStar = (id: string) => lookup(starById, 'star', id);
