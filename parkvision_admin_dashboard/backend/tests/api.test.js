// Integration tests: real Express app, real SQL Server database (parkvision_test, rebuilt from the migrations).
process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'parkvision_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-test-secret-test-secret-123456';
process.env.GATE_API_KEY = 'test-gate-key-0123456789';
process.env.BCRYPT_ROUNDS = '4';
process.env.REVIEW_TIMEOUT_SECONDS = '2';
process.env.RATE_LIMIT = 'off';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { seed } = require('./seed');
const { createApp } = require('../src/app');
const { expirePendingReviews } = require('../src/services/gate');

let server, base;
const GATE = { 'X-Gate-Key': 'test-gate-key-0123456789' };

async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const login = async (l, p) => (await call('POST', '/api/auth/login', { body: { login: l, password: p } })).body.token;
const gateEvent = (gateId, plateRead, confidence, snapshotKey = 'snap/test.jpg') =>
  call('POST', '/api/gate/events', { headers: GATE, body: { gateId, plateRead, confidence, snapshotKey } });
const scalar = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];

let admin, driver1, driver2, entryGate, exitGate, smallEntry, smallExit;

before(async () => {
  await migrate({ reset: true, quiet: true });
  await seed({ quiet: true });
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  admin = await login('admin@parkvision.test', 'Admin#2026');
  driver1 = await login('driver1@parkvision.test', 'Driver#2026');
  driver2 = await login('+96170000003', 'Driver#2026'); // log in by phone
  const gate = async (loc, dir) => scalar(
    `SELECT g.gate_id FROM gates g JOIN parking_lots p ON p.lot_id = g.lot_id JOIN locations l ON l.location_id = p.location_id
     WHERE l.name = @l AND g.direction = @d`, { l: loc, d: dir });
  entryGate = await gate('Beirut', 'entry');
  exitGate = await gate('Beirut', 'exit');
  smallEntry = await gate('Head Office', 'entry');
  smallExit = await gate('Head Office', 'exit');
});
after(async () => { await new Promise((r) => server.close(r)); await db.close(); });

describe('authentication', () => {
  test('sign-up with valid data -> 201, token, no password hash, row persisted', async () => {
    const entity = await scalar("SELECT entity_id FROM entities WHERE name = 'LIU'");
    const r = await call('POST', '/api/auth/signup', { body: { fullName: 'New Driver', email: 'New.Driver@Example.test', phone: '+961 70 111 222', password: 'Sup3rSecret', entityId: entity } });
    assert.equal(r.status, 201);
    assert.ok(r.body.token);
    assert.equal(r.body.user.email, 'new.driver@example.test');
    assert.equal(r.body.user.role, 'driver');
    assert.equal(JSON.stringify(r.body).includes('password'), false);
    const row = (await db.query('SELECT password_hash, phone FROM users WHERE email = @e', { e: 'new.driver@example.test' })).rows[0];
    assert.match(row.password_hash, /^\$2[aby]\$/, 'stored as a bcrypt hash');
    assert.equal(row.phone, '+96170111222');
  });
  test('sign-up validation -> 400 with field details', async () => {
    const r = await call('POST', '/api/auth/signup', { body: { fullName: '', email: 'nope', phone: '12', password: 'short', entityId: 'x' } });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'validation_error');
    const fields = r.body.details.map((d) => d.field);
    for (const f of ['email', 'entityId', 'fullName', 'password', 'phone']) assert.ok(fields.includes(f), `${f} reported`);
  });
  test('duplicate e-mail -> 409, duplicate phone -> 409, unknown entity -> 422', async () => {
    const ok = { fullName: 'Dup', email: 'dup@example.test', phone: '+96170222333', password: 'Sup3rSecret', entityId: 1 };
    assert.equal((await call('POST', '/api/auth/signup', { body: ok })).status, 201);
    assert.equal((await call('POST', '/api/auth/signup', { body: { ...ok, phone: '+96170222334' } })).body.error, 'email_taken');
    assert.equal((await call('POST', '/api/auth/signup', { body: { ...ok, email: 'dup2@example.test' } })).body.error, 'phone_taken');
    assert.equal((await call('POST', '/api/auth/signup', { body: { ...ok, email: 'dup3@example.test', phone: '+96170222335', entityId: 9999 } })).status, 422);
  });
  test('a caller cannot make themselves admin at sign-up', async () => {
    const r = await call('POST', '/api/auth/signup', { body: { fullName: 'Sneaky', email: 'sneaky@example.test', phone: '+96170333444', password: 'Sup3rSecret', entityId: 1, role: 'admin' } });
    assert.equal(r.body.user.role, 'driver');
  });
  test('login wrong password / unknown user -> same 401', async () => {
    const a = await call('POST', '/api/auth/login', { body: { login: 'driver1@parkvision.test', password: 'wrong-pass1' } });
    const b = await call('POST', '/api/auth/login', { body: { login: 'ghost@parkvision.test', password: 'wrong-pass1' } });
    assert.equal(a.status, 401); assert.equal(b.status, 401);
    assert.deepEqual(a.body, b.body);
  });
  test('SQL injection text is treated as data', async () => {
    const r = await call('POST', '/api/auth/login', { body: { login: "' OR 1=1 --", password: "' OR '1'='1" } });
    assert.equal(r.status, 401);
    assert.ok(await scalar('SELECT COUNT(*) FROM users') >= 3);
  });
  test('login records last_login_at; /auth/me works with a token', async () => {
    const me = await call('GET', '/api/auth/me', { token: driver1 });
    assert.equal(me.status, 200);
    assert.equal(me.body.email, 'driver1@parkvision.test');
    assert.ok(await scalar("SELECT last_login_at FROM users WHERE email = 'driver1@parkvision.test'"));
  });
  test('missing, malformed and tampered tokens -> 401', async () => {
    assert.equal((await call('GET', '/api/me/vehicles')).status, 401);
    assert.equal((await call('GET', '/api/me/vehicles', { token: 'abc.def.ghi' })).status, 401);
    assert.equal((await call('GET', '/api/me/vehicles', { token: driver1.slice(0, -3) + 'abc' })).status, 401);
  });
  test('malformed JSON -> 400 invalid_json', async () => {
    const r = await call('POST', '/api/auth/login', { body: '{"login": ' });
    assert.equal(r.status, 400); assert.equal(r.body.error, 'invalid_json');
  });
  test('unknown route -> 404 JSON', async () => {
    const r = await call('GET', '/api/nope');
    assert.equal(r.status, 404); assert.equal(r.body.error, 'not_found');
  });
});

