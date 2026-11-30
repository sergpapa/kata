import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
// Self-hosted variable fonts (docs/specs/edge-visual-refinement.md). Each subset declares its
// unicode-range, so an English page downloads the latin file and nothing else.
import '@fontsource-variable/space-grotesk/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './theme.css';
import './shell.css';
import './sidebar-nav.css';
import './dashboard.css';
import './export-card.css';
import './course-list.css';
import './continue-card.css';
import './lesson.css';
import './navigation.css';
import './activities.css';
import './feedback.css';
import './lab-kit.css';
import './diagram.css';
import './kata-diagram.css';
import './kata-diagram-rows.css';
import './kata-diagram-flow.css';
import './unsaved.css';
import './targets.css';

const container = document.getElementById('root');
if (!container) throw new Error('index.html is missing its #root element');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
