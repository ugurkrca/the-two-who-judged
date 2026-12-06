import { useEffect, useRef, useState } from 'react';
import { sfx, speak, stopVoice } from './audio';
import { displayName, getLine, type Scene } from './lines';
import { StoryBackdrop } from './StoryBackdrop';

const LINE_GAP_MS = 700;
const MIN_TEXT_MS = 2500;
const MS_PER_CHAR = 45;

interface Props {
  scene: Scene;
  seenScenes: string[];
  onDone: () => void;
}

/**
 * Plays a story scene step by step: a title card first (its button also unlocks
 * browser audio), then voiced lines, sound cues and narration. Steps advance on
 * their own when "Auto" is on; Next and Skip are always available.
 */
export function SceneView({ scene, seenScenes, onDone }: Props) {
  const [index, setIndex] = useState(-1);
  const [auto, setAuto] = useState(true);
  const token = useRef(0);

  const step = index >= 0 ? scene.steps[index] : null;
  const line = step?.line ? getLine(step.line) : undefined;

  const next = () => {
    stopVoice();
    if (index + 1 >= scene.steps.length) onDone();
    else setIndex(index + 1);
  };

  useEffect(() => {
    if (!step) return;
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

  return (
    <div className="scene">
      <div className="scene-box">
        <StoryBackdrop scene={scene} step={index} />
        {index < 0 ? (
          <div className="scene-title">
            <h2>{scene.title}</h2>
            <button onClick={() => setIndex(0)}>Begin</button>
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
            </div>
            <div className="scene-controls">
              <span className="muted">
                {index + 1} / {scene.steps.length}
              </span>
              <label>
                <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto
              </label>
              <button onClick={next}>Next</button>
              <button className="link" onClick={onDone}>
                Skip
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
