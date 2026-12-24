import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applyThemeAttributes, loadStoredThemePreference } from './data/themes';
import { configureOfflineMonaco } from './lib/monacoOffline';
import {
  initOfflineDiagnosticsListeners,
  registerOfflineServiceWorker,
} from './utils/offlineDiagnostics';
import './index.css';

initOfflineDiagnosticsListeners();
configureOfflineMonaco();
registerOfflineServiceWorker();

const initialTheme = loadStoredThemePreference();
applyThemeAttributes(initialTheme.themeId, initialTheme.editorTheme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
