/**
 * src/main.tsx
 * Application entry point that finds the #root DOM element and renders
 * the React component tree into the browser.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

/**
 * Mounts the ResQVision App inside React StrictMode.
 */
function mountApplication() {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error('Could not find #root element in index.html');
  }

  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

mountApplication();
