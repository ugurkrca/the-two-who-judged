import { useEffect } from 'react';
import { ACHIEVEMENTS, getAchievement } from '../sim/achievements';
import type { GameState } from '../sim/types';
import { ICONS } from './icons';

function Icon({ id }: { id: string }) {
  const paths = ICONS[id];
  return (
    <svg viewBox="0 0 512 512" className="ach-icon" aria-hidden="true">
      {(paths ?? []).map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/** Every achievement: earned ones lit, the rest dim; secret ones stay hidden until earned. */
export function AchievementsPanel({ state, onClose }: { state: GameState; onClose: () => void }) {
  const earned = new Set(state.achievements);
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex achievements" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>
            Achievements{' '}
            <span className="muted">
              · {earned.size}/{ACHIEVEMENTS.length}
            </span>
          </h2>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="ach-progress">
          <span style={{ width: `${(earned.size / ACHIEVEMENTS.length) * 100}%` }} />
        </div>
        <div className="ach-grid">
          {ACHIEVEMENTS.map((a) => {
            const got = earned.has(a.id);
            const hidden = a.secret && !got;
            return (
              <div key={a.id} className={`ach ${got ? 'got' : ''}`}>
                <Icon id={hidden ? 'ach-dim-star' : a.icon} />
                <div>
                  <strong>{hidden ? 'Hidden achievement' : a.name}</strong>
                  <span>{hidden ? 'Keep going.' : a.description}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface Toast {
  id: string;
  key: number;
}

/** Steam-style popups in the corner; each fades away on its own. */
export function AchievementToasts({ toasts, onDone }: { toasts: Toast[]; onDone: (key: number) => void }) {
  return (
    <div className="ach-toasts">
      {toasts.map((t) => (
        <ToastCard key={t.key} toast={t} onDone={onDone} />
      ))}
    </div>
  );
}

function ToastCard({ toast, onDone }: { toast: Toast; onDone: (key: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDone(toast.key), 5200);
    return () => clearTimeout(timer);
  }, [toast.key, onDone]);
  const a = getAchievement(toast.id);
  return (
    <div className="ach-toast" onClick={() => onDone(toast.key)}>
      <Icon id={a.icon} />
      <div>
        <span className="ach-toast-label">Achievement unlocked</span>
        <strong>{a.name}</strong>
        <span className="ach-toast-desc">{a.description}</span>
      </div>
    </div>
  );
}
