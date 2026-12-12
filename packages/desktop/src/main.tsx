import React from 'react';
import ReactDOM from 'react-dom/client';
import { isPages } from '@/lib/botAddress';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import App from './App';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/globals.css';

// Pages has no server-side fallback for deep links.
const Router = isPages ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router basename={isPages ? undefined : import.meta.env.BASE_URL}>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </Router>
  </React.StrictMode>,
);
