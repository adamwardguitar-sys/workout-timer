import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/theme.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { addNewStarters } from './store/library';

// Pick up a new version as soon as it is published (the page reloads itself once).
registerSW({ immediate: true });

addNewStarters(); // new starter workouts join your library once

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