describe('vehicles (driver) and approval (admin)', () => {
  let vehicleId;
  test('register plate -> 201 pending, normalised, persisted; unauthenticated -> 401', async () => {
    assert.equal((await call('POST', '/api/vehicles', { body: { plateNumber: 'A 1' } })).status, 401);
    const r = await call('POST', '/api/vehicles', { token: driver1, body: { plateNumber: '  c   55555 ', makeModel: 'Honda Civic', color: 'Blue' } });
    assert.equal(r.status, 201);
    assert.equal(r.body.status, 'pending');
    assert.equal(r.body.plateNumber, 'C 55555');
    vehicleId = r.body.id;
    assert.equal(await scalar('SELECT plate_number FROM vehicles WHERE vehicle_id = @id', { id: vehicleId }), 'C 55555');
    const list = await call('GET', '/api/me/vehicles', { token: driver1 });
    assert.ok(list.body.some((x) => x.id === vehicleId));
  });
  test('empty / invalid plate -> 400; duplicate plate -> 409', async () => {
    assert.equal((await call('POST', '/api/vehicles', { token: driver1, body: { plateNumber: '' } })).status, 400);
    assert.equal((await call('POST', '/api/vehicles', { token: driver1, body: { plateNumber: 'B 12; DROP TABLE users' } })).status, 400);
    assert.equal((await call('POST', '/api/vehicles', { token: driver1, body: {} })).status, 400);
    const dup = await call('POST', '/api/vehicles', { token: driver2, body: { plateNumber: 'c 55555' } });
    assert.equal(dup.status, 409); assert.equal(dup.body.error, 'plate_taken');
  });
  test('driver cannot use admin endpoints -> 403; no token -> 401', async () => {
    assert.equal((await call('PATCH', `/api/admin/vehicles/${vehicleId}`, { token: driver1, body: { status: 'approved' } })).status, 403);
    assert.equal((await call('GET', '/api/admin/vehicles', { token: driver1 })).status, 403);
    assert.equal((await call('GET', '/api/admin/overview')).status, 401);
    assert.equal(await scalar('SELECT status FROM vehicles WHERE vehicle_id = @id', { id: vehicleId }), 'pending', 'unchanged');
  });
  test('admin cannot use driver endpoints -> 403', async () => {
    assert.equal((await call('POST', '/api/vehicles', { token: admin, body: { plateNumber: 'ADM 1' } })).status, 403);
  });
  test('admin lists pending vehicles with owner details', async () => {
    const r = await call('GET', '/api/admin/vehicles?status=pending&q=55555', { token: admin });
    assert.equal(r.status, 200);
    assert.equal(r.body.length, 1);
    assert.equal(r.body[0].ownerEmail, 'driver1@parkvision.test');
    assert.equal((await call('GET', '/api/admin/vehicles?status=bogus', { token: admin })).status, 400);
  });
  test('reject needs a reason (422); reject persists, writes admin_actions and a notification', async () => {
    assert.equal((await call('PATCH', `/api/admin/vehicles/${vehicleId}`, { token: admin, body: { status: 'rejected' } })).body.error, 'reason_required');
    const r = await call('PATCH', `/api/admin/vehicles/${vehicleId}`, { token: admin, body: { status: 'rejected', rejectionReason: 'Photo unreadable' } });
    assert.equal(r.status, 200); assert.equal(r.body.status, 'rejected');
    assert.equal(await scalar("SELECT COUNT(*) FROM admin_actions WHERE vehicle_id = @id AND action = 'reject'", { id: vehicleId }), 1);
    const n = await call('GET', '/api/me/notifications', { token: driver1 });
    assert.equal(n.body[0].type, 'rejected');
    assert.match(n.body[0].body, /Photo unreadable/);
  });
  test('invalid transitions -> 409; approve, block, unblock; unknown vehicle -> 404', async () => {
    assert.equal((await call('PATCH', `/api/admin/vehicles/${vehicleId}`, { token: admin, body: { status: 'blocked' } })).body.error, 'invalid_transition');
    const t2 = await call('GET', '/api/admin/vehicles?q=T 987654', { token: admin });
    const id2 = t2.body[0].id;
    assert.equal((await call('PATCH', `/api/admin/vehicles/${id2}`, { token: admin, body: { status: 'approved' } })).body.status, 'approved');
    assert.equal((await call('PATCH', `/api/admin/vehicles/${id2}`, { token: admin, body: { status: 'blocked', rejectionReason: 'Misuse' } })).body.status, 'blocked');
    assert.equal((await call('PATCH', `/api/admin/vehicles/${id2}`, { token: admin, body: { status: 'approved' } })).body.status, 'approved');
    assert.deepEqual((await db.query('SELECT action FROM admin_actions WHERE vehicle_id = @id ORDER BY action_id', { id: id2 })).rows.map((r) => r.action), ['approve', 'block', 'unblock']);
    assert.equal((await call('PATCH', '/api/admin/vehicles/99999', { token: admin, body: { status: 'approved' } })).status, 404);
  });
  test('changing entity sends approved plates back to pending', async () => {
    const demo = await scalar("SELECT entity_id FROM entities WHERE name = 'Demo Company'");
    const liu = await scalar("SELECT entity_id FROM entities WHERE name = 'LIU'");
    const before = (await call('GET', '/api/me/vehicles', { token: driver2 })).body.find((x) => x.plateNumber === 'T 987654');
    assert.equal(before.status, 'approved');
    const r = await call('PATCH', '/api/me/entity', { token: driver2, body: { entityId: demo } });
    assert.equal(r.body.vehiclesReset, 1);
    assert.equal((await call('GET', '/api/me/vehicle', { token: driver2 })).body.status, 'pending');
    assert.equal((await call('PATCH', '/api/me/entity', { token: driver2, body: { entityId: 9999 } })).status, 422);
    // put things back for the gate tests
    await call('PATCH', '/api/me/entity', { token: driver2, body: { entityId: liu } });
    await call('PATCH', `/api/admin/vehicles/${before.id}`, { token: admin, body: { status: 'approved' } });
  });
});

