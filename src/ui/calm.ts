// "Reduce flashes and shake": a player setting every scene reads.

const KEY = 'the-two-who-judged:calm';
let calm = (() => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
})();

export const isCalm = (): boolean => calm;

export function setCalm(on: boolean): void {
  calm = on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // the setting lasts this visit
  }
}

/** Screen flashes are this bright, and screen shake this strong, with the setting on. */
export const flashScale = (): number => (calm ? 0.2 : 1);
export const shakeScale = (): number => (calm ? 0.25 : 1);
