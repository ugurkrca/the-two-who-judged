import { getPerk, getStar } from './content';
import { starLevel } from './star';
import type { CombatEvent, Expedition, GameState } from './types';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  /** Icon id in ui/icons.ts. */
  icon: string;
  /** Hidden until earned (story spoilers). */
  secret?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  // the story
  { id: 'first-night', name: 'First Night Out', description: 'Win your first expedition.', icon: 'ach-first-night' },
  { id: 'salt-and-bones', name: 'Salt and Bones', description: 'Clear the Road East.', icon: 'ach-salt' },
  { id: 'where-it-began', name: 'Where the Tale Began', description: 'Clear Ur-Sakkar.', icon: 'ach-ziggurat' },
  { id: 'ashes', name: 'Ashes', description: 'Live through the night Myrrhane burned.', icon: 'ach-ashes', secret: true },
  { id: 'the-last-chain', name: 'The Last Chain', description: 'Take Haros\'s place in the chains.', icon: 'ach-chain', secret: true },
  { id: 'only-us', name: 'Only Us, to Judge', description: 'Walk through the gate beside Vael.', icon: 'ach-gate', secret: true },
  { id: 'again', name: 'Again, and Again', description: 'Begin New Game+.', icon: 'ach-again' },
  // the paths
  { id: 'radiant', name: 'Radiant', description: 'Carry three of the Envoy\'s gifts in one expedition.', icon: 'ach-radiant' },
  { id: 'chain-bearer', name: 'Chain-Bearer', description: 'Carry three of Haros\'s gifts in one expedition.', icon: 'ach-chain-bearer' },
  { id: 'old-gods-answer', name: 'The Old Gods Answer', description: 'Carry three gifts of the forgotten gods in one expedition.', icon: 'ach-prayer' },
  { id: 'own-two-hands', name: 'My Own Two Hands', description: 'Carry three Steel gifts in one expedition.', icon: 'ach-steel' },
  { id: 'entwined', name: 'Entwined', description: 'Take an entwined gift.', icon: 'ach-entwined' },
  { id: 'keystone', name: 'Keystone', description: 'Light a keystone in the Constellation.', icon: 'ach-keystone' },
  { id: 'starlit', name: 'Starlit', description: 'Light ten stars.', icon: 'ach-starlit' },
  { id: 'whole-sky', name: 'The Whole Sky', description: 'Light twenty-five stars.', icon: 'ach-whole-sky' },
  // Myrrhane
  { id: 'smiths-friend', name: 'The Smith\'s Friend', description: 'Have Brennos forge you an armor.', icon: 'ach-anvil' },
  { id: 'tempered', name: 'Tempered', description: 'Temper an armor five times.', icon: 'ach-tempered' },
  { id: 'not-alone', name: 'Not Alone', description: 'Hire a companion.', icon: 'ach-companion' },
  { id: 'full-company', name: 'Full Company', description: 'Hire all five companions.', icon: 'ach-company' },
  { id: 'turned-aside', name: 'Turned Aside', description: 'Parry three blows in a single stage.', icon: 'ach-walls' },
  { id: 'legend', name: 'Legend of the Forge', description: 'Have Brennos make an armor legendary.', icon: 'ach-rebuilt' },
  { id: 'long-night', name: 'The Long Night', description: 'Hold ten waves in the Long Night.', icon: 'ach-moon' },
  { id: 'no-dawn', name: 'Dawn Never Came', description: 'Hold twenty-five waves in the Long Night.', icon: 'ach-no-dawn' },
  // in the fight
  { id: 'judged', name: 'Judged', description: 'Deal 100 or more with a single Judgment.', icon: 'ach-judged' },
  { id: 'unchained', name: 'Unchained', description: 'Deal 150 or more with a single Unchain.', icon: 'ach-unchained' },
  { id: 'untouched', name: 'Untouched', description: 'Clear a stage without losing any HP.', icon: 'ach-untouched' },
  { id: 'close-call', name: 'Close Call', description: 'Win an expedition with less than 10% HP left.', icon: 'ach-close-call' },
  // the star
  { id: 'star-burns', name: 'The Star Burns', description: 'Let the Evening Star blaze at its brightest.', icon: 'ach-star' },
  { id: 'star-dim', name: 'A Dim Star', description: 'Reach an ending with the Evening Star still dim.', icon: 'ach-dim-star', secret: true },
  { id: 'never-silent', name: 'Never Silent', description: 'Reach an ending without the Silence ever touching Aren.', icon: 'ach-untouched' },
  { id: 'hollow-to-end', name: 'Hollow to the End', description: 'Reach an ending carrying the Silence, never once cleansed.', icon: 'ach-no-dawn', secret: true },
];

