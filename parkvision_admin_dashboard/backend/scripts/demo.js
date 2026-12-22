// Live demo for the screencast. Needs the server running (npm start) and `npm run db:reset` done first.
// Usage: node scripts/demo.js        (uses PORT and GATE_API_KEY from .env)
require('dotenv').config({ quiet: true });
const base = `http://localhost:${process.env.PORT || 4000}/api`;
const gateKey = process.env.GATE_API_KEY;

let step = 0;
async function call(label, method, path, { token, body, headers, expect } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  const ok = expect === undefined || res.status === expect;
  const shown = json && json.token ? { ...json, token: json.token.slice(0, 16) + '...' } : json;
  console.log(`\n${++step}. ${label}\n   ${method} /api${path}  ->  ${res.status} ${ok ? 'OK' : `(EXPECTED ${expect})`}`);
  console.log('   ' + JSON.stringify(shown).slice(0, 300));
  if (!ok) process.exitCode = 1;
  return json;
}

(async () => {
  const entities = await call('Public list of entities (sign-up picker)', 'GET', '/entities', { expect: 200 });
  const liu = entities.find((e) => e.name === 'Lebanese International University').id;

  console.log('\n=== AUTHENTICATION ===');
  const stamp = Date.now() % 1000000;
  const signup = await call('Sign up a new driver (valid)', 'POST', '/auth/signup', {
    expect: 201, body: { fullName: 'Demo Driver', email: `demo${stamp}@example.test`, phone: `+9617${String(stamp).padStart(7, '0')}`, password: 'Demo#12345', entityId: liu } });
  await call('Sign up with empty name / bad e-mail / short password', 'POST', '/auth/signup', {
    expect: 400, body: { fullName: '', email: 'not-an-email', phone: '+96170000009', password: 'abc', entityId: liu } });
  await call('Sign up with an e-mail that already exists', 'POST', '/auth/signup', {
    expect: 409, body: { fullName: 'Again', email: `demo${stamp}@example.test`, phone: '+96170999999', password: 'Demo#12345', entityId: liu } });
  await call('Login with a wrong password', 'POST', '/auth/login', { expect: 401, body: { login: 'john.doe@gmail.com', password: 'wrong-pass1' } });
  await call('SQL-injection attempt in the login field', 'POST', '/auth/login', { expect: 401, body: { login: "' OR 1=1 --", password: 'x' } });
  const d1 = (await call('John Doe (driver) logs in', 'POST', '/auth/login', { expect: 200, body: { login: 'john.doe@gmail.com', password: 'admin' } })).token;
  const adm = (await call('Admin logs in', 'POST', '/auth/login', { expect: 200, body: { login: 'admin@parkvision.test', password: 'Admin#2026' } })).token;

  console.log('\n=== UNAUTHORISED ACTIONS ARE REJECTED ===');
  await call('No token at all', 'POST', '/vehicles', { expect: 401, body: { plateNumber: 'D 100' } });
  await call('Driver tries an admin-only action (list vehicles)', 'GET', '/admin/vehicles', { token: d1, expect: 403 });
  await call('Driver tries to approve a plate', 'PATCH', '/admin/vehicles/2', { token: d1, expect: 403, body: { status: 'approved' } });
  await call('Gate endpoint without the gate key', 'POST', '/gate/events', { expect: 401, body: { gateId: 1, plateRead: 'B 123456', confidence: 99, snapshotKey: 'x' } });

  console.log('\n=== CREATE -> PERSIST -> ROLE-CONTROLLED UPDATE ===');
  await call('Register a plate with an empty plate number', 'POST', '/vehicles', { token: signup.token, expect: 400, body: { plateNumber: '' } });
  const veh = await call('Register a valid plate', 'POST', '/vehicles', { token: signup.token, expect: 201, body: { plateNumber: `d ${stamp}`, makeModel: 'Mazda 3', color: 'Grey' } });
  await call('Same plate again', 'POST', '/vehicles', { token: d1, expect: 409, body: { plateNumber: `D ${stamp}` } });
  await call('READ BACK: the driver sees the vehicle (it was saved)', 'GET', '/me/vehicle', { token: signup.token, expect: 200 });
  await call('Admin lists pending vehicles', 'GET', '/admin/vehicles?status=pending', { token: adm, expect: 200 });
  await call('Admin rejects without a reason', 'PATCH', `/admin/vehicles/${veh.id}`, { token: adm, expect: 422, body: { status: 'rejected' } });
  await call('Admin approves', 'PATCH', `/admin/vehicles/${veh.id}`, { token: adm, expect: 200, body: { status: 'approved' } });
  await call('READ BACK: the driver got an "approved" notification', 'GET', '/me/notifications', { token: signup.token, expect: 200 });

  console.log('\n=== GATE (BR-04 .. BR-06) ===');
  await call('Entry gate, unregistered plate', 'POST', '/gate/events', { headers: { 'X-Gate-Key': gateKey }, expect: 201, body: { gateId: 1, plateRead: 'Z 999999', confidence: 95, snapshotKey: 'demo/1.jpg' } });
  const entry = await call('Entry gate, approved plate at 93%', 'POST', '/gate/events', { headers: { 'X-Gate-Key': gateKey }, expect: 201, body: { gateId: 1, plateRead: `D ${stamp}`, confidence: 93, snapshotKey: 'demo/2.jpg' } });
  await call('READ BACK: visit history shows the open visit', 'GET', '/me/visits', { token: signup.token, expect: 200 });
  await call('Entry gate, Rami Saab plate read at only 62% goes to admin review', 'POST', '/gate/events', { headers: { 'X-Gate-Key': gateKey }, expect: 201, body: { gateId: 1, plateRead: 'G 554321', confidence: 62, snapshotKey: 'demo/3.jpg' } })
    .then((r) => call('Admin opens it after correcting nothing', 'POST', `/admin/gate-events/${r.eventId}/review`, { token: adm, expect: 200, body: { open: true } }));
  await call('Exit gate (gate 4), same approved plate', 'POST', '/gate/events', { headers: { 'X-Gate-Key': gateKey }, expect: 201, body: { gateId: 4, plateRead: `D ${stamp}`, confidence: 90, snapshotKey: 'demo/4.jpg' } });
  await call('Admin overview', 'GET', '/admin/overview', { token: adm, expect: 200 });
  if (!entry || entry.decision !== 'opened') process.exitCode = 1;
  console.log(process.exitCode ? '\nSOME STEPS DID NOT BEHAVE AS EXPECTED' : '\nAll steps behaved as expected.');
})().catch((e) => { console.error('Demo failed:', e.message, '(is the server running?)'); process.exit(1); });
