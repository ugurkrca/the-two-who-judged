import { useEffect, useRef, useState } from 'react';
import { ZONES, getPerk, getZone } from '../sim/content';
import {
  choosePerk,
  fightNextStage,
  finishExpedition,
  heroStats,
  isZoneUnlocked,
  startExpedition,
} from '../sim/expedition';
import { idleRatePerHour, type OfflineGains } from '../sim/idle';
import { META_UPGRADES, buyUpgrade, upgradeCost } from '../sim/meta';
import { newGame } from '../sim/state';
import { starLevel, starText } from '../sim/star';
import type { Expedition, GameState, Perk } from '../sim/types';
import { clearSave, loadGame, saveGame } from './storage';

const AUTO_FIGHT_MS = 900;
const SOURCE_LABEL: Record<Perk['source'], string> = {
  vael: 'Gift of the Envoy',
  gods: 'Forgotten gods',
  haros: 'From the Well',
};

export function App() {
  const [initial] = useState(() => loadGame(Date.now()));
  const [state, setState] = useState<GameState>(initial.state);
  const [offline, setOffline] = useState<OfflineGains | null>(initial.offline);
  const [expedition, setExpedition] = useState<Expedition | null>(null);
  const [auto, setAuto] = useState(false);
  const [debug, setDebug] = useState(false);
  const [lastReward, setLastReward] = useState<string | null>(null);

  // Online idle: Aren patrols cleared zones while the game is open.
  useEffect(() => {
    const id = setInterval(() => {
      setState((s) => ({ ...s, essence: s.essence + idleRatePerHour(s) / 3600, lastSeen: Date.now() }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => saveGame(state), [state]);

  // Auto-fight advances stages, but perk choices always wait for the player.
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    if (!auto || expedition?.status !== 'ready') return;
    const id = setTimeout(() => setExpedition((e) => (e ? fightNextStage(stateRef.current, e) : e)), AUTO_FIGHT_MS);
    return () => clearTimeout(id);
  }, [auto, expedition]);

  const setOut = (zoneId: string) => {
    setLastReward(null);
    setExpedition(startExpedition(state, zoneId, Math.floor(Math.random() * 2 ** 32)));
  };

  const returnHome = () => {
    if (!expedition) return;
    const outcome = finishExpedition(state, expedition, Date.now());
    setState(outcome.state);
    setLastReward(`${expedition.status === 'won' ? 'Victory' : 'Defeat'}: +${outcome.essence} Essence`);
    setExpedition(null);
  };

  const resetGame = () => {
    if (!confirm('Erase all progress?')) return;
    clearSave();
    setState(newGame(Date.now()));
    setExpedition(null);
    setOffline(null);
  };

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>The Two Who Judged</h1>
          <p className="subtitle">Text prototype v0.1</p>
        </div>
        <div className="resources">
          <span className="essence">{Math.floor(state.essence)} Essence</span>
          <span className="rate">+{idleRatePerHour(state)}/h idle</span>
        </div>
      </header>

      <EveningStar corruption={state.corruption} debug={debug} />

      {offline && (
        <div className="banner" onClick={() => setOffline(null)}>
          While you were away, Aren patrolled for {formatDuration(offline.elapsedMs)}
          {offline.capped ? ' (capped at 8h)' : ''} and gathered {Math.floor(offline.essence)} Essence.
        </div>
      )}
      {lastReward && <div className="banner">{lastReward}</div>}

      {expedition ? (
        <ExpeditionView
          state={state}
          exp={expedition}
          auto={auto}
          onAuto={setAuto}
          onFight={() => setExpedition(fightNextStage(state, expedition))}
          onChoose={(id) => setExpedition(choosePerk(expedition, id))}
          onReturn={returnHome}
        />
      ) : (
        <div className="columns">
          <section className="panel">
            <h2>Expeditions</h2>
            {ZONES.map((zone) => {
              const unlocked = isZoneUnlocked(state, zone);
              const cleared = state.clearedZones.includes(zone.id);
              return (
                <div key={zone.id} className={`zone ${unlocked ? '' : 'locked'}`}>
                  <div className="zone-head">
                    <strong>{zone.name}</strong>
                    <span className="muted">
                      Act {zone.act} · {zone.stages.length} stages{cleared ? ' · cleared' : ''}
                    </span>
                  </div>
                  <p className="muted">{unlocked ? zone.description : 'Locked.'}</p>
                  <button disabled={!unlocked} onClick={() => setOut(zone.id)}>
                    Set out
                  </button>
                </div>
              );
            })}
          </section>

          <section className="panel">
            <h2>Meta progression</h2>
            {META_UPGRADES.map((u) => {
              const level = state.metaLevels[u.id] ?? 0;
              const cost = upgradeCost(u, level);
              return (
                <div key={u.id} className="upgrade">
                  <div>
                    <strong>{u.name}</strong> <span className="muted">Lv {level}</span>
                    <div className="muted">{u.description}</div>
                  </div>
                  <button
                    disabled={state.essence < cost}
                    onClick={() => setState((s) => buyUpgrade(s, u.id) ?? s)}
                  >
                    {cost}
                  </button>
                </div>
              );
            })}
            <StatsBlock state={state} perkIds={[]} />
          </section>
        </div>
      )}

      <footer className="footer">
        <label>
          <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} /> Debug
        </label>
        <button className="link" onClick={resetGame}>
          Reset save
        </button>
      </footer>
    </div>
  );
}

function EveningStar({ corruption, debug }: { corruption: number; debug: boolean }) {
  const level = starLevel(corruption);
  return (
    <div className="star-row">
      <span className={`star star-${level}`}>✦</span>
      <span className="muted">{starText(corruption)}</span>
      {debug && <span className="debug">corruption {corruption}</span>}
    </div>
  );
}

interface ExpeditionViewProps {
  state: GameState;
  exp: Expedition;
  auto: boolean;
  onAuto: (on: boolean) => void;
  onFight: () => void;
  onChoose: (perkId: string) => void;
  onReturn: () => void;
}

function ExpeditionView({ state, exp, auto, onAuto, onFight, onChoose, onReturn }: ExpeditionViewProps) {
  const zone = getZone(exp.zoneId);
  const stats = heroStats(state, exp.perkIds);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [exp.log.length]);

  const stage = Math.min(exp.stageIndex + 1, zone.stages.length);
  return (
    <div className="columns">
      <section className="panel">
        <h2>
          {zone.name} <span className="muted">stage {stage}/{zone.stages.length}</span>
        </h2>
        <HpBar hp={exp.heroHp} max={stats.maxHp} />
        <div className="log" ref={logRef}>
          {exp.log.map((line, i) => (
            <div key={i} className={line.startsWith('  "') ? 'log-quote' : line.startsWith('--') ? 'log-stage' : ''}>
              {line}
            </div>
          ))}
        </div>

        {exp.status === 'ready' && (
          <div className="actions">
            <button onClick={onFight}>Fight next stage</button>
            <label>
              <input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} /> Auto
            </label>
          </div>
        )}
        {(exp.status === 'won' || exp.status === 'lost') && (
          <div className="actions">
            <button onClick={onReturn}>Return to Myrrhane</button>
          </div>
        )}
      </section>

      <section className="panel">
        {exp.status === 'choosing' ? (
          <>
            <h2>Choose a gift</h2>
            {exp.offer.map((id) => (
              <PerkCard key={id} perk={getPerk(id)} onPick={() => onChoose(id)} />
            ))}
          </>
        ) : (
          <>
            <h2>Gifts accepted</h2>
            {exp.perkIds.length === 0 && <p className="muted">None yet.</p>}
            {exp.perkIds.map((id) => (
              <PerkCard key={id} perk={getPerk(id)} />
            ))}
          </>
        )}
        <StatsBlock state={state} perkIds={exp.perkIds} />
      </section>
    </div>
  );
}

