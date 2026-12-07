import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import AccountsRoot from './accounts/AccountsRoot';
import './styles.css';

// Dev/preview route: #avatar-demo[/<id>] shows every 3D exercise animation. Lazy so three.js stays out of the app bundle.
const AvatarDemo = lazy(() => import('./avatar3d/AvatarDemo'));
const isDemo = window.location.hash.startsWith('#avatar-demo');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isDemo ? <Suspense fallback={null}><AvatarDemo /></Suspense> : <AccountsRoot />}
  </StrictMode>,
);
