import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import NotificationsNoneOutlined from '@mui/icons-material/NotificationsNoneOutlined';
import LocationPicker from './LocationPicker';
import { useData } from '../context/DataContext';
import { vehicleMatches } from '../utils/format';

// Page title, location picker, plate search, alerts and the signed-in admin.
// showLocation: only pages that filter by location show the picker.
const TopBar = ({ title, showLocation }) => {
  const navigate = useNavigate();
  const { vehicles, gateEvents, userById } = useData();
  const [query, setQuery] = useState('');
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef(null);

  const pending = vehicles.filter((v) => v.status === 'pending').length;
  const reviews = gateEvents.filter((e) => e.decision === 'review').length;
  const alertCount = pending + reviews;

  useEffect(() => {
    if (!bellOpen) return undefined;
    const close = (e) => bellRef.current && !bellRef.current.contains(e.target) && setBellOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [bellOpen]);

  // Jump to Vehicles when the search matches a plate, name, e-mail or phone;
  // otherwise to the gate log (a plate that is not registered has no owner).
  const onSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const found = vehicles.some((v) => vehicleMatches(v, userById(v.userId), q));
    navigate(`${found ? '/vehicles' : '/gate-log'}?q=${encodeURIComponent(q)}`);
    setQuery('');
  };

  return (
    <header className="topbar">
      <h1 className="topbar-title">{title}</h1>

      {showLocation && <LocationPicker />}

      <form className="topbar-search" onSubmit={onSearch} role="search">
        <SearchOutlined fontSize="small" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          aria-label="Search plate, name, email or phone"
        />
      </form>

      <div className="bell" ref={bellRef}>
        <button className="icon-btn" onClick={() => setBellOpen((o) => !o)} aria-label={`Alerts (${alertCount})`}>
          <NotificationsNoneOutlined />
          {alertCount > 0 && <span className="bell-dot">{alertCount}</span>}
        </button>
        {bellOpen && (
          <div className="bell-menu">
            {alertCount === 0 && <p className="bell-empty">No alerts right now.</p>}
            {reviews > 0 && (
              <Link to="/" onClick={() => setBellOpen(false)}>
                <strong>
                  {reviews} low-confidence read{reviews > 1 ? 's' : ''}
                </strong>
                <span>Waiting for your decision at the gate</span>
              </Link>
            )}
            {pending > 0 && (
              <Link to="/approvals" onClick={() => setBellOpen(false)}>
                <strong>
                  {pending} pending sign-up{pending > 1 ? 's' : ''}
                </strong>
                <span>Plates waiting for approval</span>
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="topbar-admin">
        <span className="avatar" aria-hidden="true" />
        <span className="topbar-admin-name">Admin</span>
      </div>
    </header>
  );
};

export default TopBar;
