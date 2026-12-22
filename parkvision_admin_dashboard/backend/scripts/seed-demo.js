// Usage: node scripts/seed-demo.js     (also run by `npm run db:reset`)
// Loads the data in scripts/seed.json (the Week 9 dummy data) (the same rows the driver app and admin dashboard show) into the
// real database, so the apps can be connected later without changing what they display.
// Everything is synthetic. Runs only on an empty database and then stops.
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const db = require('../src/db');

// The rows themselves live in scripts/seed.json (one line per row, in the order the tables are filled).
// Numbers in the rows are 1-based positions: [1, 'Beirut'] means "entity number 1".
const data = require('./seed.json');
const { entities: ENTITIES, locations: LOCATIONS, lots: LOTS, admin: ADMIN, drivers: DRIVERS, vehicles: VEHICLES,
  adminActions: ACTIONS, visits: VISITS, gateEvents: EVENTS, notifications: NOTIFICATIONS } = data;

const t = (v) => db.typed.text(v);
const q = (sql, p) => db.query(sql, p);
const idOf = async (sql, p) => Object.values((await q(sql, p)).rows[0])[0];

async function seedDemo({ quiet = false } = {}) {
  if (await idOf('SELECT COUNT(*) FROM entities') > 0) {
    if (!quiet) console.log('database already has data: nothing loaded (run `npm run db:reset` to start over)');
    return false;
  }
  const entityIds = [], locationIds = [], lotIds = [], userIds = [], vehicleIds = [], visitIds = [], gateIds = [];
  for (const { name, type } of ENTITIES) entityIds.push(await idOf('INSERT INTO entities (name, type) OUTPUT inserted.entity_id VALUES (@n, @t)', { n: name, t: type }));
  for (const [e, name, phone, email] of LOCATIONS) {
    locationIds.push(await idOf('INSERT INTO locations (entity_id, name, office_phone, office_email) OUTPUT inserted.location_id VALUES (@e, @n, @p, @m)', { e: entityIds[e - 1], n: name, p: phone, m: email }));
  }
  for (const [l, name, slots, description] of LOTS) {
    lotIds.push(await idOf('INSERT INTO parking_lots (location_id, name, total_slots, description) OUTPUT inserted.lot_id VALUES (@l, @n, @s, @d)', { l: locationIds[l - 1], n: name, s: slots, d: description }));
  }
  // Every lot gets an entry gate and an exit gate (gate 1 = lot 1 entry, gate 2 = lot 1 exit, ...).
  for (const lot of lotIds) {
    for (const [name, dir] of [['Gate 1 · Entry', 'entry'], ['Gate 2 · Exit', 'exit']]) {
      gateIds.push(await idOf('INSERT INTO gates (lot_id, name, direction, is_online) OUTPUT inserted.gate_id VALUES (@l, @n, @d, 1)', { l: lot, n: name, d: dir }));
    }
  }
  const adminId = await idOf(
    "INSERT INTO users (entity_id, full_name, email, phone, password_hash, role) OUTPUT inserted.user_id VALUES (NULL, @n, @e, @p, @h, 'admin')",
    { n: ADMIN.fullName, e: ADMIN.email, p: ADMIN.phone, h: bcrypt.hashSync(ADMIN.password, config.bcryptRounds) });
  for (const d of DRIVERS) {
    userIds.push(await idOf(
      "INSERT INTO users (entity_id, full_name, email, phone, password_hash, role) OUTPUT inserted.user_id VALUES (@ent, @n, @e, @p, @h, 'driver')",
      { ent: entityIds[0], n: d.fullName, e: d.email, p: d.phone, h: bcrypt.hashSync(d.password, config.bcryptRounds) }));
  }
  for (const [u, plate, model, color, status, reason, at] of VEHICLES) {
    vehicleIds.push(await idOf(
      `INSERT INTO vehicles (user_id, plate_number, make_model, color, status, rejection_reason, created_at)
       OUTPUT inserted.vehicle_id VALUES (@u, @p, @m, @c, @s, @r, @at)`,
      { u: userIds[u - 1], p: plate, m: model, c: color, s: status, r: t(reason), at }));
  }
  for (const [v, action, reason, at] of ACTIONS) {
    await q('INSERT INTO admin_actions (admin_id, vehicle_id, action, reason, created_at) VALUES (@a, @v, @act, @r, @at)',
      { a: adminId, v: vehicleIds[v - 1], act: action, r: t(reason), at });
  }
  for (const [v, entry, exit] of VISITS) {
    visitIds.push(await idOf(
      `INSERT INTO visits (vehicle_id, lot_id, entry_time, exit_time, duration_min, status)
       OUTPUT inserted.visit_id VALUES (@v, @lot, @en, @ex, CASE WHEN @ex IS NULL THEN NULL ELSE DATEDIFF(minute, @en, @ex) END, @st)`,
      { v: vehicleIds[v - 1], lot: lotIds[0], en: entry, ex: t(exit), st: exit ? 'closed' : 'open' }));
  }
  // The gate at the lot is entry gate = gateIds[0], exit gate = gateIds[1].
  for (const [g, v, visit, plate, conf, at, secs] of EVENTS) {
    await q(
      `INSERT INTO gate_events (gate_id, vehicle_id, visit_id, plate_read, confidence, snapshot_key, decision, decided_by, created_at, opened_at)
       VALUES (@g, @v, @visit, @p, @c, @snap, 'opened', 'auto', @at, DATEADD(millisecond, @ms, CAST(@at AS datetime2(3))))`,
      { g: gateIds[g - 1], v: vehicleIds[v - 1], visit: visitIds[visit - 1], p: plate, c: db.typed.decimal(conf),
        snap: `snapshots/seed/${plate.replace(/\s/g, '')}-${at.slice(0, 10)}.jpg`, at, ms: Math.round(secs * 1000) });
  }
  for (const [u, type, title, message, at, read] of NOTIFICATIONS) {
    await q('INSERT INTO notifications (user_id, type, title, message, is_read, sent_at) VALUES (@u, @t, @title, @m, @r, @at)',
      { u: userIds[u - 1], t: type, title, m: message, r: read, at });
  }
  // Rami left, John is still parked: one car in lot 1.
  await q('UPDATE parking_lots SET occupied_slots = (SELECT COUNT(*) FROM visits WHERE status = \'open\' AND lot_id = parking_lots.lot_id)');
  if (!quiet) console.log('demo data loaded: 3 entities, 5 locations, 7 lots, 14 gates, 5 users, 4 vehicles, 3 visits, 5 gate events, 8 notifications');
  return true;
}

module.exports = { seedDemo };
if (require.main === module) seedDemo().then(() => db.close()).catch((e) => { console.error(e.message); process.exit(1); });
