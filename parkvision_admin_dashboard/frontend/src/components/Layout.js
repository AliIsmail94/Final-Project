import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { useAuth } from '../context/AuthContext';
import { DataProvider, useData } from '../context/DataContext';
import Banner from './Banner';

// Shown while the API cannot be reached; the last data stays on screen.
const OfflineNotice = () => {
  const { offline } = useData();
  return offline ? <Banner tone="error">Cannot reach the server. Showing the last data; retrying every few seconds.</Banner> : null;
};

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
            <OfflineNotice />
            <Outlet />
          </main>
        </div>
      </div>
    </DataProvider>
  );
};

export default Layout;
