import React from 'react';
import ReactDOM from 'react-dom/client';
import { DevAdminPage } from './admin/DevAdminPage';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DevAdminPage />
  </React.StrictMode>
);
