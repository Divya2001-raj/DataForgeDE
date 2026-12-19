import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applyThemeAttributes, loadStoredThemePreference } from './data/themes';
import './index.css';

const initialTheme = loadStoredThemePreference();
applyThemeAttributes(initialTheme.themeId, initialTheme.editorTheme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
