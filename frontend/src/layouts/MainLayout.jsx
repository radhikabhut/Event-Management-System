/**
 * layouts/MainLayout.jsx — Shell for all regular pages
 *
 * Wraps every public/user page with Navbar + <main> content area + Footer.
 * React Router's <Outlet /> renders the matched child route here.
 *
 * Why a layout component?
 *   Avoids importing Navbar and Footer in every single page component.
 *   All pages nested under this layout automatically get the shell.
 */

import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';

const MainLayout = () => {
  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default MainLayout;