describe('catalog and data isolation', () => {
  test('entities are public; locations/lots need a token', async () => {
    assert.equal((await call('GET', '/api/entities')).body.length, 2);
    assert.equal((await call('GET', '/api/locations')).status, 401);
  });
  test('driver sees only own entity locations and cannot read lots of another entity', async () => {
    const locs = await call('GET', '/api/locations?entityId=2', { token: driver1 });
    assert.deepEqual(locs.body.map((l) => l.name).sort(), ['Beirut', 'Tripoli']);
    const head = await scalar("SELECT location_id FROM locations WHERE name = 'Head Office'");
    assert.equal((await call('GET', `/api/lots?locationId=${head}`, { token: driver1 })).status, 403);
    const beirut = await scalar("SELECT location_id FROM locations WHERE name = 'Beirut'");
    const lots = await call('GET', `/api/lots?locationId=${beirut}`, { token: driver1 });
    assert.equal(lots.body[0].totalSlots, 20);
    assert.equal((await call('GET', `/api/lots?locationId=${head}`, { token: admin })).status, 200);
  });
  test("a driver cannot mark another driver's notification", async () => {
    const id = await scalar("SELECT TOP 1 notification_id FROM notifications n JOIN users u ON u.user_id = n.user_id WHERE u.email = 'driver1@parkvision.test'");
    assert.equal((await call('PATCH', `/api/me/notifications/${id}/read`, { token: driver2 })).status, 404);
    assert.equal((await call('PATCH', `/api/me/notifications/${id}/read`, { token: driver1 })).body.isRead, true);
  });
  test('admin creates entity and location; validation and duplicates handled', async () => {
    const e = await call('POST', '/api/admin/entities', { token: admin, body: { name: 'New Org' } });
    assert.equal(e.status, 201);
    assert.equal((await call('POST', '/api/admin/entities', { token: admin, body: { name: 'New Org' } })).body.error, 'entity_exists');
    assert.equal((await call('POST', '/api/admin/entities', { token: admin, body: { name: '' } })).status, 400);
    assert.equal((await call('POST', '/api/admin/entities', { token: driver1, body: { name: 'Hack' } })).status, 403);
    assert.equal((await call('POST', '/api/admin/locations', { token: admin, body: { entityId: e.body.id, name: 'Main' } })).status, 201);
  });
});

