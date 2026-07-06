import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Register service worker for PWA
registerSW();

// ── Apply saved theme immediately (before first render) to avoid flash ──
if (localStorage.getItem('theme') === 'light') {
  document.documentElement.classList.add('theme-light');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
