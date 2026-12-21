import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import Plate from '../components/Plate';
import StatusChip from '../components/StatusChip';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import GateTag from '../components/GateTag';
import { useData } from '../context/DataContext';
import { downloadCsv, formatDate, formatTime, fromInputDate, gateLabel, normalisePlate, sameDay, toInputDate } from '../utils/format';

const openedByText = (e) => {
  if (e.decision === 'opened') return e.openedBy === 'admin' ? 'Admin · manual review' : 'Auto';
  if (e.decision === 'review') return 'Waiting for admin';
  if (e.reason === 'denied by admin') return 'Admin · manual review';
  return `Auto · ${e.reason}`;
};

// Screens 13, 13a · Every gate event, for security and reports.
const GateLog = () => {
  const { gateEvents, inSelectedLocation, lotLabel } = useData();
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(toInputDate(new Date())); // '' = any date
  const [decision, setDecision] = useState('all');
  const [search, setSearch] = useState('');
  const [snapshot, setSnapshot] = useState(null);

  // The top-bar search sends ?q=… here: search every date.
  useEffect(() => {
    const q = params.get('q');
    if (q !== null) {
      setSearch(q);
      setDate('');
      setDecision('all');
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const q = normalisePlate(search);
  const rows = gateEvents
    .filter((e) => inSelectedLocation(e.lotId))
    .filter((e) => !date || sameDay(e.time, fromInputDate(date)))
    .filter((e) => decision === 'all' || e.decision === decision)
    .filter((e) => !q || normalisePlate(e.plate).includes(q) || normalisePlate(e.plateRead).includes(q))
    .sort((a, b) => b.time - a.time);

  const clearFilters = () => {
    setDate('');
    setDecision('all');
    setSearch('');
  };

  const exportCsv = () =>
    downloadCsv(
      'gate-log.csv',
      ['Date', 'Time', 'Gate', 'Location', 'Plate read', 'Plate', 'Confidence', 'Decision', 'Opened by'],
      rows.map((e) => [
        formatDate(e.time),
        formatTime(e.time),
        gateLabel(e.gate),
        lotLabel(e.lotId),
        e.plateRead,
        e.plate || '',
        `${e.confidence}%`,
        e.decision,
        openedByText(e),
      ])
    );

  return (
    <div className="page">
      <div className="toolbar">
        <input
          type="date"
          className="input input-sm"
          value={date}
          max={toInputDate(new Date())}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
        />
        {date && (
          <button className="link-btn" onClick={() => setDate('')}>
            All dates
          </button>
        )}
        <select className="input input-sm" value={decision} onChange={(e) => setDecision(e.target.value)} aria-label="Decision">
          <option value="all">All decisions</option>
          <option value="opened">Opened</option>
          <option value="denied">Denied</option>
          <option value="review">Needs review</option>
        </select>
        <label className="search-box">
          <SearchOutlined fontSize="small" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search plate number" aria-label="Search plate number" />
        </label>
        <button className="btn btn-secondary btn-sm toolbar-end" onClick={exportCsv} disabled={rows.length === 0}>
          <FileDownloadOutlined fontSize="small" /> Export CSV
        </button>
      </div>

      <section className="card">
        {rows.length === 0 ? (
          <EmptyState
            icon={InboxOutlined}
            title={search.trim() ? `No results for “${search.trim()}”` : 'No gate events'}
            text="Check the plate number or change the date, decision or location."
          >
            <button className="btn btn-secondary btn-sm" onClick={clearFilters}>
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {!date && <th>Date</th>}
                  <th>Time</th>
                  <th>Gate</th>
                  <th>Snapshot</th>
                  <th>Plate</th>
                  <th>Confidence</th>
                  <th>Decision</th>
                  <th>Opened by</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    {!date && <td className="nowrap">{formatDate(e.time)}</td>}
                    <td>{formatTime(e.time)}</td>
                    <td>
                      <GateTag gate={e.gate} />
                    </td>
                    <td>
                      <button className="snapshot snapshot-btn" onClick={() => setSnapshot(e)} aria-label={`View snapshot of ${e.plateRead}`}>
                        <Plate value={e.plateRead} />
                      </button>
                    </td>
                    <td className="mono strong">{e.plate || e.plateRead}</td>
                    <td className={e.confidence < 80 ? 'text-error strong' : ''}>{e.confidence}%</td>
                    <td>
                      <StatusChip status={e.decision} />
                    </td>
                    <td className="muted small">{openedByText(e)}</td>
                    <td className="muted small">{lotLabel(e.lotId)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {snapshot && (
        <Modal onClose={() => setSnapshot(null)} labelledBy="snap-title" width={520}>
          <div className="modal-head">
            <div>
              <h2 id="snap-title">Camera snapshot</h2>
              <p className="muted small">
                Gate 1 · {gateLabel(snapshot.gate)} · {formatDate(snapshot.time)} {formatTime(snapshot.time)} · {lotLabel(snapshot.lotId)}
              </p>
            </div>
            <button className="icon-btn" onClick={() => setSnapshot(null)} aria-label="Close">
              ×
            </button>
          </div>
          <div className="snapshot snapshot-large">
            <Plate value={snapshot.plateRead} large />
          </div>
          <p className="muted small">
            AI read <strong className="mono">{snapshot.plateRead}</strong> with {snapshot.confidence}% confidence. The full camera
            image will load from storage once the server is connected.
          </p>
        </Modal>
      )}
    </div>
  );
};

export default GateLog;
