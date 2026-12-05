import { createRoot } from 'react-dom/client';
import { AppStateProvider } from './assets/state';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <AppStateProvider>
    <App />
  </AppStateProvider>
);
