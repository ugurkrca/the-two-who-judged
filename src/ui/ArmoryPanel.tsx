import {
  ARMORS,
  REENGRAVE_COST,
  TEMPER_ARMOR,
  TEMPER_HP,
  TEMPER_MAX,
  equipArmor,
  forgeArmor,
  isArmorOffered,
  temperArmor,
  temperCost,
} from '../sim/armory';
import type { Armor, GameState } from '../sim/types';

/** Hints for armors the smith cannot make yet. */
const LOCKED_HINT: Record<string, string> = {
  'gilded-mail': 'Someone will bring him gold soon enough.',
  'temple-bronze': 'The temple bells are still hanging. For now.',
  'penitents-links': 'He needs metal that has carried a weight. Far to the east, perhaps.',
};

interface Props {
  state: GameState;
  smithName: string;
  onForge: (next: GameState, firstTime: boolean) => void;
  onEquip: (next: GameState) => void;
  onTemper: (next: GameState) => void;
  onTalk: () => void;
  onClose: () => void;
}

function corruptionNote(a: Armor) {
  if (a.corruptionPerExpedition > 0) return <span className="star-moral dark">The Evening Star brightens while it is worn.</span>;
  if (a.corruptionPerExpedition < 0) return <span className="star-moral light">The Evening Star dims while it is worn.</span>;
  return null;
}

/** Brennos hardens a forged armor, level by level, for ever more Essence. */
function TemperRow({ level, next, onTemper }: { level: number; next: GameState | null; onTemper: (s: GameState) => void }) {
  const maxed = level >= TEMPER_MAX;
  return (
    <div className="temper">
      <span className="temper-pips">
        {Array.from({ length: TEMPER_MAX }, (_, i) => (
          <span key={i} className={i < level ? 'on' : ''} />
        ))}
      </span>
      <span className="muted">
        Tempered {level}/{TEMPER_MAX}
        {level > 0 ? ` · +${TEMPER_HP * level} Max HP, +${TEMPER_ARMOR * level} Armor` : ''}
      </span>
      {!maxed && (
        <button disabled={!next} onClick={() => next && onTemper(next)}>
          Temper · {temperCost(level)}
        </button>
      )}
    </div>
  );
}

/** The smith's forge: armors unlock with the story; each is forged with one of two engravings. */
export function ArmoryPanel({ state, smithName, onForge, onEquip, onTemper, onTalk, onClose }: Props) {
  return (
    <div className="codex-backdrop" onClick={onClose}>
      <div className="codex armory" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <h2>{smithName}'s Forge</h2>
          <span>
            <button className="link" onClick={onTalk}>
              Talk
            </button>{' '}
            <button className="link" onClick={onClose}>
              Close
            </button>
          </span>
        </div>
        <div className="muted armory-essence">{Math.floor(state.essence)} Essence</div>
        {state.siege.burned.includes('forge') && (
          <div className="star-moral dark forge-cold">The forge is cold. Rebuild it under Defenses before Brennos can work again.</div>
        )}
        {ARMORS.map((a) => {
          const offered = isArmorOffered(state, a.id);
          const forged = state.armory.forged[a.id];
          const worn = state.armory.equipped === a.id;
          if (!offered) {
            return (
              <div key={a.id} className="armor locked">
                <strong>???</strong>
                <span className="muted">{LOCKED_HINT[a.id] ?? 'Not yet.'}</span>
              </div>
            );
          }
          return (
            <div key={a.id} className={`armor ${worn ? 'worn' : ''}`}>
              <div className="armor-head">
                <strong>{a.name}</strong>
                {forged ? (
                  <button onClick={() => onEquip(equipArmor(state, worn ? null : a.id))}>{worn ? 'Take off' : 'Wear'}</button>
                ) : (
                  <span className="muted">{a.cost} Essence to forge</span>
                )}
              </div>
              <div className="armor-desc">
                {a.description} {a.effects.map((e) => `${e.value > 0 ? '+' : ''}${e.value} ${e.stat === 'maxHp' ? 'Max HP' : 'Armor'}`).join(', ')}.
              </div>
              <div className="flavor">"{a.flavor}"</div>
              {corruptionNote(a)}
              {forged && (
                <TemperRow
                  level={state.armory.tempers[a.id] ?? 0}
                  next={temperArmor(state, a.id)}
                  onTemper={onTemper}
                />
              )}
              <div className="engravings">
                {a.variants.map((v) => {
                  const chosen = forged === v.id;
                  const cost = forged ? REENGRAVE_COST : a.cost;
                  const next = chosen ? null : forgeArmor(state, a.id, v.id);
                  return (
                    <button
                      key={v.id}
                      className={`engraving ${chosen ? 'chosen' : ''}`}
                      disabled={chosen || !next}
                      onClick={() => next && onForge(next, !forged)}
                    >
                      <strong>{v.name}</strong>
                      <span>{v.description}</span>
                      {!chosen && <em>{forged ? `Re-engrave · ${cost}` : `Forge · ${cost}`}</em>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
