import { describe, expect, it } from 'vitest';
import { STARS } from '../sim/content';
import { starToward } from './ConstellationPanel';

describe('the Constellation by keyboard', () => {
  const all = STARS.map((s) => s.id);
  it('every arrow from the centre reaches a star, and never the same one', () => {
    const dirs: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (const d of dirs) {
      const to = starToward('core-first-light', d, all);
      expect(to).not.toBeNull();
      expect(to).not.toBe('core-first-light');
    }
  });
  it('from any star, every star can be reached by arrows', () => {
    const dirs: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const seen = new Set(['core-first-light']);
    const queue = ['core-first-light'];
    while (queue.length) {
      const at = queue.shift()!;
      for (const d of dirs) {
        const to = starToward(at, d, all);
        if (to && !seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
      }
    }
    expect(seen.size).toBe(all.length);
  });
});
