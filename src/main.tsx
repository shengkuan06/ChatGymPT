import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AccountsRoot from './accounts/AccountsRoot';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccountsRoot />
  </StrictMode>,
);
