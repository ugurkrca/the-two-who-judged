import { MERCS, MERC_MAX_LEVEL, hireMerc, isMercAvailable, setActiveMerc, trainCost, trainMerc } from '../sim/mercs';
import type { GameState } from '../sim/types';

interface Props {
  state: GameState;
  onChange: (next: GameState, kind: 'hire' | 'train' | 'pick') => void;
  onClose: () => void;
}

/** Companions: hired once and for good, one at Aren's side, trained with Essence. */
export function MercsPanel({ state, onChange, onClose }: Props) {
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex armory" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>Companions</h2>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="muted armory-essence">
          {Math.floor(state.essence)} Essence · One companion walks with Aren, on expeditions and on the walls.
        </div>
        {MERCS.map((m) => {
          if (!isMercAvailable(state, m)) {
            return (
              <div key={m.id} className="armor locked">
                <strong>???</strong>
                <span className="muted">Someone Aren has not met yet.</span>
              </div>
            );
          }
          const owned = state.mercs.owned.includes(m.id);
          const active = state.mercs.active === m.id;
          const level = state.mercs.levels[m.id] ?? 0;
          const hire = owned ? null : hireMerc(state, m.id);
          const train = owned ? trainMerc(state, m.id) : null;
          return (
            <div key={m.id} className={`armor ${active ? 'worn' : ''}`}>
              <div className="armor-head">
                <span>
                  <strong>{m.name}</strong> <span className="muted">· {m.role}</span>
                </span>
                {owned ? (
                  <button onClick={() => onChange(setActiveMerc(state, active ? null : m.id), 'pick')}>
                    {active ? 'Send home' : 'Bring along'}
                  </button>
                ) : (
                  <button disabled={!hire} onClick={() => hire && onChange(hire, 'hire')}>
                    Hire · {m.cost}
                  </button>
                )}
              </div>
              <div className="armor-desc">
                {m.description} Strikes for {(m.attack + m.perLevel * level).toFixed(1)} each round{m.pierce ? ', ignoring armor' : ''}.
              </div>
              <div className="perk-drawback">Cost: {m.drawback}</div>
              <div className="flavor">{m.flavor}</div>
              {owned && (
                <div className="temper">
                  <span className="temper-pips">
                    {Array.from({ length: MERC_MAX_LEVEL }, (_, i) => (
                      <span key={i} className={i < level ? 'on' : ''} />
                    ))}
                  </span>
                  <span className="muted">
                    Trained {level}/{MERC_MAX_LEVEL} · +{m.perLevel} damage per level
                  </span>
                  {level < MERC_MAX_LEVEL && (
                    <button disabled={!train} onClick={() => train && onChange(train, 'train')}>
                      Train · {trainCost(m, level)}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
