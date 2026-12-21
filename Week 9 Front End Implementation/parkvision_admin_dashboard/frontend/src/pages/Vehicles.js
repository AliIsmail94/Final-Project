import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import Plate from '../components/Plate';
import StatusChip from '../components/StatusChip';
import Banner from '../components/Banner';
import EmptyState from '../components/EmptyState';
import { useData } from '../context/DataContext';
import { downloadCsv, formatWhen, normalisePlate, vehicleMatches } from '../utils/format';

const FILTERS = [
  ['all', 'All'],
  ['approved', 'Approved'],
  ['pending', 'Pending'],
  ['blocked', 'Blocked'],
  ['rejected', 'Rejected'],
];

// Screen 12 · Every registered vehicle in one searchable list.
const Vehicles = () => {
  const { vehicles, gateEvents, userById, entityById, blockVehicle, unblockVehicle } = useData();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const [filter, setFilter] = useState('all');
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // The top-bar search sends ?q=… here.
  useEffect(() => {
    const q = params.get('q');
    if (q !== null) {
      setSearch(q);
      setFilter('all');
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const lastVisit = (plate) => {
    const visits = gateEvents.filter(
      (e) => e.decision === 'opened' && normalisePlate(e.plate) === normalisePlate(plate)
    );
    return visits.length ? visits.reduce((a, b) => (a.time > b.time ? a : b)).time : null;
  };

  const q = search.trim().toLowerCase();
  const searched = vehicles.filter((v) => vehicleMatches(v, userById(v.userId), search));
  const rows = searched.filter((v) => filter === 'all' || v.status === filter);
  const count = (key) => (key === 'all' ? searched.length : searched.filter((v) => v.status === key).length);

  const toggleBlock = async (v) => {
    setBusyId(v.id);
    if (v.status === 'blocked') {
      await unblockVehicle(v.id);
      setBusyId(null);
      setMessage({ tone: 'success', text: `${v.plateNumber} unblocked. The gate opens for it again.` });
    } else {
      await blockVehicle(v.id);
      setBusyId(null);
      setMessage({ tone: 'error', text: `${v.plateNumber} blocked. It will be denied at the gate.` });
    }
  };

  const exportCsv = () =>
    downloadCsv(
      'vehicles.csv',
      ['Plate', 'Owner', 'Email', 'Phone', 'Entity', 'Vehicle', 'Status', 'Last visit'],
      rows.map((v) => {
        const user = userById(v.userId);
        const last = lastVisit(v.plateNumber);
        return [
          v.plateNumber,
          user.fullName,
          user.email,
          user.phone,
          entityById(user.entityId).shortName,
          `${v.makeModel} · ${v.color}`,
          v.status,
          last ? last.toLocaleString() : '',
        ];
      })
    );

  return (
    <div className="page">
      {message && (
        <Banner tone={message.tone} onClose={() => setMessage(null)}>
          {message.text}
        </Banner>
      )}

      <div className="toolbar">
        <label className="search-box">
          <SearchOutlined fontSize="small" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plate, name, email or phone"
            aria-label="Search by plate, name, email or phone"
          />
        </label>
        <div className="segmented">
          {FILTERS.map(([key, label]) => (
            <button key={key} className={filter === key ? 'pill active' : 'pill'} onClick={() => setFilter(key)}>
              {label} · {count(key)}
            </button>
          ))}
        </div>
        <button className="btn btn-secondary btn-sm toolbar-end" onClick={exportCsv} disabled={rows.length === 0}>
          <FileDownloadOutlined fontSize="small" /> Export CSV
        </button>
      </div>

      <section className="card">
        {rows.length === 0 ? (
          <EmptyState
            icon={InboxOutlined}
            title={q ? `No vehicles match “${search.trim()}”` : 'No vehicles here'}
            text="Check the plate, name, email or phone number, or change the status filter."
          >
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Plate</th>
                  <th>Owner</th>
                  <th>Entity</th>
                  <th>Vehicle</th>
                  <th>Status</th>
                  <th>Last visit</th>
                  <th className="right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => {
                  const user = userById(v.userId);
                  return (
                    <tr key={v.id}>
                      <td>
                        <Plate value={v.plateNumber} />
                      </td>
                      <td>
                        <div className="strong">{user.fullName}</div>
                        <div className="muted small">{user.email}</div>
                        <div className="small">
                          <a href={`tel:${user.phone.replace(/\s/g, '')}`}>{user.phone}</a>
                        </div>
                      </td>
                      <td>{entityById(user.entityId).shortName}</td>
                      <td>
                        {v.makeModel} · {v.color}
                      </td>
                      <td>
                        <StatusChip status={v.status} />
                      </td>
                      <td className="muted">{formatWhen(lastVisit(v.plateNumber))}</td>
                      <td className="right">
                        {v.status === 'approved' || v.status === 'blocked' ? (
                          <button className="btn btn-secondary btn-sm" onClick={() => toggleBlock(v)} disabled={busyId === v.id} aria-busy={busyId === v.id}>
                            {busyId === v.id ? 'Saving…' : v.status === 'blocked' ? 'Unblock' : 'Block'}
                          </button>
                        ) : v.status === 'pending' ? (
                          <Link to="/approvals" className="btn btn-secondary btn-sm">
                            Review
                          </Link>
                        ) : (
                          <span className="muted small">Waiting for driver</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default Vehicles;
