import React, { useEffect, useRef, useState } from 'react';
import LocationOnOutlined from '@mui/icons-material/LocationOnOutlined';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import Check from '@mui/icons-material/Check';
import { useData } from '../context/DataContext';

// Chooses which location Overview, Gate log and Reports show.
// Locations are grouped under their entity (Entity → Location → Parking lot).
const LocationPicker = () => {
  const { entities, locations, parkingLots, locationId, setLocationId, locationLabel } = useData();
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

  const choose = (id) => {
    setLocationId(id);
    setOpen(false);
  };

  const lotCount = (locId) => parkingLots.filter((l) => l.locationId === locId).length;
  const current = locationId === 'all' ? 'All locations' : locationLabel(Number(locationId));

  return (
    <div className="picker" ref={ref}>
      <button
        type="button"
        className={`picker-button${open ? ' open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Location: ${current}`}
      >
        <LocationOnOutlined fontSize="small" />
        <span className="picker-value">{current}</span>
        <KeyboardArrowDown fontSize="small" className="picker-arrow" />
      </button>

      {open && (
        <div className="picker-menu" role="listbox" aria-label="Location">
          <button
            type="button"
            role="option"
            aria-selected={locationId === 'all'}
            className={`picker-option${locationId === 'all' ? ' selected' : ''}`}
            onClick={() => choose('all')}
          >
            <span className="picker-option-text">
              <strong>All locations</strong>
              <span>{parkingLots.length} parking lots</span>
            </span>
            {locationId === 'all' && <Check fontSize="small" />}
          </button>

          {entities.map((ent) => (
            <div key={ent.id} className="picker-group">
              <div className="picker-group-label">{ent.name}</div>
              {locations
                .filter((l) => l.entityId === ent.id)
                .map((l) => {
                  const selected = String(locationId) === String(l.id);
                  const lots = lotCount(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`picker-option${selected ? ' selected' : ''}`}
                      onClick={() => choose(l.id)}
                    >
                      <span className="picker-option-text">
                        <strong>{l.name}</strong>
                        <span>
                          {lots} parking lot{lots === 1 ? '' : 's'}
                        </span>
                      </span>
                      {selected && <Check fontSize="small" />}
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

export default LocationPicker;
