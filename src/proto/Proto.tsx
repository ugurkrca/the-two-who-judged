import { useEffect, useRef, useState } from 'react';
import { CARDS, FOES, PLAYS, WAVES, canPlay, endTurn, intentOf, newRun, play, type State } from './rules';
import './proto.css';

const clone = (s: State): State => structuredClone(s);

/** The prototype fight: plain boxes, no art. Measures how long each turn takes to decide. */
export function Proto() {
  const [s, setS] = useState<State>(() => newRun());
  const [picked, setPicked] = useState<number | null>(null);
  /** Seconds spent on each finished turn: the playtest's one number. */
  const [thinks, setThinks] = useState<number[]>([]);
  const turnStart = useRef(performance.now());

  const needsTarget = picked !== null && CARDS[s.hand[picked]]?.target === 'foe';

  const use = (i: number, rank?: number) => {
    const next = clone(s);
    play(next, i, rank);
    setS(next);
    setPicked(null);
  };
  const pickCard = (i: number) => {
    if (s.over || s.playsLeft <= 0) return;
    if (CARDS[s.hand[i]].target === 'foe') setPicked(picked === i ? null : i);
    else if (canPlay(s, i)) use(i);
  };
  const finishTurn = () => {
    if (s.over) return;
    const next = clone(s);
    endTurn(next);
    setThinks((t) => [...t, (performance.now() - turnStart.current) / 1000]);
    turnStart.current = performance.now();
    setS(next);
    setPicked(null);
  };
  const restart = () => {
    setS(newRun());
    setThinks([]);
    setPicked(null);
    turnStart.current = performance.now();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '3') pickCard(Number(e.key) - 1);
      else if (e.key === 'e' || e.key === 'E') finishTurn();
      else if (e.key === 'Escape') setPicked(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const avg = thinks.length ? thinks.reduce((a, b) => a + b, 0) / thinks.length : 0;
  const summary = `${s.over === 'won' ? 'Won' : 'Lost'} on wave ${s.wave + 1}/${WAVES.length}, ${thinks.length} turns, ${avg.toFixed(1)}s per turn on average, longest ${Math.max(0, ...thinks).toFixed(1)}s.`;

  return (
    <main className="proto">
      <header>
        <h1>Line prototype</h1>
        <p>
          Wave {s.wave + 1}/{WAVES.length} · turn {s.turns} · plays left {s.playsLeft}/{PLAYS}
        </p>
      </header>

      <section className="field">
        <div className="aren">
          <strong>Aren</strong>
          <Bar hp={s.hp} max={s.maxHp} />
          {s.block > 0 && <span className="block">Block {s.block}</span>}
        </div>
        <ol className="line">
          {s.line.map((f, rank) => {
            const it = intentOf(s, rank);
            const targetable = needsTarget && canPlay(s, picked!, rank);
            return (
              <li key={f.id}>
                <button
                  className={`foe${targetable ? ' targetable' : ''}`}
                  disabled={!targetable}
                  onClick={() => targetable && use(picked!, rank)}
                  title={FOES[f.kind].rule}
                >
                  <span className="rank">{rank === 0 ? 'Front' : `Rank ${rank + 1}`}</span>
                  <strong>{FOES[f.kind].name}</strong>
                  <Bar hp={f.hp} max={f.max} />
                  <span className={`intent ${it.hits ?? 'none'}`}>{it.text}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {s.over ? (
        <section className="over">
          <h2>{s.over === 'won' ? 'The road is clear' : 'Aren falls'}</h2>
          <p>{summary}</p>
          <p className="hint">Send this line to the developer, with one sentence on how it felt.</p>
          <button onClick={restart}>Again</button>
        </section>
      ) : (
        <section className="hand">
          {s.hand.map((c, i) => (
            <button key={`${c}-${i}`} className={`card${picked === i ? ' picked' : ''}`} disabled={s.playsLeft <= 0} onClick={() => pickCard(i)}>
              <span className="key">{i + 1}</span>
              <strong>{CARDS[c].name}</strong>
              <span>{CARDS[c].text}</span>
            </button>
          ))}
          <button className="end" onClick={finishTurn}>
            End turn <span className="key">E</span>
          </button>
        </section>
      )}
      {needsTarget && <p className="hint">Choose a foe for {CARDS[s.hand[picked!]].name}. Esc to cancel.</p>}

      <details>
        <summary>How foes behave</summary>
        <ul>
          {Object.values(FOES).map((f) => (
            <li key={f.name}>
              <strong>{f.name}:</strong> {f.rule}
            </li>
          ))}
        </ul>
        <p>Each turn: draw 3, play up to 2. Intents update live as you move foes. Only the front foe reaches Aren in melee.</p>
      </details>

      <ol className="log">
        {s.log.slice(-8).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
    </main>
  );
}

function Bar({ hp, max }: { hp: number; max: number }) {
  return (
    <span className="bar" role="meter" aria-valuenow={Math.max(0, hp)} aria-valuemax={max} aria-label="Health">
      <span style={{ width: `${Math.max(0, (hp / max) * 100)}%` }} />
      <em>
        {Math.max(0, hp)}/{max}
      </em>
    </span>
  );
}
