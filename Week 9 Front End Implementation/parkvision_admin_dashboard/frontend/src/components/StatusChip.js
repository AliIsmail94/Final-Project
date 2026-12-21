import React from 'react';

// Same colours and words everywhere: green Approved / Opened,
// amber Pending / Needs review, red Rejected / Blocked / Denied.
const STYLES = {
  approved: ['success', 'Approved'],
  opened: ['success', 'Opened'],
  pending: ['warning', 'Pending'],
  review: ['warning', 'Needs review'],
  rejected: ['error', 'Rejected'],
  blocked: ['error', 'Blocked'],
  denied: ['error', 'Denied'],
};

const StatusChip = ({ status, label }) => {
  const [tone, text] = STYLES[status] || ['neutral', status];
  return <span className={`chip chip-${tone}`}>{label || text}</span>;
};

export default StatusChip;
