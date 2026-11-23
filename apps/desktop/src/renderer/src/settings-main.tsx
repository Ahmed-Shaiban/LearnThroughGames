import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SettingsApp } from './Settings.tsx';
import './settings.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <SettingsApp />
    </StrictMode>,
  );
}
