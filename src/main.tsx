import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { StagePreview } from './ui/StagePreview';
import './ui/styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.DEV && location.search.includes('stagePreview') ? <StagePreview /> : <App />}
  </StrictMode>,
);
