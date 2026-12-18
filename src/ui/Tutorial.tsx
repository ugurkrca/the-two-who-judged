import { useEffect, useState } from 'react';
import { getLine } from './lines';

/**
 * Nan's tutorial: a few short steps, each pointing at one part of the screen
 * (an element marked data-tut="..."). Shown in groups the first time each
 * situation comes up; the group is then remembered in the save.
 */
export type TutorialGroup = 'hub' | 'camp' | 'silence' | 'fight' | 'turn' | 'line' | 'gift';

interface Step {
  line: string;
  /** data-tut of the element to point at; none for a step in the middle. */
  target?: string;
}

export const TUTORIAL: Record<TutorialGroup, Step[]> = {
  hub: [
    { line: 'tut.hub.01' },
    { line: 'tut.hub.06', target: 'zones' },
    { line: 'tut.hub.03', target: 'constellation' },
    { line: 'tut.hub.04', target: 'hub' },
    { line: 'tut.hub.05', target: 'codex' },
  ],
  camp: [
    { line: 'tut.camp.01', target: 'hub' },
    { line: 'tut.camp.02', target: 'companions' },
  ],
  silence: [{ line: 'tut.sil.01', target: 'silence' }],
  fight: [{ line: 'tut.fight.04', target: 'fight' }],
  turn: [
    { line: 'tut.turn.04', target: 'foes' },
    { line: 'tut.turn.05', target: 'ability' },
    { line: 'tut.turn.03', target: 'resolve' },
  ],
  // line fights (the game's fights now): the board, the two moves, the hand
  line: [
    { line: 'tut.line.01', target: 'foes' },
    { line: 'tut.line.02', target: 'ability' },
    { line: 'tut.line.03', target: 'foes' },
    { line: 'tut.turn.03', target: 'resolve' },
  ],
  gift: [{ line: 'tut.gift.01', target: 'gifts' }],
};

interface Props {
  group: TutorialGroup;
  /** Plays a voiced line. */
  say: (lineId: string) => void;
  onDone: () => void;
  onSkip: () => void;
}

export function Tutorial({ group, say, onDone, onSkip }: Props) {
  const steps = TUTORIAL[group];
  const [i, setI] = useState(0);
  const step = steps[i];
  const [rect, setRect] = useState<DOMRect | null>(null);

  // follow the target as the layout settles
  useEffect(() => {
    const find = () => {
      const el = step.target ? document.querySelector(`[data-tut="${step.target}"]`) : null;
      setRect(el ? el.getBoundingClientRect() : null);
    };
    find();
    const timer = setInterval(find, 250);
    window.addEventListener('resize', find);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', find);
    };
  }, [step.target]);

  useEffect(() => {
    say(step.line);
    // say is stable enough for this; replaying a line on re-render would be worse
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.line]);

  const next = () => (i + 1 < steps.length ? setI(i + 1) : onDone());
  const text = getLine(step.line)?.text ?? '';
  const pad = 6;
  // keep the card away from what it points at: below it, or above if there is no room
  const below = rect ? rect.bottom + 150 < window.innerHeight : true;
  const cardStyle = rect
    ? {
        left: Math.min(Math.max(12, rect.left), window.innerWidth - 392),
        top: below ? rect.bottom + 14 : undefined,
        bottom: below ? undefined : window.innerHeight - rect.top + 14,
      }
    : { left: '50%', top: '42%', transform: 'translate(-50%, -50%)' };

  return (
    <div className="tutorial">
      {rect ? (
        <div
          className="tutorial-hole"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        />
      ) : (
        <div className="tutorial-dim" />
      )}
      <div className="tutorial-card" style={cardStyle}>
        <span className="speaker speaker-nine">Nan</span>
        <p>{text}</p>
        <div className="tutorial-actions">
          <button className="link" onClick={onSkip}>
            Skip tutorial
          </button>
          <span className="muted">
            {i + 1}/{steps.length}
          </span>
          <button onClick={next}>{i + 1 < steps.length ? 'Next' : 'Got it'}</button>
        </div>
      </div>
    </div>
  );
}
