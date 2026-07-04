/**
 * main.jsx — React Application Entry Point
 *
 * Rendering order (outermost → innermost):
 *
 *   StrictMode          → enables extra development checks and warnings
 *   ToastContainer      → global toast notification portal (renders outside the tree)
 *   AuthProvider        → provides auth state to the entire app
 *   App                 → React Router + all pages
 *
 * Why StrictMode?
 *   In development, React renders components twice to detect side effects.
 *   This catches bugs early (unclean effects, stale state) at zero production cost.
 *
 * Why AuthProvider here instead of inside App.jsx?
 *   AuthProvider wraps the entire tree so even layout components (Navbar)
 *   can access auth state. If it were inside App.jsx's router,
 *   it would still work but this placement makes the dependency clear.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';

import { AuthProvider } from './context/AuthContext.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
      {/*
        ToastContainer — renders toast notifications at the root level.
        position="top-right" matches common UX convention.
        autoClose=4000ms — toasts dismiss after 4 seconds.
        theme="dark" matches the app's dark design system.
      */}
      <ToastContainer
        position="top-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        theme="dark"
      />
    </AuthProvider>
  </StrictMode>
);
