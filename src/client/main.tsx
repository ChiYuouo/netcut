import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/500.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import 'cn-fontsource-975-maru-sc-regular/font.css';
import { App } from './App';
import { setGlassTempo } from './components/liquid-glass';
import './styles.css';

setGlassTempo('quick');

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
