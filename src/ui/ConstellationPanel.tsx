import { useState } from 'react';
import { BRANCH_CORRUPTION, lightStar, setActiveKeystone, starStatus, type StarStatus } from '../sim/constellation';
import { STARS, getStar } from '../sim/content';
import type { GameState, StarBranch } from '../sim/types';

// Layout of the star map: the Evening Star sits in the middle, the core rises
// above it, Radiance and Prayer spread to the lower left and right, and Burden
// hangs straight down. The viewBox is computed from the stars, so nothing is cut.
const CX = 0;
const CY = 0;

function position(branch: StarBranch, i: number): [number, number] {
  switch (branch) {
    case 'core':
      // The first star is the root of the whole map and sits at its heart.
      return [CX, CY - i * 26];
    case 'radiance':
      return [CX - 32 - i * 26, CY + 10 + i * 14];
    case 'prayer':
      return [CX + 32 + i * 26, CY + 10 + i * 14];
    case 'burden':
      return [CX, CY + 30 + i * 22];
  }
}

const POS = new Map<string, [number, number]>();
for (const branch of ['core', 'radiance', 'prayer', 'burden'] as const) {
  STARS.filter((s) => s.branch === branch).forEach((s, i) => POS.set(s.id, position(branch, i)));
}

const PAD = 16;
const xs = [...POS.values()].map(([x]) => x);
const ys = [...POS.values()].map(([, y]) => y);
const MIN_X = Math.min(...xs) - PAD;
const MIN_Y = Math.min(...ys) - PAD;
const VIEW_W = Math.max(...xs) - MIN_X + PAD;
const VIEW_H = Math.max(...ys) - MIN_Y + PAD;

/** Where each branch name is written on the map. */
const LABEL_POS: Record<StarBranch, [number, number, 'start' | 'middle' | 'end']> = {
  core: [CX + 12, Math.min(...ys) + 3, 'start'],
  radiance: [MIN_X + 4, CY - 10, 'start'],
  prayer: [MIN_X + VIEW_W - 4, CY - 10, 'end'],
  burden: [CX + 12, Math.max(...ys) + 3, 'start'],
};

const BRANCH_COLOR: Record<StarBranch, string> = {
  core: '#c8d0e0',
  radiance: '#d8b45a',
  prayer: '#b8a888',
  burden: '#c0704a',
};

const BRANCH_LABEL: Record<StarBranch, string> = {
  core: 'Core',
  radiance: 'Radiance',
  prayer: 'Prayer',
  burden: 'Burden',
};

interface Props {
  state: GameState;
  onChange: (next: GameState) => void;
  onLight?: () => void;
}

export function ConstellationPanel({ state, onChange, onLight }: Props) {
  const [selected, setSelected] = useState<string>('core-first-light');
  const star = getStar(selected);
  const status = starStatus(state, selected);
  const statusOf = (id: string): StarStatus => starStatus(state, id);

  const light = () => {
    const next = lightStar(state, selected);
    if (next) {
      onChange(next);
      onLight?.();
    }
  };

  const corruption = BRANCH_CORRUPTION[star.branch];
  return (
    <div className="constellation">
      <svg viewBox={`${MIN_X} ${MIN_Y} ${VIEW_W} ${VIEW_H}`} className="star-map" role="img" aria-label="Constellation">
        {/* links */}
        {STARS.filter((s) => s.requires && POS.has(s.requires) && statusOf(s.id) !== 'hidden').map((s) => {
          const [x1, y1] = POS.get(s.requires!)!;
          const [x2, y2] = POS.get(s.id)!;
          const lit = statusOf(s.id) === 'lit';
          return (
            <line
              key={`l-${s.id}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={lit ? BRANCH_COLOR[s.branch] : '#3a3630'}
              strokeWidth={lit ? 1.6 : 1}
              strokeDasharray={lit ? undefined : '2 3'}
            />
          );
        })}
        {/* branch names */}
        {(['core', 'radiance', 'prayer', 'burden'] as const).map((b) => {
          const visible = STARS.some((st) => st.branch === b && statusOf(st.id) !== 'hidden');
          if (!visible) return null;
          const [x, y, anchor] = LABEL_POS[b];
          return (
            <text key={b} x={x} y={y} textAnchor={anchor} className="map-label" fill={BRANCH_COLOR[b]}>
              {BRANCH_LABEL[b]}
            </text>
          );
        })}
        {/* the Evening Star's glow behind the root star */}
        <circle cx={CX} cy={CY} r={14} className="map-evening-glow" />
        {/* stars */}
        {STARS.map((s) => {
          const st = statusOf(s.id);
          if (st === 'hidden') return null;
          const [x, y] = POS.get(s.id)!;
          const root = !s.requires;
          const r = s.kind === 'keystone' ? 7 : s.kind === 'notable' || root ? 5.5 : 4;
          const color = BRANCH_COLOR[s.branch];
          const active = s.kind === 'keystone' && state.activeKeystone === s.id;
          return (
            <g key={s.id} className={`map-star ${st} ${selected === s.id ? 'selected' : ''}`} onClick={() => setSelected(s.id)}>
              <circle cx={x} cy={y} r={r + 7} fill="transparent" />
              {st === 'lit' && <circle cx={x} cy={y} r={r + 4} fill={color} opacity={0.25} className="map-glow" />}
              {s.kind === 'keystone' ? (
                <polygon
                  points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`}
                  fill={st === 'lit' ? color : 'none'}
                  stroke={color}
                  strokeWidth={active ? 2.2 : 1.2}
                />
              ) : (
                <circle cx={x} cy={y} r={r} fill={st === 'lit' ? color : 'none'} stroke={color} strokeWidth={1.2} />
              )}
            </g>
          );
        })}
        {!STARS.some((s) => s.branch === 'burden' && statusOf(s.id) !== 'hidden') && (
          <text x={CX} y={CY + 44} textAnchor="middle" className="map-hint">
            Something is missing below…
          </text>
        )}
      </svg>

      <div className="star-detail">
        <div className="star-detail-head">
          <strong style={{ color: BRANCH_COLOR[star.branch] }}>{star.name}</strong>
          <span className="muted">
            {BRANCH_LABEL[star.branch]} · {star.kind}
          </span>
        </div>
        <div className="star-desc">{star.description}</div>
        <div className="star-actions">
          {status === 'lit' ? (
            star.kind === 'keystone' ? (
              <button onClick={() => onChange(setActiveKeystone(state, state.activeKeystone === star.id ? null : star.id))}>
                {state.activeKeystone === star.id ? 'Active · turn off' : 'Make active'}
              </button>
            ) : (
              <span className="muted">Lit</span>
            )
          ) : status === 'locked' ? (
            <span className="muted">Light the star before it first.</span>
          ) : (
            <button disabled={state.essence < star.cost} onClick={light}>
              Light · {star.cost} Essence
            </button>
          )}
          {corruption !== 0 && status !== 'lit' && (
            <span className={`star-moral ${corruption > 0 ? 'dark' : 'light'}`}>
              {corruption > 0 ? 'The Evening Star brightens.' : 'The Evening Star dims.'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
