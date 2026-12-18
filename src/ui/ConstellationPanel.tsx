import { useEffect, useRef, useState } from 'react';
import { K, useKeys } from './keys';
import { starCost,
  canUnlight,
  exclusionReason,
  lightStar,
  resetConstellation,
  starStatus,
  unlightStar,
  type StarStatus,
} from '../sim/constellation';
import { STARS, getStar } from '../sim/content';
import type { GameState, StarBranch } from '../sim/types';

// The root star sits at the heart; each branch runs outward in its own direction,
// and the two stars of a fork sit side by side across the branch.
const STEP = 25;
const LANE = 14;
const DIRECTION: Record<StarBranch, [number, number]> = {
  core: [0, -1],
  radiance: [-0.89, 0.46],
  prayer: [0.89, 0.46],
  burden: [0, 1],
  steel: [0.89, -0.46],
};

function position(branch: StarBranch, tier: number, lane: number): [number, number] {
  if (branch === 'core' && tier === 1) return [0, 0];
  const [dx, dy] = DIRECTION[branch];
  const along = branch === 'core' ? (tier - 1) * STEP : tier * STEP + 6;
  // perpendicular to the branch direction
  const [px, py] = [-dy, dx];
  return [dx * along + px * lane * LANE, dy * along + py * lane * LANE];
}

const POS = new Map(STARS.map((s) => [s.id, position(s.branch, s.tier, s.lane)]));

const PAD = 18;
/** Labels sit just past the tip of their branch, continuing its direction. */
const LABEL_W = 46;
const LABEL_AT: Record<StarBranch, [number, number, 'start' | 'middle' | 'end']> = Object.fromEntries(
  (Object.keys(DIRECTION) as StarBranch[]).map((b) => {
    const tips = STARS.filter((st) => st.branch === b).map((st) => POS.get(st.id)!);
    const [dx, dy] = DIRECTION[b];
    // the star furthest along the branch
    const [tx, ty] = tips.reduce((best, p) => (p[0] * dx + p[1] * dy > best[0] * dx + best[1] * dy ? p : best), tips[0] ?? [0, 0]);
    const anchor = dx < -0.3 ? 'end' : dx > 0.3 ? 'start' : 'middle';
    return [b, [tx + dx * 14, ty + dy * 14 + 3, anchor]];
  }),
) as Record<StarBranch, [number, number, 'start' | 'middle' | 'end']>;
const labelXs = Object.values(LABEL_AT).flatMap(([x, , a]) => (a === 'end' ? [x - LABEL_W] : a === 'start' ? [x + LABEL_W] : [x - LABEL_W / 2, x + LABEL_W / 2]));
const xs = [...[...POS.values()].map(([x]) => x), ...labelXs];
const ys = [...[...POS.values()].map(([, y]) => y), ...Object.values(LABEL_AT).map(([, y]) => y)];
const MIN_X = Math.min(...xs) - PAD;
const MIN_Y = Math.min(...ys) - PAD;
const VIEW_W = Math.max(...xs) - MIN_X + PAD;
const VIEW_H = Math.max(...ys) - MIN_Y + PAD;

const BRANCH_COLOR: Record<StarBranch, string> = {
  core: '#c8d0e0',
  radiance: '#d8b45a',
  prayer: '#b8a888',
  burden: '#c0704a',
  steel: '#8fa3b8',
};

const BRANCH_LABEL: Record<StarBranch, string> = {
  core: 'Core',
  radiance: 'Radiance',
  prayer: 'Prayer',
  burden: 'Burden',
  steel: 'Steel',
};

const LABEL_POS = LABEL_AT;

interface Props {
  state: GameState;
  onChange: (next: GameState) => void;
  /** A star was lit (the keystone that ends a tree gets the bigger sound). */
  onLight?: (starId: string) => void;
  /** The keyboard is on the stars: arrows move, Enter lights, Backspace puts out, Esc leaves. */
  keyboard?: boolean;
  onKeyboardDone?: () => void;
}

/** The nearest shown star in an arrow's direction: ahead of the current one, favouring the straight line. */
export function starToward(from: string, dir: [number, number], shown: string[]): string | null {
  const [fx, fy] = POS.get(from) ?? [0, 0];
  let best: string | null = null;
  let bestScore = Infinity;
  for (const id of shown) {
    if (id === from) continue;
    const [x, y] = POS.get(id)!;
    const ahead = (x - fx) * dir[0] + (y - fy) * dir[1];
    if (ahead <= 0.5) continue;
    const aside = Math.abs((x - fx) * dir[1] - (y - fy) * dir[0]);
    const score = ahead + 2 * aside;
    if (score < bestScore) [best, bestScore] = [id, score];
  }
  return best;
}