describe('gate logic', () => {
  const lotOcc = (loc) => scalar(
    'SELECT occupied_slots FROM parking_lots p JOIN locations l ON l.location_id = p.location_id WHERE l.name = @n', { n: loc });

  test('gate endpoint needs the gate key and valid data', async () => {
    const r = await call('POST', '/api/gate/events', { body: { gateId: entryGate, plateRead: 'B 123456', confidence: 99, snapshotKey: 'x' } });
    assert.equal(r.status, 401);
    assert.equal((await call('POST', '/api/gate/events', { token: admin, headers: { 'X-Gate-Key': 'wrong' }, body: {} })).status, 401);
    assert.equal((await gateEvent(entryGate, 'B 123456', 150)).status, 400);
    assert.equal((await call('POST', '/api/gate/events', { headers: GATE, body: { gateId: entryGate, plateRead: 'B 123456', confidence: 90 } })).status, 400, 'snapshot key is required');
    assert.equal((await gateEvent(9999, 'B 123456', 90)).status, 404);
  });
  test('unregistered plate -> denied, logged, no visit', async () => {
    const r = await gateEvent(entryGate, 'Z 999999', 95);
    assert.equal(r.status, 201); assert.equal(r.body.decision, 'denied'); assert.equal(r.body.reason, 'unregistered_plate');
    assert.equal(await scalar('SELECT decision FROM gate_events WHERE event_id = @id', { id: r.body.eventId }), 'denied');
  });
  test('rejected plate -> denied', async () => {
    const r = await gateEvent(entryGate, 'C 55555', 95);
    assert.equal(r.body.decision, 'denied'); assert.equal(r.body.reason, 'vehicle_rejected');
  });
  test('approved plate at >= 80% -> opened, visit created, slot taken, notification sent', async () => {
    const before = await lotOcc('Beirut');
    const r = await gateEvent(entryGate, 'b 123456', 92.5);
    assert.equal(r.body.decision, 'opened');
    assert.equal(await lotOcc('Beirut'), before + 1);
    assert.equal(await scalar("SELECT COUNT(*) FROM visits WHERE status = 'open'"), 1);
    assert.ok(await scalar('SELECT opened_at FROM gate_events WHERE event_id = @id', { id: r.body.eventId }));
    const n = await call('GET', '/api/me/notifications', { token: driver1 });
    assert.ok(n.body.some((x) => x.type === 'entry'));
    const visits = await call('GET', '/api/me/visits', { token: driver1 });
    assert.equal(visits.body.length, 1); assert.equal(visits.body[0].status, 'open'); assert.equal(visits.body[0].location, 'Beirut');
    assert.equal((await call('GET', '/api/me/visits', { token: driver2 })).body.length, 0, 'other drivers do not see it');
  });
  test('same car entering twice -> denied already_inside', async () => {
    const r = await gateEvent(entryGate, 'B 123456', 95);
    assert.equal(r.body.reason, 'already_inside');
  });
  test('exit always opens: closes the visit, frees the slot, stores duration', async () => {
    const before = await lotOcc('Beirut');
    const r = await gateEvent(exitGate, 'B 123456', 88);
    assert.equal(r.body.decision, 'opened'); assert.equal(r.body.flagged, false);
    assert.equal(await lotOcc('Beirut'), before - 1);
    const v = (await call('GET', '/api/me/visits', { token: driver1 })).body[0];
    assert.equal(v.status, 'closed'); assert.ok(v.exitedAt); assert.equal(v.durationMin, 0);
  });
  test('exit with no open visit still opens but is flagged; slot count never goes negative', async () => {
    const r = await gateEvent(exitGate, 'B 123456', 88);
    assert.equal(r.body.decision, 'opened'); assert.equal(r.body.flagged, true);
    assert.ok(await lotOcc('Beirut') >= 0);
  });
  test('full lot -> denied lot_full (no overbooking)', async () => {
    for (const p of ['H 1', 'H 2', 'H 3']) {
      const v = await call('POST', '/api/vehicles', { token: driver2, body: { plateNumber: p } });
      await call('PATCH', `/api/admin/vehicles/${v.body.id}`, { token: admin, body: { status: 'approved' } });
    }
    assert.equal((await gateEvent(smallEntry, 'H 1', 90)).body.decision, 'opened');
    assert.equal((await gateEvent(smallEntry, 'H 2', 90)).body.decision, 'opened');
    const r = await gateEvent(smallEntry, 'H 3', 90);
    assert.equal(r.body.decision, 'denied'); assert.equal(r.body.reason, 'lot_full');
    assert.equal(await lotOcc('Head Office'), 2);
  });
  test('concurrent entries never exceed the slot count', async () => {
    await gateEvent(smallExit, 'H 1', 90);
    await gateEvent(smallExit, 'H 2', 90);
    assert.equal(await lotOcc('Head Office'), 0);
    const results = await Promise.all(['H 1', 'H 2', 'H 3'].map((p) => gateEvent(smallEntry, p, 95)));
    assert.equal(results.filter((r) => r.body.decision === 'opened').length, 2);
    assert.equal(await lotOcc('Head Office'), 2);
  });
  test('blocked plate -> denied', async () => {
    const v = (await call('GET', '/api/admin/vehicles?q=H 3', { token: admin })).body[0];
    await call('PATCH', `/api/admin/vehicles/${v.id}`, { token: admin, body: { status: 'blocked' } });
    assert.equal((await gateEvent(entryGate, 'H 3', 95)).body.reason, 'vehicle_blocked');
  });

  test('low confidence -> review pending, never auto-opened; admin opens with corrected plate', async () => {
    const r = await gateEvent(entryGate, 'B 12345', 61);
    assert.equal(r.body.decision, 'review'); assert.equal(r.body.timeoutSeconds, 2);
    const ov = await call('GET', '/api/admin/overview', { token: admin });
    assert.ok(ov.body.openAlerts >= 1);
    assert.equal((await call('POST', `/api/admin/gate-events/${r.body.eventId}/review`, { token: driver1, body: { open: true } })).status, 403);
    const bad = await call('POST', `/api/admin/gate-events/${r.body.eventId}/review`, { token: admin, body: { open: true, correctedPlate: 'NOPE 1' } });
    assert.equal(bad.body.error, 'no_matching_vehicle');
    assert.equal(await scalar('SELECT outcome FROM manual_reviews WHERE event_id = @id', { id: r.body.eventId }), 'pending', 'failed attempt rolled back');
    const ok = await call('POST', `/api/admin/gate-events/${r.body.eventId}/review`, { token: admin, body: { open: true, correctedPlate: 'b 123456' } });
    assert.equal(ok.status, 200); assert.equal(ok.body.decision, 'opened');
    const ev = (await db.query('SELECT decision, decided_by, visit_id, vehicle_id FROM gate_events WHERE event_id = @id', { id: r.body.eventId })).rows[0];
    assert.equal(ev.decision, 'opened'); assert.equal(ev.decided_by, 'admin'); assert.ok(ev.visit_id && ev.vehicle_id);
    assert.equal((await call('POST', `/api/admin/gate-events/${r.body.eventId}/review`, { token: admin, body: { open: false } })).body.error, 'already_resolved');
    await gateEvent(exitGate, 'B 123456', 90); // tidy
  });
  test('no plate found -> review; admin denies', async () => {
    const r = await gateEvent(entryGate, null, null);
    assert.equal(r.body.decision, 'review');
    const d = await call('POST', `/api/admin/gate-events/${r.body.eventId}/review`, { token: admin, body: { open: false } });
    assert.equal(d.body.decision, 'denied');
    assert.equal(await scalar('SELECT outcome FROM manual_reviews WHERE event_id = @id', { id: r.body.eventId }), 'denied');
  });
  test('unreviewed low-confidence read is auto-denied by the server after the timeout', async () => {
    const r = await gateEvent(entryGate, 'B 123456', 50);
    await new Promise((res) => setTimeout(res, 2300));
    assert.equal(await expirePendingReviews() >= 1, true);
    const row = (await db.query('SELECT e.decision, e.decided_by, mr.outcome FROM gate_events e JOIN manual_reviews mr ON mr.event_id = e.event_id WHERE e.event_id = @id', { id: r.body.eventId })).rows[0];
    assert.deepEqual({ ...row }, { decision: 'denied', decided_by: 'timeout', outcome: 'timed_out' });
    assert.equal((await call('POST', `/api/admin/gate-events/${r.body.eventId}/review`, { token: admin, body: { open: true } })).body.error, 'already_resolved');
  });
});

