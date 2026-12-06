import {
  DEFENSES,
  DISTRICTS,
  DISTRICT_NAME,
  DISTRICT_PENALTY,
  SIEGE_EVERY,
  buildDefense,
  defenseCost,
  isDefenseOpen,
  repairCost,
  repairDistrict,
} from '../sim/siege';
import type { GameState } from '../sim/types';

interface Props {
  state: GameState;
  onChange: (next: GameState, kind: 'build' | 'repair') => void;
  onClose: () => void;
}

/** Myrrhane's walls: defenses that fight in sieges, and districts to rebuild. */
export function DefensesPanel({ state, onChange, onClose }: Props) {
  const ruined = state.seenScenes.includes('a2-catastrophe');
  const until = Math.max(0, SIEGE_EVERY - state.siege.sinceLast);
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex armory" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>{ruined ? 'The Ruins of Myrrhane' : "Myrrhane's Defenses"}</h2>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="muted armory-essence">
          {Math.floor(state.essence)} Essence ·{' '}
          {until === 0 ? 'The Silence is at the walls.' : `The Silence comes again in ${until} expedition${until > 1 ? 's' : ''}.`}
        </div>

        {state.siege.burned.length > 0 && (
          <div className="districts">
            <h3>{ruined ? 'Rebuild the city' : 'Burned districts'}</h3>
            {DISTRICTS.filter((d) => state.siege.burned.includes(d)).map((d) => {
              const next = repairDistrict(state, d);
              return (
                <div key={d} className="district">
                  <div>
                    <strong>{DISTRICT_NAME[d]}</strong>
                    <div className="star-moral dark">{DISTRICT_PENALTY[d]}</div>
                  </div>
                  <button disabled={!next} onClick={() => next && onChange(next, 'repair')}>
                    Rebuild · {repairCost(state)}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <h3>Defenses</h3>
        <p className="muted defenses-note">They fight beside Aren only when Myrrhane itself is besieged.</p>
        {DEFENSES.map((d) => {
          const open = isDefenseOpen(state, d);
          const level = state.defenses[d.id] ?? 0;
          const next = open ? buildDefense(state, d.id) : null;
          if (!open) {
            return (
              <div key={d.id} className="armor locked">
                <strong>???</strong>
                <span className="muted">Allies you have not yet made.</span>
              </div>
            );
          }
          return (
            <div key={d.id} className="armor">
              <div className="armor-head">
                <strong>{d.name}</strong>
                {level < d.maxLevel ? (
                  <button disabled={!next} onClick={() => next && onChange(next, 'build')}>
                    {level ? 'Improve' : 'Build'} · {defenseCost(d, level)}
                  </button>
                ) : (
                  <span className="muted">Finished</span>
                )}
              </div>
              <div className="armor-desc">{d.description}</div>
              <div className="flavor">{d.flavor}</div>
              <div className="temper">
                <span className="temper-pips">
                  {Array.from({ length: d.maxLevel }, (_, i) => (
                    <span key={i} className={i < level ? 'on' : ''} />
                  ))}
                </span>
                <span className="muted">
                  Level {level}/{d.maxLevel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
