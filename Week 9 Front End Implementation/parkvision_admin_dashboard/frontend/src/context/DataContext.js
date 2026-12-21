import React, { createContext, useContext, useMemo, useState } from 'react';
import * as Dummy from '../data/DummyData';
import { normalisePlate } from '../utils/format';
import { request } from '../utils/api';

// All dashboard data and the admin's actions on it.
// When the server exists, each action becomes an axios call and the lists are
// loaded from the API; the pages do not need to change.
const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [vehicles, setVehicles] = useState(Dummy.vehicles);
  const [gateEvents, setGateEvents] = useState(Dummy.gateEvents);
  const [locationId, setLocationId] = useState('all'); // site picker in the top bar

  // ------------------------------------------------------------- lookups

  const lookups = useMemo(() => {
    const userById = (id) => Dummy.users.find((u) => u.id === id);
    const entityById = (id) => Dummy.entities.find((e) => e.id === id);
    const locationById = (id) => Dummy.locations.find((l) => l.id === id);
    const lotById = (id) => Dummy.parkingLots.find((l) => l.id === id);
    const vehicleByPlate = (plate) =>
      plate ? vehicles.find((v) => normalisePlate(v.plateNumber) === normalisePlate(plate)) : undefined;
    // "LIU · Beirut"
    const locationLabel = (id) => {
      const loc = locationById(id);
      return loc ? `${entityById(loc.entityId).shortName} · ${loc.name}` : '';
    };
    const lotLabel = (lotId) => {
      const lot = lotById(lotId);
      return lot ? `${locationLabel(lot.locationId)} · ${lot.name}` : '';
    };
    const inSelectedLocation = (lotId) =>
      locationId === 'all' || lotById(lotId)?.locationId === Number(locationId);
    return { userById, entityById, locationById, lotById, vehicleByPlate, locationLabel, lotLabel, inSelectedLocation };
  }, [vehicles, locationId]);

  // ------------------------------------------------------------- actions

  const updateVehicle = (id, changes) =>
    setVehicles((list) => list.map((v) => (v.id === id ? { ...v, ...changes } : v)));

  // Each action returns a promise, like the axios call it will become
  // (PATCH /vehicles/:id, see docs/API_CONTRACT.md).
  const approveVehicle = (id) => request(() => updateVehicle(id, { status: 'approved', rejectionReason: null }));
  const rejectVehicle = (id, reason) => request(() => updateVehicle(id, { status: 'rejected', rejectionReason: reason }));
  const blockVehicle = (id) => request(() => updateVehicle(id, { status: 'blocked' }));
  const unblockVehicle = (id) => request(() => updateVehicle(id, { status: 'approved' }));

  // Admin decision on a low-confidence read (screen 10a). The 30 s auto-deny
  // is done by the server, not here.
  const resolveReview = (eventId, openGate, correctedPlate) =>
    request(() => setGateEvents((list) =>
      list.map((e) => {
        if (e.id !== eventId) return e;
        const plate = correctedPlate?.trim().toUpperCase() || null;
        return openGate
          ? { ...e, decision: 'opened', openedBy: 'admin', plate: plate || e.plateRead }
          : { ...e, decision: 'denied', reason: 'denied by admin', plate };
      })
    ));

  // Occupied slots = cars let in through the entry gate minus cars let out
  // through the exit gate. (Later the slot sensors can report this instead.)
  const parkingLots = useMemo(
    () =>
      Dummy.parkingLots.map((lot) => {
        const opened = gateEvents.filter((e) => e.lotId === lot.id && e.decision === 'opened');
        const inside = opened.filter((e) => e.gate === 'entry').length - opened.filter((e) => e.gate === 'exit').length;
        return { ...lot, occupiedSlots: Math.max(0, Math.min(inside, lot.totalSlots)) };
      }),
    [gateEvents]
  );

  const value = {
    entities: Dummy.entities,
    locations: Dummy.locations,
    parkingLots,
    cameras: Dummy.cameras,
    users: Dummy.users,
    vehicles,
    gateEvents,
    locationId,
    setLocationId,
    ...lookups,
    approveVehicle,
    rejectVehicle,
    blockVehicle,
    unblockVehicle,
    resolveReview,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
