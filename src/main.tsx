import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './styles/base.css';
import './styles/onboarding.css';
import './styles/home.css';
import './styles/games.css';
import './styles/rewards.css';
import './styles/squad-landing.css';
import './styles/squad-room.css';
import './styles/modals.css';
import './styles/difficulty.css';
import './styles/new-games.css';
import './styles/responsive.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
