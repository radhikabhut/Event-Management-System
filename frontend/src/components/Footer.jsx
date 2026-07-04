/**
 * components/Footer.jsx — Site Footer
 * UI will be built in Phase 9. This is the structural skeleton.
 */

import { Link } from 'react-router-dom';

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 border-t border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">

          {/* Brand */}
          <Link to="/" className="text-white font-bold text-lg">
            🗓️ Event Registration System
          </Link>

          {/* Links */}
          <div className="flex items-center gap-6">
            <Link to="/events"   className="text-slate-400 hover:text-white text-sm">Events</Link>
            <Link to="/login"    className="text-slate-400 hover:text-white text-sm">Login</Link>
            <Link to="/register" className="text-slate-400 hover:text-white text-sm">Register</Link>
          </div>

          {/* Copyright */}
          <p className="text-slate-500 text-sm">
            © {year} EMS. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
