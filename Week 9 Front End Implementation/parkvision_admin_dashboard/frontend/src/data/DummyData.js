// Dummy data, one list per future MySQL table.
//
// Just enough rows to show the dashboard: one parking lot, two approved cars
// and three gate events. Delete this file when the Node.js API is connected.
// Names, plates and e-mail addresses are placeholders.

// Fixed timestamps, like real database rows. These rows were added on
// 30 Nov 2026, so they always show as that day (the dashboard says "Yesterday"
// only on 1 Dec). Months start at 0 in JavaScript, so November is 10.
const added = (hour, minute) => new Date(2026, 10, 30, hour, minute);

// The day before that.
const dayBefore = (hour, minute) => new Date(2026, 10, 29, hour, minute);

// The next day, 1 Dec 2026 (December is month 11).
const nextDay = (hour, minute) => new Date(2026, 11, 1, hour, minute);

// Admin sign-in until the admins table exists: admin / admin
export const admins = [{ id: 1, username: 'admin', password: 'admin' }];

export const entities = [
  { id: 1, name: 'Lebanese International University', shortName: 'LIU' },
  { id: 2, name: 'Cedar Grove Mall', shortName: 'Cedar Grove' },
  { id: 3, name: 'Northgate Medical Center', shortName: 'Northgate MC' },
];

export const locations = [
  { id: 1, entityId: 1, name: 'Beirut' },
  { id: 2, entityId: 1, name: 'Saida' },
  { id: 3, entityId: 2, name: 'Dbayeh' },
  { id: 4, entityId: 2, name: 'Jnah' },
  { id: 5, entityId: 3, name: 'Hamra' },
];

// 7 lots, 500 slots in total. Lot 1 (LIU Beirut main) is the miniature model's
// lot; every other lot is empty for now.
// Occupancy is not stored: the dashboard counts cars let in through the entry
// gate minus cars let out through the exit gate.
export const parkingLots = [
  { id: 1, locationId: 1, name: 'Main parking lot', totalSlots: 40 },
  { id: 2, locationId: 1, name: 'Underground lot', totalSlots: 60 },
  { id: 3, locationId: 2, name: 'Main parking lot', totalSlots: 50 },
  { id: 4, locationId: 3, name: 'Visitors and guests', totalSlots: 150 },
  { id: 5, locationId: 3, name: 'Staff parking', totalSlots: 50 },
  { id: 6, locationId: 4, name: 'Main parking lot', totalSlots: 80 },
  { id: 7, locationId: 5, name: 'Main parking lot', totalSlots: 70 },
];

// Gate cameras, one per lot. streamUrl is empty until the camera is connected;
// then put the camera's stream address here (e.g. 'http://192.168.1.50:81/stream')
// and the Overview page shows the live picture instead of "Camera disconnected".
// Camera 1 is the miniature model's camera.
export const cameras = [
  { id: 1, lotId: 1, name: 'Gate camera', streamUrl: null },
  { id: 2, lotId: 2, name: 'Gate camera', streamUrl: null },
  { id: 3, lotId: 3, name: 'Gate camera', streamUrl: null },
  { id: 4, lotId: 4, name: 'Gate camera', streamUrl: null },
  { id: 5, lotId: 5, name: 'Gate camera', streamUrl: null },
  { id: 6, lotId: 6, name: 'Gate camera', streamUrl: null },
  { id: 7, lotId: 7, name: 'Gate camera', streamUrl: null },
];

// Drivers
export const users = [
  { id: 1, fullName: 'John Doe', email: 'john.doe@gmail.com', phone: '+961 70 123 456', entityId: 1 },
  { id: 2, fullName: 'Rami Saab', email: 'rami.s@gmail.com', phone: '+961 78 111 222', entityId: 1 },
  { id: 3, fullName: 'Sara Haddad', email: 'sara.h@gmail.com', phone: '+961 71 222 333', entityId: 1 },
  { id: 4, fullName: 'Omar Khalil', email: 'omar.k@gmail.com', phone: '+961 76 444 555', entityId: 1 },
];

// status: pending | approved | rejected | blocked
export const vehicles = [
  { id: 1, userId: 1, plateNumber: 'B 123456', makeModel: 'Toyota Corolla', color: 'White', status: 'approved', createdAt: added(7, 0) },
  { id: 2, userId: 2, plateNumber: 'G 554321', makeModel: 'Nissan Sunny', color: 'Black', status: 'approved', createdAt: added(7, 5) },
  { id: 3, userId: 3, plateNumber: 'G 554210', makeModel: 'Kia Picanto', color: 'Red', status: 'pending', createdAt: added(7, 52) },
  { id: 4, userId: 4, plateNumber: 'M 330987', makeModel: 'Honda Civic', color: 'Grey', status: 'rejected',
    rejectionReason: 'the registration details could not be verified.', createdAt: dayBefore(18, 31) },
];

// One row each time a car is read at a gate.
//   gate       entry | exit
//   plateRead  what the recognition service read
//   plate      the real plate (the admin's correction after a manual review)
//   decision   opened | denied | review (a low-confidence read waiting for the admin)
//   openedBy   auto | admin
//   openSeconds time from the car arriving to the gate opening
//
// 30 Nov: John Doe came in and left; Rami Saab came in and stayed overnight.
// 1 Dec: Rami Saab left, then John Doe came in again and is still parked (1 of 6).
export const gateEvents = [
  { id: 1, lotId: 1, gate: 'entry', time: added(8, 20), plateRead: 'B 123456', plate: 'B 123456',
    confidence: 96, decision: 'opened', openedBy: 'auto', reason: null, openSeconds: 5.6 },
  { id: 2, lotId: 1, gate: 'entry', time: added(8, 40), plateRead: 'G 554321', plate: 'G 554321',
    confidence: 91, decision: 'opened', openedBy: 'auto', reason: null, openSeconds: 6.1 },
  { id: 3, lotId: 1, gate: 'exit', time: added(8, 55), plateRead: 'B 123456', plate: 'B 123456',
    confidence: 94, decision: 'opened', openedBy: 'auto', reason: null, openSeconds: 5.2 },
  { id: 4, lotId: 1, gate: 'exit', time: nextDay(8, 5), plateRead: 'G 554321', plate: 'G 554321',
    confidence: 93, decision: 'opened', openedBy: 'auto', reason: null, openSeconds: 5.4 },
  { id: 5, lotId: 1, gate: 'entry', time: nextDay(9, 0), plateRead: 'B 123456', plate: 'B 123456',
    confidence: 95, decision: 'opened', openedBy: 'auto', reason: null, openSeconds: 5.7 },
];
