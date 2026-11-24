// Bundled Arabic font (OFL, ADR 0009): the same clear letters on every PC, offline.
import '@fontsource/noto-sans-arabic/arabic-400.css';
import '@fontsource/noto-sans-arabic/arabic-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HomeApp } from './Home.tsx';
import './settings.css';
import './home.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <HomeApp />
    </StrictMode>,
  );
}
