import React, { useState } from 'react';
import AccessTime from '@mui/icons-material/AccessTime';
import Modal from './Modal';
import Plate from './Plate';
import Banner from './Banner';
import { useData } from '../context/DataContext';
import { formatTime, gateLabel, isValidPlate } from '../utils/format';

// Screen 10a · The AI was less than 80% sure, so the admin decides.
const ReviewDialog = ({ event, onClose, onDone }) => {
  const { vehicleByPlate, userById, lotLabel, resolveReview } = useData();
  const [corrected, setCorrected] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const typed = corrected.trim().toUpperCase();
  const plateToCheck = typed || event.plateRead;
  const match = vehicleByPlate(plateToCheck);
  const owner = match && userById(match.userId);
  const formatOk = !typed || isValidPlate(typed);

  const decide = async (open) => {
    setBusy(true);
    setFailure('');
    try {
      await resolveReview(event.id, open, typed);
    } catch (err) {
      setBusy(false);
      setFailure(err.message);
      return;
    }
    onDone(open ? `Gate opened for ${typed || event.plateRead}.` : `Entry denied for ${typed || event.plateRead}.`);
  };

  return (
    <Modal onClose={onClose} labelledBy="review-title" width={500}>
      <div className="modal-head">
        <div>
          <h2 id="review-title">Low-confidence plate read</h2>
          <p className="muted small">
            Gate 1 · {gateLabel(event.gate)} · {formatTime(event.time)} · {lotLabel(event.lotId)}
          </p>
        </div>
        <span className="countdown">
          <AccessTime fontSize="inherit" /> Auto-deny after 30 s
        </span>
      </div>

      <div className="snapshot snapshot-large">
        <Plate value={event.plateRead} large />
      </div>

      <div className="review-facts">
        <div>
          <span className="label">AI read</span>
          <strong className="mono">{event.plateRead}</strong>
        </div>
        <div>
          <span className="label">Confidence</span>
          <strong className="text-error">{event.confidence}% (below 80%)</strong>
        </div>
      </div>

      <label className="field">
        <span className="field-label">Correct plate (optional)</span>
        <input
          className={formatOk ? 'input' : 'input input-error'}
          value={corrected}
          onChange={(e) => setCorrected(e.target.value)}
          placeholder="e.g. B 123456"
          autoFocus
        />
        {!formatOk && <span className="field-error">Plate format not recognised (example: B 123456)</span>}
      </label>

      {formatOk &&
        (match && match.status === 'approved' ? (
          <Banner tone="success">
            Matches registered vehicle: {owner?.fullName} · {match.makeModel}
          </Banner>
        ) : match ? (
          <Banner tone="warning">
            {match.plateNumber} is registered but {match.status}. The gate would normally stay closed.
          </Banner>
        ) : (
          <Banner tone="warning">No registered vehicle has plate {plateToCheck}.</Banner>
        ))}

      {failure && <Banner tone="error">{failure}</Banner>}

      <div className="modal-actions">
        <button className="btn btn-danger" onClick={() => decide(false)} disabled={busy}>
          Deny entry
        </button>
        <button className="btn btn-primary" onClick={() => decide(true)} disabled={!formatOk || busy} aria-busy={busy}>
          {busy ? 'Saving…' : 'Open gate'}
        </button>
      </div>
    </Modal>
  );
};

export default ReviewDialog;