describe('admin reads', () => {
  test('overview numbers', async () => {
    const r = await call('GET', '/api/admin/overview', { token: admin });
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 32);
    assert.equal(r.body.free + (await scalar('SELECT SUM(occupied_slots) FROM parking_lots')), 32);
    assert.ok(r.body.entriesToday >= 1);
  });
  test('gate log filters and validation', async () => {
    const all = await call('GET', '/api/admin/gate-events', { token: admin });
    assert.ok(all.body.length > 5);
    const denied = await call('GET', '/api/admin/gate-events?decision=denied', { token: admin });
    assert.ok(denied.body.every((e) => e.decision === 'denied'));
    assert.equal((await call('GET', '/api/admin/gate-events?decision=maybe', { token: admin })).status, 400);
    assert.equal((await call('GET', '/api/admin/gate-events?date=2001-01-01', { token: admin })).body.length, 0);
    assert.equal((await call('GET', '/api/admin/gate-events?date=31-12-2026', { token: admin })).status, 400);
    assert.equal((await call('GET', '/api/admin/gate-events', { token: driver1 })).status, 403);
  });
  test('reports: totals, per-day, accuracy, bad range', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const r = await call('GET', `/api/admin/reports?from=${today}&to=${today}`, { token: admin });
    assert.equal(r.status, 200);
    assert.ok(r.body.totals.entries >= 1);
    assert.equal(r.body.perDay.length, 1);
    assert.ok(r.body.accuracy.reads > 0);
    assert.equal((await call('GET', `/api/admin/reports?from=${today}&to=2000-01-01`, { token: admin })).body.error, 'bad_range');
    assert.equal((await call('GET', '/api/admin/reports', { token: admin })).status, 400);
  });
});