const ENDINGS = ['h5-chains', 'f5-end'];

/** Everything the save itself proves. */
export function earnedFromState(s: GameState): string[] {
  const out: string[] = [];
  const add = (id: string, ok: boolean) => ok && out.push(id);
  const seen = (id: string) => s.seenScenes.includes(id);
  add('first-night', s.clearedZones.length > 0);
  add('legend', (s.armory.legendary ?? []).length > 0);
  add('salt-and-bones', s.clearedZones.includes('road-east'));
  add('where-it-began', s.clearedZones.includes('ur-sakkar'));
  add('ashes', seen('a3-ashes'));
  add('the-last-chain', seen('h5-chains'));
  add('only-us', seen('f5-end'));
  add('again', s.newGamePlus > 0);
  add('keystone', s.stars.some((id) => getStar(id).kind === 'keystone'));
  add('starlit', s.stars.length >= 10);
  add('whole-sky', s.stars.length >= 25);
  add('smiths-friend', Object.keys(s.armory.forged).length > 0);
  add('tempered', Object.values(s.armory.tempers).some((t) => t >= 5));
  add('not-alone', s.mercs.owned.length > 0);
  add('full-company', s.mercs.owned.length >= 5);
  add('long-night', s.longNight.best >= 10);
  add('no-dawn', s.longNight.best >= 25);
  add('star-burns', starLevel(s) >= 4);
  add('star-dim', ENDINGS.some(seen) && starLevel(s) <= 1);
  add('never-silent', ENDINGS.some(seen) && !s.silenceEver);
  add('hollow-to-end', ENDINGS.some(seen) && !!s.silenceEver && (s.cleansed ?? 0) === 0 && (s.silence ?? 0) > 0);
  return out;
}

/** What one fought stage proves. */
export function earnedFromStage(events: CombatEvent[], hpBefore: number, hpAfter: number, won: boolean): string[] {
  const out: string[] = [];
  if (events.some((e) => e.type === 'judgment' && e.damage >= 100)) out.push('judged');
  if (events.some((e) => e.type === 'unchain' && e.damage >= 150)) out.push('unchained');
  if (won && hpAfter >= hpBefore && !events.some((e) => e.type === 'enemyStrike' && e.damage > 0)) out.push('untouched');
  if (events.filter((e) => e.type === 'enemyStrike' && e.parried).length >= 3) out.push('turned-aside');
  return out;
}

/** What a finished expedition proves (before it is folded into the save). */
export function earnedFromExpedition(exp: Expedition, maxHp: number, siege: boolean): string[] {
  const out: string[] = [];
  const count = (src: string) => exp.perkIds.filter((id) => getPerk(id).source === src).length;
  if (count('vael') >= 3) out.push('radiant');
  if (count('haros') >= 3) out.push('chain-bearer');
  if (count('gods') >= 3) out.push('old-gods-answer');
  if (count('wall') >= 3) out.push('own-two-hands');
  if (count('duo') >= 1) out.push('entwined');
  if (exp.status === 'won' && !siege && exp.heroHp > 0 && exp.heroHp < maxHp * 0.1) out.push('close-call');
  return out;
}

export const getAchievement = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;
