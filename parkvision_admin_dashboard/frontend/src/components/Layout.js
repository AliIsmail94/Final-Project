import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { useAuth } from '../context/AuthContext';
import { DataProvider } from '../context/DataContext';

const TITLES = {
  '/': 'Overview',
  '/approvals': 'Approvals',
  '/vehicles': 'Vehicles',
  '/gate-log': 'Gate log',
  '/reports': 'Reports',
};

// Pages whose numbers depend on the chosen location.
const LOCATION_PAGES = ['/', '/gate-log', '/reports'];

// Sidebar on the left, top bar with search, then the page. Signed-in admins only.
const Layout = () => {
  const { admin } = useAuth();
  const { pathname } = useLocation();
  if (!admin) return <Navigate to="/login" replace />;

  return (
    <DataProvider>
      <a href="#main" className="skip-link">Skip to main content</a>
      <div className="shell">
        <Sidebar />
        <div className="shell-main">
          <TopBar title={TITLES[pathname] || 'ParkVision AI'} showLocation={LOCATION_PAGES.includes(pathname)} />
          <main id="main" tabIndex={-1} className="content">
            <Outlet />
          </main>
        </div>
      </div>
    </DataProvider>
  );
};

export default Layout;
