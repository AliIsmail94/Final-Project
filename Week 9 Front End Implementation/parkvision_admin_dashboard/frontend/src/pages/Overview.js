import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import Plate from '../components/Plate';
import StatusChip from '../components/StatusChip';
import Banner from '../components/Banner';
import EmptyState from '../components/EmptyState';
import ReviewDialog from '../components/ReviewDialog';
import GateTag from '../components/GateTag';
import CameraFeed from '../components/CameraFeed';
import CameraPicker from '../components/CameraPicker';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { formatTime, sameDay } from '../utils/format';

// Each admin's chosen camera is remembered in this browser.
const cameraKey = (username) => `parkvision_camera_${username}`;
const loadCamera = (username) => {
  try {
    return Number(localStorage.getItem(cameraKey(username))) || null;
  } catch {
    return null;
  }
};
const saveCamera = (username, id) => {
  try {
    localStorage.setItem(cameraKey(username), String(id));
  } catch {
    // Storage blocked: the choice lasts until the page is reloaded.
  }
};

// Screen 10 · What is happening at the gate right now.
const Overview = () => {
  const { parkingLots, cameras, vehicles, gateEvents, locationId, inSelectedLocation, lotLabel, locationLabel } = useData();
  const [reviewing, setReviewing] = useState(null);
  const [message, setMessage] = useState('');
  const [showLots, setShowLots] = useState(false); // per-lot list in the Occupancy card
  const { admin } = useAuth();
  const [cameraId, setCameraId] = useState(() => loadCamera(admin.username));
  const chooseCamera = (id) => {
    setCameraId(id);
    saveCamera(admin.username, id);
  };

  const today = new Date();
  const lots = parkingLots.filter((l) => inSelectedLocation(l.id));
  const total = lots.reduce((s, l) => s + l.totalSlots, 0);
  const occupied = lots.reduce((s, l) => s + l.occupiedSlots, 0);
  const free = total - occupied;

  const events = gateEvents.filter((e) => inSelectedLocation(e.lotId));
  const todayEvents = events.filter((e) => sameDay(e.time, today)).sort((a, b) => b.time - a.time);
  const openedToday = todayEvents.filter((e) => e.decision === 'opened');
  const entriesToday = openedToday.filter((e) => e.gate === 'entry').length;
  const exitsToday = openedToday.filter((e) => e.gate === 'exit').length;
  const pending = vehicles.filter((v) => v.status === 'pending').length;
  const reviews = events.filter((e) => e.decision === 'review');
  const siteCameras = cameras.filter((c) => inSelectedLocation(c.lotId));
  // The admin's camera if it is in the chosen location, otherwise the first one there.
  const camera = siteCameras.find((c) => c.id === cameraId) || siteCameras[0] || null;

  const siteName = locationId === 'all' ? 'All locations' : locationLabel(Number(locationId));

  return (
    <div className="page">
      {message && (
        <Banner tone="success" onClose={() => setMessage('')}>
          {message}
        </Banner>
      )}

      <section className="stats">
        <div className="stat">
          <span className="stat-label">Free spaces</span>
          <span className="stat-value text-success">
            {free} / {total}
          </span>
          <span className="stat-note">{siteName}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Entries today</span>
          <span className="stat-value">{entriesToday}</span>
          <span className="stat-note">
            {exitsToday} exit{exitsToday === 1 ? '' : 's'} today
          </span>
        </div>
        <Link to="/approvals" className="stat stat-link">
          <span className="stat-label">Pending sign-ups</span>
          <span className="stat-value text-warning">{pending}</span>
          <span className="stat-note">Waiting for approval</span>
        </Link>
        <div className="stat">
          <span className="stat-label">Open alerts</span>
          <span className={`stat-value ${reviews.length ? 'text-error' : ''}`}>{reviews.length}</span>
          <span className="stat-note">Low-confidence read{reviews.length === 1 ? '' : 's'}</span>
        </div>
      </section>

      <div className="overview-grid">
        <section className="card">
          <div className="card-head">
            <h2>Live gate feed</h2>
            {/* A "Live" badge comes back once the feed is connected to the server. */}
          </div>
          <CameraFeed
            camera={camera}
            picker={
              camera && <CameraPicker cameras={siteCameras} selectedId={camera.id} onChange={chooseCamera} />
            }
          />
          {todayEvents.length === 0 ? (
            <EmptyState icon={InboxOutlined} title="No cars at the gate yet today" text="Every plate read will appear here." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Gate</th>
                    <th>Snapshot</th>
                    <th>Plate read</th>
                    <th>Confidence</th>
                    <th>Decision</th>
                    {locationId === 'all' && <th>Location</th>}
                  </tr>
                </thead>
                <tbody>
                  {todayEvents.map((e) => (
                    <tr key={e.id}>
                      <td>{formatTime(e.time)}</td>
                      <td>
                        <GateTag gate={e.gate} />
                      </td>
                      <td>
                        <span className="snapshot">
                          <Plate value={e.plateRead} />
                        </span>
                      </td>
                      <td className="mono strong">{e.plateRead}</td>
                      <td className={e.confidence < 80 ? 'text-error strong' : ''}>{e.confidence}%</td>
                      <td>
                        {e.decision === 'denied' && e.reason === 'not registered' ? (
                          <StatusChip status="denied" label="Not registered" />
                        ) : e.decision === 'denied' && e.reason === 'blocked' ? (
                          <StatusChip status="denied" label="Blocked" />
                        ) : (
                          <StatusChip status={e.decision} />
                        )}
                      </td>
                      {locationId === 'all' && <td className="muted small">{lotLabel(e.lotId)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="overview-side">
          <section className="card card-pad">
            <h2>Occupancy</h2>
            <p className="occupancy-total">
              <strong>{occupied}</strong> of {total} occupied
            </p>
            <div className="bar">
              <div className="bar-fill bar-dark" style={{ width: `${total ? (occupied / total) * 100 : 0}%` }} />
            </div>
            <button
              type="button"
              className="lots-toggle"
              onClick={() => setShowLots((s) => !s)}
              aria-expanded={showLots}
              aria-controls="lot-list"
            >
              {showLots ? 'Hide' : 'Show'} parking lots ({lots.length})
              <KeyboardArrowDown fontSize="small" className={showLots ? 'flip' : ''} />
            </button>
            {showLots && (
              <ul className="lot-list" id="lot-list">
                {lots.map((l) => (
                  <li key={l.id}>
                    <span>{locationId === 'all' ? lotLabel(l.id) : l.name}</span>
                    <strong>
                      {l.occupiedSlots} / {l.totalSlots} occupied
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {reviews.length > 0 ? (
            reviews.map((e) => {
              return (
                <section key={e.id} className="card card-pad attention">
                  <h2 className="attention-title">
                    <WarningAmberOutlined fontSize="small" /> Needs attention
                  </h2>
                  <div className="attention-row">
                    <span className="snapshot">
                      <Plate value={e.plateRead} />
                    </span>
                    <div>
                      <div className="strong small">Low-confidence read · {e.confidence}%</div>
                      <div className="text-error small">Read at {formatTime(e.time)} · auto-deny after 30 s</div>
                    </div>
                  </div>
                  <button className="btn btn-accent btn-block" onClick={() => setReviewing(e)}>
                    Review now
                  </button>
                </section>
              );
            })
          ) : (
            <section className="card card-pad calm">
              <CheckCircleOutline className="text-success" />
              <div>
                <div className="strong">No reads need attention</div>
                <div className="muted small">Low-confidence reads will appear here.</div>
              </div>
            </section>
          )}
        </div>
      </div>

      {reviewing && (
        <ReviewDialog
          event={reviewing}
          onClose={() => setReviewing(null)}
          onDone={(text) => {
            setReviewing(null);
            setMessage(text);
          }}
        />
      )}
    </div>
  );
};

export default Overview;
