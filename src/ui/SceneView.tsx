import { K, useKeys } from './keys';
import { storyWhen } from '../sim/story';
import { useEffect, useRef, useState } from 'react';
import { preloadVoices, sfx, speak, stopVoice } from './audio';
import { displayName, getLine, type ChoiceOption, type Scene, type SceneStep } from './lines';
import { StoryBackdrop } from './StoryBackdrop';

const LINE_GAP_MS = 700;
const MIN_TEXT_MS = 2500;
const MS_PER_CHAR = 45;

interface Props {
  scene: Scene;
  seenScenes: string[];
  /** Evening Star level, for steps that depend on corruption. */
  starLevel?: number;
  /** What Aren chose earlier (by scene), for steps that remember it. */
  choices?: Record<string, string>;
  onChoice?: (option: ChoiceOption) => void;
  onDone: () => void;
}

/** A dim star is level 0-1, a bright one 3-4; level 2 plays neither variant. */
function applies(step: SceneStep, starLevel: number, seenScenes: string[], choices: Record<string, string>): boolean {
  if (step.when === 'lowStar') return starLevel <= 1;
  if (step.when === 'highStar') return starLevel >= 3;
  // what Aren has lived through and what he chose (see sim/story.ts)
  return storyWhen({ seenScenes, choices }, step.when);
}

/**
 * Plays a story scene step by step: a title card first (its button also unlocks
 * browser audio), then voiced lines, sound cues and narration. Steps advance on
 * their own when "Auto" is on; Next and Skip are always available.
 */
/**
 * The backdrop counts steps in the scene as written; the player sees a filtered
 * list (unticked lines and variants removed, chosen answers spliced in). Map the
 * current step back to the latest written step at or before it.
 */
function originalIndex(scene: Scene, steps: SceneStep[], index: number): number {
  for (let i = index; i >= 0; i--) {
    const j = scene.steps.indexOf(steps[i]);
    if (j >= 0) return j;
  }
  return index < 0 ? -1 : 0;
}

export function SceneView({ scene, seenScenes, choices = {}, starLevel = 0, onChoice, onDone }: Props) {
  const [index, setIndex] = useState(-1);
  // a scene seen for the first time waits for the player (Next); a replay plays on its own
  const [auto, setAuto] = useState(() => seenScenes.includes(scene.id));
  const token = useRef(0);
  // steps for this playthrough: variants filtered, chosen answers spliced in
  const [steps, setSteps] = useState<SceneStep[]>(() =>
    scene.steps.filter((s) => applies(s, starLevel, seenScenes, choices) && (!s.line || getLine(s.line) || s.text || s.sfx)),
  );

  const step = index >= 0 ? steps[index] : null;
  const line = step?.line ? getLine(step.line) : undefined;

  const next = () => {
    stopVoice();
    if (index + 1 >= steps.length) onDone();
    else setIndex(index + 1);
  };

  /** Skipping never skips a decision: it jumps to the next choice, or ends the scene. */
  const skip = () => {
    stopVoice();
    const nextChoice = steps.findIndex((s, i) => i > index && s.choice);
    if (nextChoice >= 0) setIndex(nextChoice);
    else onDone();
  };

  const choose = (option: ChoiceOption) => {
    onChoice?.(option);
    const follow: SceneStep[] = [
      ...[option.line, ...(option.then ?? [])].filter((id): id is string => !!id && !!getLine(id)).map((id) => ({ line: id })),
      ...(option.thenText ? [{ text: option.thenText }] : []),
    ];
    setSteps((all) => [...all.slice(0, index + 1), ...follow, ...all.slice(index + 1)]);
    setIndex(index + 1);
  };

  useEffect(() => {
    if (!step) return;
    if (step.choice) return; // the scene waits for Aren's answer
    const mine = ++token.current;
    const advance = () => {
      if (token.current === mine && auto) next();
    };
    if (step.sfx) sfx(step.sfx, 0.7);

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (line && !line.silent) {
      const started = Date.now();
      void speak(line.id).then(() => {
        // A missing or muted line still stays on screen long enough to read.
        const minimum = Math.max(MIN_TEXT_MS, line.text.length * MS_PER_CHAR);
        const wait = Math.max(LINE_GAP_MS, minimum - (Date.now() - started));
        timer = setTimeout(advance, wait);
      });
    } else {
      const text = step.text ?? line?.direction ?? '';
      timer = setTimeout(advance, Math.max(MIN_TEXT_MS, text.length * MS_PER_CHAR) + (step.sfx ? 1200 : 0));
    }
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, auto]);

  useEffect(() => () => stopVoice(), []);
  // fetch every line of the scene now, so each one starts on its cue
  useEffect(() => {
    preloadVoices(steps.map((st) => st.line), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keys: Space/Enter go on, 1-9 answer, Esc skips (never past a decision)
  const goOn = () => (index < 0 ? setIndex(0) : !step?.choice && next());
  const answer = (i: number) => () => step?.choice?.[i] && choose(step.choice[i]);
  useKeys({
    Space: goOn,
    Enter: goOn,
    Escape: () => index >= 0 && skip(),
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [String(n), answer(n - 1)])),
  });

  return (
    <div className="scene">
      <div className="scene-box">
        <StoryBackdrop scene={scene} step={originalIndex(scene, steps, index)} />
        {index < 0 ? (
          <div className="scene-title">
            <h2>{scene.title}</h2>
            <button onClick={() => setIndex(0)}>
              Begin <K k="Space" />
            </button>
          </div>
        ) : (
          <>
            <div className="scene-step" key={index}>
              {step?.text && <p className="scene-narration">{step.text}</p>}
              {line && !line.silent && (
                <p className="scene-line">
                  {displayName(line.speaker, seenScenes) && (
                    <span className={`speaker speaker-${line.speaker.toLowerCase()}`}>
                      {displayName(line.speaker, seenScenes)}
                    </span>
                  )}
                  {line.text}
                </p>
              )}
              {line?.silent && <p className="scene-narration">{line.direction}</p>}
              {step?.choice && (
                <div className="scene-choices">
                  {step.choice.map((o, i) => {
                    const l = o.line ? getLine(o.line) : undefined;
                    const label = l ? `"${l.text}"` : o.label ?? '...';
                    return (
                      <button key={i} className="scene-choice" onClick={() => choose(o)}>
                        <K k={String(i + 1)} /> {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="scene-controls">
              <span className="muted">
                {index + 1} / {steps.length}
              </span>
              <label>
                <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto
              </label>
              <button onClick={next} disabled={!!step?.choice}>
                Next <K k="Space" />
              </button>
              <button className="link" onClick={skip}>
                Skip <K k="Esc" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