function PerkCard({ perk, onPick }: { perk: Perk; onPick?: () => void }) {
  return (
    <div className={`perk perk-${perk.source} ${onPick ? 'pickable' : ''}`} onClick={onPick}>
      <div className="perk-head">
        <strong>{perk.name}</strong>
        <span className="muted">{SOURCE_LABEL[perk.source]}</span>
      </div>
      <div>{perk.description}</div>
      <div className="flavor">"{perk.flavor}"</div>
      {perk.warning && <div className="warning">{perk.warning}</div>}
    </div>
  );
}

function HpBar({ hp, max }: { hp: number; max: number }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  return (
    <div className="hp">
      <div className="hp-fill" style={{ width: `${pct}%` }} />
      <span className="hp-text">
        {hp} / {max} HP
      </span>
    </div>
  );
}

function StatsBlock({ state, perkIds }: { state: GameState; perkIds: string[] }) {
  const s = heroStats(state, perkIds);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="stats">
      <h3>Aren</h3>
      <div>Max HP {s.maxHp}</div>
      <div>Damage {s.damage.toFixed(1)}</div>
      <div>
        Crit {pct(s.critChance)} × {s.critMultiplier.toFixed(2)}
      </div>
      <div>Damage reduction {pct(s.damageReduction)}</div>
      {s.healOnKill > 0 && <div>Heal on kill {pct(s.healOnKill)}</div>}
      {s.damageVsSilence > 0 && <div>Vs. Silence +{pct(s.damageVsSilence)}</div>}
      {s.executeThreshold > 0 && <div>Judges below {pct(s.executeThreshold)} HP</div>}
    </div>
  );
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
