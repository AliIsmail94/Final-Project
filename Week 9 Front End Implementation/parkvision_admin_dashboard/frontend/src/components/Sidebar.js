import React from 'react';
import { NavLink } from 'react-router-dom';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import DirectionsCarOutlined from '@mui/icons-material/DirectionsCarOutlined';
import FormatListBulleted from '@mui/icons-material/FormatListBulleted';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

// Same sidebar on every admin screen, so any page is one click away.
const Sidebar = () => {
  const { logout } = useAuth();
  const { vehicles } = useData();
  const pending = vehicles.filter((v) => v.status === 'pending').length;

  const links = [
    { to: '/', label: 'Overview', icon: DashboardOutlined, end: true },
    { to: '/approvals', label: 'Approvals', icon: HowToRegOutlined, badge: pending },
    { to: '/vehicles', label: 'Vehicles', icon: DirectionsCarOutlined },
    { to: '/gate-log', label: 'Gate log', icon: FormatListBulleted },
    { to: '/reports', label: 'Reports', icon: BarChartOutlined },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Logo size={30} />
        <span className="sidebar-brand-text">ParkVision AI</span>
      </div>
      <nav className="sidebar-nav" aria-label="Main">
        {links.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink key={to} to={to} end={end} className="sidebar-link" title={label}>
            <Icon fontSize="small" />
            <span className="sidebar-label">{label}</span>
            {badge > 0 && <span className="sidebar-badge">{badge}</span>}
          </NavLink>
        ))}
      </nav>
      <button className="sidebar-link sidebar-logout" onClick={logout} title="Log out">
        <LogoutOutlined fontSize="small" />
        <span className="sidebar-label">Log out</span>
      </button>
    </aside>
  );
};

export default Sidebar;
