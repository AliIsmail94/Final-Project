import React from 'react';

// Plates always look the same so they are easy to compare (storyboard p. 5).
// "dark" is the camera-snapshot style used in the gate tables.
const Plate = ({ value, dark = false, large = false }) => (
  <span className={`plate${dark ? ' plate-dark' : ''}${large ? ' plate-large' : ''}`}>{value || '—'}</span>
);

export default Plate;
