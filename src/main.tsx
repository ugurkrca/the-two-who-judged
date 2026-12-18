import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { AbilityPreview, ScenePreview, StagePreview } from './ui/StagePreview';
import './ui/styles.css';

// the combat prototype, open to playtesters in the live build too: ?proto
const Proto = lazy(() => import('./proto/Proto').then((m) => ({ default: m.Proto })));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('proto') ? (
      <Suspense fallback={null}>
        <Proto />
      </Suspense>
    ) : import.meta.env.DEV && location.search.includes('abilityPreview') ? (
      <AbilityPreview />
    ) : import.meta.env.DEV && location.search.includes('stagePreview') ? (
      <StagePreview />
    ) : import.meta.env.DEV && location.search.includes('scenePreview') ? (
      <ScenePreview />
    ) : (
      <App />
    )}
  </StrictMode>,
);
