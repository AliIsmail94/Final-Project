import React, { useState } from 'react';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import Plate from '../components/Plate';
import Banner from '../components/Banner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useData } from '../context/DataContext';
import { formatWhen } from '../utils/format';

const REASONS = [
  'the registration details could not be verified.',
  'the plate number does not match the car details.',
  'the driver is not part of this entity.',
];

// Screens 11, 11a, 11b · Approve or reject new plates.
const Approvals = () => {
  const { vehicles, userById, entityById, approveVehicle, rejectVehicle } = useData();
  const [order, setOrder] = useState('newest');
  const [message, setMessage] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [busyId, setBusyId] = useState(null); // vehicle being saved

  const pending = vehicles
    .filter((v) => v.status === 'pending')
    .sort((a, b) => (order === 'newest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));

  const approve = async (v) => {
    setBusyId(v.id);
    await approveVehicle(v.id);
    setBusyId(null);
    setMessage({
      tone: 'success',
      text: `${v.plateNumber} approved. ${userById(v.userId).fullName} can now enter automatically, and was notified in the app.`,
    });
  };

  const confirmReject = async () => {
    setBusyId(rejecting.id);
    await rejectVehicle(rejecting.id, reason.trim());
    setBusyId(null);
    setMessage({
      tone: 'error',
      text: `${rejecting.plateNumber} rejected. ${userById(rejecting.userId).fullName} was notified and can fix and resubmit.`,
    });
    setRejecting(null);
  };

  return (
    <div className="page">
      {message && (
        <Banner tone={message.tone} onClose={() => setMessage(null)}>
          {message.text}
        </Banner>
      )}

      <div className="page-head">
        <div>
          <h2>
            {pending.length} pending sign-up{pending.length === 1 ? '' : 's'}
          </h2>
          {pending.length > 0 && <p className="muted small">Check each plate against the driver's details before approving.</p>}
        </div>
        {pending.length > 0 && (
          <div className="segmented">
            <button className={order === 'newest' ? 'pill active' : 'pill'} onClick={() => setOrder('newest')}>
              Newest first
            </button>
            <button className={order === 'oldest' ? 'pill active' : 'pill'} onClick={() => setOrder('oldest')}>
              Oldest first
            </button>
          </div>
        )}
      </div>

      <section className="card">
        {pending.length === 0 ? (
          <EmptyState
            icon={PersonAddAltOutlined}
            tone="success"
            title="You're all caught up"
            text="No pending sign-ups. New driver registrations will appear here, and you will get a notification."
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Entity</th>
                  <th>Plate</th>
                  <th>Vehicle</th>
                  <th>Submitted</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((v) => {
                  const user = userById(v.userId);
                  return (
                    <tr key={v.id}>
                      <td>
                        <div className="strong">{user.fullName}</div>
                        <div className="muted small">{user.email}</div>
                      </td>
                      <td>{entityById(user.entityId).shortName}</td>
                      <td>
                        <Plate value={v.plateNumber} />
                      </td>
                      <td>
                        {v.makeModel} · {v.color}
                      </td>
                      <td className="muted">{formatWhen(v.createdAt)}</td>
                      <td className="right nowrap">
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === v.id}
                          onClick={() => {
                            setReason(REASONS[0]);
                            setRejecting(v);
                          }}
                        >
                          Reject
                        </button>{' '}
                        <button className="btn btn-primary btn-sm" onClick={() => approve(v)} disabled={busyId === v.id} aria-busy={busyId === v.id}>
                          {busyId === v.id ? 'Approving…' : 'Approve'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {rejecting && (
        <Modal onClose={() => setRejecting(null)} labelledBy="reject-title">
          <h2 id="reject-title">Reject {rejecting.plateNumber}?</h2>
          <p className="muted small">The driver sees this reason on their Home screen and can resubmit.</p>
          <div className="reason-list">
            {REASONS.map((r) => (
              <label key={r} className="radio">
                <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />
                <span>{r.charAt(0).toUpperCase() + r.slice(1)}</span>
              </label>
            ))}
          </div>
          <label className="field">
            <span className="field-label">Reason shown to the driver</span>
            <textarea
              className={reason.trim() ? 'input' : 'input input-error'}
              rows={2}
              value={reason}
              aria-required="true"
              aria-invalid={!reason.trim()}
              aria-describedby={!reason.trim() ? 'reason-error' : undefined}
              onChange={(e) => setReason(e.target.value)}
            />
            {!reason.trim() && (
              <span className="field-error" id="reason-error">Write a reason so the driver knows what to fix</span>
            )}
          </label>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setRejecting(null)}>
              Cancel
            </button>
            <button className="btn btn-danger" onClick={confirmReject} disabled={!reason.trim() || busyId === rejecting.id}>
              {busyId === rejecting.id ? 'Rejecting…' : 'Reject plate'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Approvals;
