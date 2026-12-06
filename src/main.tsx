import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AccountsRoot from './accounts/AccountsRoot';
import AvatarDemo from './avatar3d/AvatarDemo';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Dev/preview route: #avatar-demo shows all 7 exercises in the 3D style (hash keeps Vercel static routing intact). */}
    {window.location.hash === '#avatar-demo' ? <AvatarDemo /> : <AccountsRoot />}
  </StrictMode>,
);