describe('secure handling', () => {
  test('security headers set, no framework banner', async () => {
    const res = await fetch(base + '/api/health');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });
  test('oversized body -> 413', async () => {
    const r = await call('POST', '/api/auth/login', { body: JSON.stringify({ login: 'a', password: 'x'.repeat(20000) }) });
    assert.equal(r.status, 413);
  });
  test('database enforces rules even if the API were bypassed', async () => {
    await assert.rejects(db.query("UPDATE parking_lots SET occupied_slots = total_slots + 1 WHERE lot_id = 1"), /CK_lots_slots/);
    await assert.rejects(db.query("INSERT INTO users (entity_id, full_name, email, phone, password_hash, role) VALUES (NULL, 'x', 'x@x.test', '+9617999', 'h', 'driver')"), /CK_users_entity_by_role/);
    await assert.rejects(db.query("UPDATE vehicles SET status = 'weird' WHERE vehicle_id = 1"), /CK_vehicles_status/);
  });
});

describe('update and delete (completing CRUD)', () => {
  let dv; // a disposable driver and vehicle
  test('driver edits own vehicle; changing the plate sends it back to pending', async () => {
    const reg = await call('POST', '/api/vehicles', { token: driver2, body: { plateNumber: 'E 4000', color: 'Red' } });
    dv = reg.body.id;
    await call('PATCH', `/api/admin/vehicles/${dv}`, { token: admin, body: { status: 'approved' } });
    const color = await call('PATCH', `/api/vehicles/${dv}`, { token: driver2, body: { color: 'Green' } });
    assert.equal(color.body.color, 'Green'); assert.equal(color.body.status, 'approved', 'colour change keeps approval');
    const plate = await call('PATCH', `/api/vehicles/${dv}`, { token: driver2, body: { plateNumber: 'e 4001' } });
    assert.equal(plate.body.plateNumber, 'E 4001'); assert.equal(plate.body.status, 'pending');
    assert.equal(await scalar('SELECT plate_number FROM vehicles WHERE vehicle_id = @id', { id: dv }), 'E 4001');
  });
  test("a driver cannot edit or delete someone else's vehicle; empty edit -> 400; duplicate plate -> 409", async () => {
    assert.equal((await call('PATCH', `/api/vehicles/${dv}`, { token: driver1, body: { color: 'Pink' } })).status, 404);
    assert.equal((await call('DELETE', `/api/vehicles/${dv}`, { token: driver1 })).status, 404);
    assert.equal((await call('PATCH', `/api/vehicles/${dv}`, { token: driver2, body: {} })).status, 400);
    assert.equal((await call('PATCH', `/api/vehicles/${dv}`, { token: driver2, body: { plateNumber: 'B 123456' } })).body.error, 'plate_taken');
    assert.equal((await call('DELETE', `/api/vehicles/${dv}`)).status, 401);
  });
  test('a rejected vehicle can be fixed and resubmitted (back to pending, reason cleared)', async () => {
    const id = (await call('GET', '/api/me/vehicles', { token: driver1 })).body.find((x) => x.plateNumber === 'C 55555').id;
    const r = await call('PATCH', `/api/vehicles/${id}`, { token: driver1, body: { makeModel: 'Honda Civic 2020' } });
    assert.equal(r.body.status, 'pending'); assert.equal(r.body.rejectionReason, null);
  });
  test('delete: a vehicle without history is removed (204); one with history -> 409 in_use', async () => {
    assert.equal((await call('DELETE', `/api/vehicles/${dv}`, { token: driver2 })).body.error, 'in_use', 'it was approved once: admin_actions keep it');
    const fresh = (await call('POST', '/api/vehicles', { token: driver2, body: { plateNumber: 'E 5000' } })).body.id;
    assert.equal((await call('DELETE', `/api/vehicles/${fresh}`, { token: driver2 })).status, 204);
    assert.equal(await scalar('SELECT COUNT(*) FROM vehicles WHERE vehicle_id = @id', { id: fresh }), 0);
    const used = (await call('GET', '/api/me/vehicles', { token: driver1 })).body.find((x) => x.plateNumber === 'B 123456');
    assert.equal((await call('DELETE', `/api/vehicles/${used.id}`, { token: driver1 })).body.error, 'in_use');
  });
  test('profile update, duplicate phone -> 409, account deletion needs the password and no vehicles', async () => {
    const su = await call('POST', '/api/auth/signup', { body: { fullName: 'Temp User', email: 'temp@example.test', phone: '+96170555666', password: 'Sup3rSecret', entityId: 1 } });
    const t = su.body.token;
    assert.equal((await call('PATCH', '/api/me/profile', { token: t, body: { fullName: 'Temp Renamed' } })).body.fullName, 'Temp Renamed');
    assert.equal((await call('PATCH', '/api/me/profile', { token: t, body: { phone: '+96170000002' } })).body.error, 'phone_taken');
    assert.equal((await call('DELETE', '/api/me', { token: t, body: { password: 'wrong-pass1' } })).status, 401);
    await call('POST', '/api/vehicles', { token: t, body: { plateNumber: 'TMP 1' } });
    assert.equal((await call('DELETE', '/api/me', { token: t, body: { password: 'Sup3rSecret' } })).body.error, 'account_has_vehicles');
    const vid = (await call('GET', '/api/me/vehicles', { token: t })).body[0].id;
    await call('DELETE', `/api/vehicles/${vid}`, { token: t });
    assert.equal((await call('DELETE', '/api/me', { token: t, body: { password: 'Sup3rSecret' } })).status, 204);
    assert.equal(await scalar("SELECT COUNT(*) FROM users WHERE email = 'temp@example.test'"), 0);
    assert.equal((await call('GET', '/api/auth/me', { token: t })).status, 401, 'token no longer maps to an account');
  });
  test('admin reads all lots and all gates; a driver must name a location', async () => {
    const lots = await call('GET', '/api/lots', { token: admin });
    assert.equal(lots.body.length, 3); assert.ok(lots.body[0].locationId);
    assert.equal((await call('GET', '/api/lots', { token: driver1 })).status, 400);
    const gates = await call('GET', '/api/admin/gates', { token: admin });
    assert.equal(gates.body.length, 6);
    assert.equal((await call('GET', '/api/admin/gates', { token: driver1 })).status, 403);
  });
  test('admin lists users without password hashes; drivers cannot', async () => {
    const r = await call('GET', '/api/admin/users?role=driver', { token: admin });
    assert.equal(r.status, 200); assert.ok(r.body.length >= 2);
    assert.equal(JSON.stringify(r.body).includes('password'), false);
    assert.equal((await call('GET', '/api/admin/users', { token: driver1 })).status, 403);
  });
});

