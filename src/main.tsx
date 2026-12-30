import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/theme.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { HISTORY_SAVED } from './store/history';
import { addNewStarters } from './store/library';
import { sendToMichael } from './store/michael';

// Pick up a new version as soon as it is published (the page reloads itself once).
registerSW({ immediate: true });

addNewStarters(); // new starter workouts join your library once

// Tell Michael about new workouts: when one is saved, when the signal comes back, and on opening.
for (const when of [HISTORY_SAVED, 'online']) window.addEventListener(when, () => void sendToMichael());
void sendToMichael();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