export function ConstellationPanel({ state, onChange, onLight, keyboard = false, onKeyboardDone }: Props) {
  const [selected, setSelected] = useState<string>('core-first-light');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (keyboard) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [keyboard]);
  const star = getStar(selected);
  const status = starStatus(state, selected);
  const statusOf = (id: string): StarStatus => starStatus(state, id);

  const light = () => {
    const next = lightStar(state, selected);
    if (next) {
      onChange(next);
      onLight?.(selected);
    }
  };
  const unlight = () => {
    const next = unlightStar(state, selected);
    if (next) onChange(next);
  };
  const reset = () => {
    if (state.stars.length && confirm('Put out every star and get all Essence back?')) onChange(resetConstellation(state));
  };

  const reason = exclusionReason(state, star);
  const move = (dir: [number, number]) => () => {
    const to = starToward(selected, dir, STARS.filter((st) => statusOf(st.id) !== 'hidden').map((st) => st.id));
    if (to) setSelected(to);
  };
  useKeys(
    {
      ArrowUp: move([0, -1]),
      ArrowDown: move([0, 1]),
      ArrowLeft: move([-1, 0]),
      ArrowRight: move([1, 0]),
      Enter: () => status !== 'lit' && light(),
      Space: () => status !== 'lit' && light(),
      Backspace: () => status === 'lit' && unlight(),
      Escape: () => onKeyboardDone?.(),
      c: () => onKeyboardDone?.(),
    },
    keyboard,
  );
  return (
    <div className={`constellation ${keyboard ? 'kb-stars' : ''}`} ref={box}>
      <svg viewBox={`${MIN_X} ${MIN_Y} ${VIEW_W} ${VIEW_H}`} className="star-map" role="img" aria-label="Constellation">
        {/* links from every prerequisite */}
        {STARS.flatMap((s) =>
          (s.requires ?? []).map((r) => {
            if (statusOf(s.id) === 'hidden' || !POS.has(r)) return null;
            const [x1, y1] = POS.get(r)!;
            const [x2, y2] = POS.get(s.id)!;
            const lit = statusOf(s.id) === 'lit' && state.stars.includes(r);
            const dead = statusOf(s.id) === 'excluded' || statusOf(r) === 'excluded';
            return (
              <line
                key={`l-${r}-${s.id}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={lit ? BRANCH_COLOR[s.branch] : dead ? '#2a2220' : '#3a3630'}
                strokeWidth={lit ? 1.6 : 1}
                strokeDasharray={lit ? undefined : '2 3'}
              />
            );
          }),
        )}
        {(['core', 'radiance', 'prayer', 'burden', 'steel'] as const).map((b) => {
          const visible = STARS.some((st) => st.branch === b && statusOf(st.id) !== 'hidden');
          if (!visible) return null;
          const [x, y, anchor] = LABEL_POS[b];
          return (
            <text key={b} x={x} y={y} textAnchor={anchor} className="map-label" fill={BRANCH_COLOR[b]}>
              {BRANCH_LABEL[b]}
            </text>
          );
        })}
        <circle cx={0} cy={0} r={14} className="map-evening-glow" />
        {STARS.map((s) => {
          const st = statusOf(s.id);
          if (st === 'hidden') return null;
          const [x, y] = POS.get(s.id)!;
          const root = !s.requires;
          const r = s.kind === 'keystone' ? 7 : s.kind === 'notable' || root ? 5.5 : 4;
          const color = st === 'excluded' ? '#5a3a34' : BRANCH_COLOR[s.branch];
          return (
            <g key={s.id} className={`map-star ${st} ${selected === s.id ? 'selected' : ''}`} onClick={() => setSelected(s.id)}>
              <circle cx={x} cy={y} r={r + 7} fill="transparent" />
              {selected === s.id && <circle cx={x} cy={y} r={r + 4.5} fill="none" stroke="#f0dca0" strokeWidth={1.3} className="map-cursor" />}
              {st === 'lit' && <circle cx={x} cy={y} r={r + 4} fill={color} opacity={0.25} className="map-glow" />}
              {s.kind === 'keystone' ? (
                <polygon
                  points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`}
                  fill={st === 'lit' ? color : 'none'}
                  stroke={color}
                  strokeWidth={1.2}
                />
              ) : (
                <circle cx={x} cy={y} r={r} fill={st === 'lit' ? color : 'none'} stroke={color} strokeWidth={1.2} />
              )}
              {st === 'excluded' && (
                <path d={`M${x - 3} ${y - 3}L${x + 3} ${y + 3}M${x + 3} ${y - 3}L${x - 3} ${y + 3}`} stroke="#8a4a40" strokeWidth={1.2} />
              )}
            </g>
          );
        })}
        {!STARS.some((s) => s.branch === 'burden' && statusOf(s.id) !== 'hidden') && (
          <text x={0} y={46} textAnchor="middle" className="map-hint">
            Something is missing below…
          </text>
        )}
      </svg>

      <div className="star-detail">
        <div className="star-detail-head">
          <strong style={{ color: BRANCH_COLOR[star.branch] }}>{star.name}</strong>
          <span className="muted">
            {BRANCH_LABEL[star.branch]} · {star.kind}
            {star.group && star.group !== 'keystone' ? ' · fork' : ''}
          </span>
        </div>
        <div className="star-desc">{star.description}</div>
        {state.lineCombat && star.lineDescription && <div className="star-desc">In line fights instead: {star.lineDescription}</div>}
        <div className="star-actions">
          {status === 'lit' ? (
            <button
              disabled={!canUnlight(state, star.id)}
              onClick={unlight}
              title={canUnlight(state, star.id) ? '' : 'Put out the stars beyond it first.'}
            >
              Put out · +{starCost(star)} back {keyboard && <K k="⌫" />}
            </button>
          ) : status === 'excluded' ? (
            <span className="star-moral dark">{reason}</span>
          ) : status === 'locked' ? (
            <span className="muted">Light a star before it first.</span>
          ) : (
            <button disabled={(state.starlight ?? 0) < starCost(star)} onClick={light}>
              Light · {starCost(star)} Starlight {keyboard && <K k="Enter" />}
            </button>
          )}
          <button className="link star-reset" onClick={reset}>
            Reset all
          </button>
        </div>
      </div>
    </div>
  );
}
