import React, { useEffect, useRef, useState } from 'react';
import VideocamOutlined from '@mui/icons-material/VideocamOutlined';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import Check from '@mui/icons-material/Check';
import { useData } from '../context/DataContext';

// Chooses which gate camera the Overview shows. Cameras are grouped by location.
const CameraPicker = ({ cameras, selectedId, onChange }) => {
  const { lotById, locationLabel } = useData();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const describe = (c) => {
    const lot = lotById(c.lotId);
    return { location: locationLabel(lot.locationId), lot: lot.name, name: c.name };
  };

  // Group the cameras under their location ("LIU · Beirut").
  const groups = [];
  cameras.forEach((c) => {
    const { location } = describe(c);
    let group = groups.find((g) => g.location === location);
    if (!group) groups.push((group = { location, cameras: [] }));
    group.cameras.push(c);
  });

  const selected = cameras.find((c) => c.id === selectedId);
  const current = selected ? describe(selected) : null;

  return (
    <div className="picker camera-picker" ref={ref}>
      <button
        type="button"
        className={`picker-button${open ? ' open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current ? `Camera: ${current.name}, ${current.location}, ${current.lot}` : 'Choose a camera'}
      >
        <VideocamOutlined fontSize="small" />
        <span className="picker-value">
          {current ? `${current.name} · ${current.location} · ${current.lot}` : 'Choose a camera'}
        </span>
        <KeyboardArrowDown fontSize="small" className="picker-arrow" />
      </button>

      {open && (
        <div className="picker-menu" role="listbox" aria-label="Camera">
          {groups.map((g, i) => (
            <div key={g.location} className={i === 0 ? 'picker-group first' : 'picker-group'}>
              <div className="picker-group-label">{g.location}</div>
              {g.cameras.map((c) => {
                const isSelected = c.id === selectedId;
                const { lot, name } = describe(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`picker-option${isSelected ? ' selected' : ''}`}
                    onClick={() => {
                      onChange(c.id);
                      setOpen(false);
                    }}
                  >
                    <span className="picker-option-text">
                      <strong>{lot}</strong>
                      <span>
                        {name} · {c.streamUrl ? 'Stream set' : 'Disconnected'}
                      </span>
                    </span>
                    {isSelected && <Check fontSize="small" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CameraPicker;
