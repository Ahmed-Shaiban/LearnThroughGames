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
