import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const container = document.getElementById('root');
if (!container) throw new Error('#root element not found');
document.documentElement.dataset.theme ??= 'light';
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
