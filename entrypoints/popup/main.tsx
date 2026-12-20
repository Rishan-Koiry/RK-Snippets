/*!
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { applyCachedTheme } from '@/lib/ui/store';
import '@/assets/app.css';
import './style.css';

applyCachedTheme();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
