/** The Evening Star shows hidden corruption in five steps. Nobody explains it in Acts 1-2. */
const STAR_TEXT = [
  'A faint star hangs low in the west. No one notices it.',
  'The evening star seems brighter tonight.',
  'The star burns where it should not.',
  'The star outshines the moon.',
  'The star is watching you.',
];

export function starLevel(corruption: number): number {
  return Math.min(4, Math.max(0, Math.floor(corruption / 20)));
}

export function starText(corruption: number): string {
  return STAR_TEXT[starLevel(corruption)];
}