describe('what the driver app needs', () => {
  test('phone numbers in any common format sign up and log in as the same number', async () => {
    const su = await call('POST', '/api/auth/signup', { body: { fullName: 'Phone Test', email: 'phone.test@example.test', phone: '070 777 888', password: 'Sup3rSecret', entityId: 1 } });
    assert.equal(su.status, 201); assert.equal(su.body.user.phone, '+96170777888');
    for (const typed of ['+961 70 777 888', '00961 70 777 888', '70777888', '070777888']) {
      assert.equal((await call('POST', '/api/auth/login', { body: { login: typed, password: 'Sup3rSecret' } })).status, 200, typed);
    }
    assert.equal((await call('POST', '/api/auth/signup', { body: { fullName: 'Same', email: 'same@example.test', phone: '+961 70 777 888', password: 'Sup3rSecret', entityId: 1 } })).body.error, 'phone_taken');
  });
  test('entities, locations and lots carry the extra details', async () => {
    const e = await call('POST', '/api/admin/entities', { token: admin, body: { name: 'Typed Org', type: 'mall' } });
    assert.equal(e.body.type, 'mall');
    assert.equal((await call('POST', '/api/admin/entities', { token: admin, body: { name: 'Bad Type Org', type: 'castle' } })).status, 400);
    assert.equal((await call('GET', '/api/entities')).body.find((x) => x.name === 'LIU').type, 'company', 'default type');
    const locs = await call('GET', '/api/locations', { token: driver1 });
    assert.ok('officePhone' in locs.body[0] && 'officeEmail' in locs.body[0]);
    const lots = await call('GET', '/api/lots', { token: admin });
    assert.ok('description' in lots.body[0]);
  });
  test('visits include entry gate, exit gate and confidence', async () => {
    const entry = await gateEvent(entryGate, 'B 123456', 91);
    await gateEvent(exitGate, 'B 123456', 87);
    const v = (await call('GET', '/api/me/visits', { token: driver1 })).body[0];
    assert.equal(v.entryGate, 'Entry gate'); assert.equal(v.exitGate, 'Exit gate'); assert.equal(v.confidence, 91);
    assert.ok(entry.body.eventId && v.locationId);
  });
  test('mark all notifications read', async () => {
    const r = await call('PATCH', '/api/me/notifications/read', { token: driver1 });
    assert.equal(r.status, 200);
    const list = await call('GET', '/api/me/notifications', { token: driver1 });
    assert.ok(list.body.length > 0 && list.body.every((n) => n.isRead));
    assert.equal((await call('PATCH', '/api/me/notifications/read')).status, 401);
  });
  test('change password: wrong current -> 401, weak new -> 400, success -> old password stops working', async () => {
    const su = await call('POST', '/api/auth/signup', { body: { fullName: 'Pw Test', email: 'pw.test@example.test', phone: '+96170888999', password: 'Sup3rSecret', entityId: 1 } });
    const t = su.body.token;
    assert.equal((await call('PATCH', '/api/me/password', { token: t, body: { currentPassword: 'wrong-pass1', newPassword: 'Another1234' } })).status, 401);
    assert.equal((await call('PATCH', '/api/me/password', { token: t, body: { currentPassword: 'Sup3rSecret', newPassword: 'short' } })).status, 400);
    assert.equal((await call('PATCH', '/api/me/password', { token: t, body: { currentPassword: 'Sup3rSecret', newPassword: 'Another1234' } })).status, 200);
    assert.equal((await call('POST', '/api/auth/login', { body: { login: 'pw.test@example.test', password: 'Sup3rSecret' } })).status, 401);
    assert.equal((await call('POST', '/api/auth/login', { body: { login: 'pw.test@example.test', password: 'Another1234' } })).status, 200);
  });
});
