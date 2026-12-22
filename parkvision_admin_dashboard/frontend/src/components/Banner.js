import React from 'react';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import HighlightOff from '@mui/icons-material/HighlightOff';

const ICONS = { success: CheckCircleOutline, warning: WarningAmberOutlined, error: HighlightOff };

// Success, waiting/warning and error messages (storyboard p. 5).
const Banner = ({ tone = 'success', children, onClose }) => {
  const Icon = ICONS[tone];
  return (
    <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon fontSize="small" />
      <span className="banner-text">{children}</span>
      {onClose && (
        <button className="banner-close" onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
};

export default Banner;
