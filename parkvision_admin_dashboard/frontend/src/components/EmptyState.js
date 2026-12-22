import React from 'react';

// Shown instead of an empty table.
const EmptyState = ({ icon: Icon, title, text, tone = 'neutral', children }) => (
  <div className="empty">
    {Icon && (
      <div className={`empty-icon empty-icon-${tone}`}>
        <Icon />
      </div>
    )}
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {children}
  </div>
);

export default EmptyState;
