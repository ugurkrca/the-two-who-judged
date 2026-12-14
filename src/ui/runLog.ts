// A log of every expedition, kept in this browser for playtests: testers copy it
// and paste it back, so difficulty is tuned on real runs, not only the automatic player's.

const KEY = 'the-two-who-judged:runlog';
const KEEP = 300;

export interface RunRecord {
  at: string;
  zone: string;
  path: string;
  result: 'won' | 'lost' | 'withdrew';
  /** Stages cleared, of the zone's total (waves in the Long Night). */
  reached: number;
  of: number;
  turns: number;
  perfect: number;
  guard: number;
  missed: number;
  misread: number;
  gifts: number;
  /** Oaths sworn for the road. */
  oaths?: number;
  silence: number;
  ngPlus: number;
  hpLeft: number;
}

export function readRuns(): RunRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as RunRecord[];
  } catch {
    return [];
  }
}

export function logRun(r: RunRecord): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readRuns(), r].slice(-KEEP)));
  } catch {
    // private window or full storage: the game goes on without its log
  }
}

/** The log as tab-separated lines, with a header (pastes into a spreadsheet as-is). */
export function runLogText(runs = readRuns()): string {
  const cols: (keyof RunRecord)[] = ['at', 'zone', 'path', 'result', 'reached', 'of', 'turns', 'perfect', 'guard', 'missed', 'misread', 'gifts', 'oaths', 'silence', 'ngPlus', 'hpLeft'];
  return [cols.join('\t'), ...runs.map((r) => cols.map((c) => r[c] ?? '').join('\t'))].join('\n');
}
