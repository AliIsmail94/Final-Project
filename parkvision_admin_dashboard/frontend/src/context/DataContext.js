import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { errorMessage } from '../utils/api';
import { normalisePlate } from '../utils/format';

// All dashboard data comes from the API (parkvision-api) and is reloaded every few
// seconds, so new sign-ups, plates and gate events appear without a refresh.
// The pages read the same lists as before; the admin's actions are API calls.
const DataContext = createContext(null);
const REFRESH_MS = 5000;

// "Lebanese International University" -> "LIU"; short names stay as they are.
const shortName = (name) => {
  const words = name.split(/\s+/);
  return words.length >= 3 ? words.map((w) => w[0]).join('').toUpperCase() : name;
};

export function DataProvider({ children }) {
  const [raw, setRaw] = useState({ entities: [], locations: [], lots: [], gates: [], users: [], vehicles: [], events: [] });
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  const [locationId, setLocationId] = useState('all'); // site picker in the top bar

  const refresh = useCallback(async () => {
    try {
      const get = (url) => api.get(url).then((r) => r.data);
      const [entities, locations, lots, gates, users, vehicles, events] = await Promise.all([
        get('/entities'), get('/locations'), get('/lots'), get('/admin/gates'),
        get('/admin/users?limit=200'), get('/admin/vehicles?limit=200'), get('/admin/gate-events?limit=200'),
      ]);
      setRaw({ entities, locations, lots, gates, users, vehicles, events });
      setOffline(false);
      setLoaded(true);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  // ------------------------------------------------------- shapes the pages use

  const entities = useMemo(() => raw.entities.map((e) => ({ ...e, shortName: shortName(e.name) })), [raw.entities]);
  const vehicles = useMemo(() => raw.vehicles.map((v) => ({ ...v, createdAt: new Date(v.createdAt) })), [raw.vehicles]);
  const users = raw.users;
  const locations = raw.locations;
  const parkingLots = raw.lots;

  // One camera per lot: the entry gate's camera (gates.camera_url).
  const cameras = useMemo(
    () => raw.gates.filter((g) => g.direction === 'entry').map((g) => ({ id: g.id, lotId: g.lotId, name: 'Gate camera', streamUrl: g.cameraUrl })),
    [raw.gates]
  );

  const gateEvents = useMemo(
    () =>
      raw.events.map((e) => {
        const time = new Date(e.time);
        const vehicle = raw.vehicles.find((v) => v.id === e.vehicleId);
        return {
          id: e.id,
          lotId: e.lotId,
          gate: e.direction,
          time,
          plateRead: e.plateRead || '',
          plate: (vehicle && vehicle.plateNumber) || e.plateRead || null,
          confidence: e.confidence,
          decision: e.decision,
          openedBy: e.decidedBy === 'admin' ? 'admin' : 'auto',
          reason: e.decision === 'denied' ? (e.decidedBy === 'timeout' ? 'timed out' : e.decidedBy === 'admin' ? 'denied by admin' : null) : null,
          openSeconds: e.openedAt ? (new Date(e.openedAt) - time) / 1000 : null,
        };
      }),
    [raw.events, raw.vehicles]
  );

  // ------------------------------------------------------------- lookups

  const lookups = useMemo(() => {
    const userById = (id) => users.find((u) => u.id === id);
    const entityById = (id) => entities.find((e) => e.id === id);
    const locationById = (id) => locations.find((l) => l.id === id);
    const lotById = (id) => parkingLots.find((l) => l.id === id);
    const vehicleByPlate = (plate) =>
      plate ? vehicles.find((v) => normalisePlate(v.plateNumber) === normalisePlate(plate)) : undefined;
    // "LIU · Beirut"
    const locationLabel = (id) => {
      const loc = locationById(id);
      const entity = loc && entityById(loc.entityId);
      return loc && entity ? `${entity.shortName} · ${loc.name}` : '';
    };
    const lotLabel = (lotId) => {
      const lot = lotById(lotId);
      return lot ? `${locationLabel(lot.locationId)} · ${lot.name}` : '';
    };
    const inSelectedLocation = (lotId) =>
      locationId === 'all' || (lotById(lotId) && lotById(lotId).locationId === Number(locationId));
    return { userById, entityById, locationById, lotById, vehicleByPlate, locationLabel, lotLabel, inSelectedLocation };
  }, [users, entities, locations, parkingLots, vehicles, locationId]);

  // ------------------------------------------------------------- actions
  // Each one is an API call, then a reload so the screen shows what the server saved.

  const changeVehicle = async (id, body) => {
    try {
      await api.patch(`/admin/vehicles/${id}`, body);
    } catch (err) {
      console.error(errorMessage(err));
    }
    await refresh();
  };

  const approveVehicle = (id) => changeVehicle(id, { status: 'approved' });
  const rejectVehicle = (id, reason) => changeVehicle(id, { status: 'rejected', rejectionReason: reason });
  const blockVehicle = (id) => changeVehicle(id, { status: 'blocked' });
  const unblockVehicle = (id) => changeVehicle(id, { status: 'approved' });

  // Admin decision on a low-confidence read (screen 10a). The 30 s auto-deny is done
  // by the server. Throws the server's message when the decision is refused.
  const resolveReview = async (eventId, openGate, correctedPlate) => {
    try {
      const body = { open: openGate };
      if (correctedPlate && correctedPlate.trim()) body.correctedPlate = correctedPlate.trim();
      await api.post(`/admin/gate-events/${eventId}/review`, body);
    } catch (err) {
      await refresh();
      throw new Error(errorMessage(err));
    }
    await refresh();
  };

  const value = {
    entities, locations, parkingLots, cameras, users, vehicles, gateEvents,
    loaded, offline, refresh,
    locationId, setLocationId,
    ...lookups,
    approveVehicle, rejectVehicle, blockVehicle, unblockVehicle, resolveReview,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
