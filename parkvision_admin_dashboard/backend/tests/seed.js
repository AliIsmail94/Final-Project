// Small fixed data set used ONLY by the automated tests (parkvision_test).
// The real demo data is scripts/seed-demo.js.

const bcrypt = require('bcryptjs');
const config = require('../src/config');
const db = require('../src/db');

const ACCOUNTS = [
  { fullName: 'Test Admin', email: 'admin@parkvision.test', phone: '+96170000001', password: 'Admin#2026', role: 'admin' },
  { fullName: 'Test Driver One', email: 'driver1@parkvision.test', phone: '+96170000002', password: 'Driver#2026', role: 'driver' },
  { fullName: 'Test Driver Two', email: 'driver2@parkvision.test', phone: '+96170000003', password: 'Driver#2026', role: 'driver' },
];

async function seed({ quiet = false } = {}) {
  await db.query(`
    IF NOT EXISTS (SELECT 1 FROM entities) BEGIN
      INSERT INTO entities (name) VALUES ('LIU'), ('Demo Company');
      INSERT INTO locations (entity_id, name) SELECT entity_id, 'Beirut' FROM entities WHERE name = 'LIU';
      INSERT INTO locations (entity_id, name) SELECT entity_id, 'Tripoli' FROM entities WHERE name = 'LIU';
      INSERT INTO locations (entity_id, name) SELECT entity_id, 'Head Office' FROM entities WHERE name = 'Demo Company';
      INSERT INTO parking_lots (location_id, name, total_slots) SELECT location_id, 'Main parking lot', 20 FROM locations WHERE name = 'Beirut';
      INSERT INTO parking_lots (location_id, name, total_slots) SELECT location_id, 'Main parking lot', 10 FROM locations WHERE name = 'Tripoli';
      INSERT INTO parking_lots (location_id, name, total_slots) SELECT location_id, 'Visitors lot', 2 FROM locations WHERE name = 'Head Office';
      INSERT INTO gates (lot_id, name, direction, is_online) SELECT lot_id, 'Entry gate', 'entry', 1 FROM parking_lots;
      INSERT INTO gates (lot_id, name, direction, is_online) SELECT lot_id, 'Exit gate', 'exit', 1 FROM parking_lots;
    END`);
  const liu = (await db.query("SELECT entity_id FROM entities WHERE name = 'LIU'")).rows[0].entity_id;
  for (const a of ACCOUNTS) {
    await db.query(
      `IF NOT EXISTS (SELECT 1 FROM users WHERE email = @email)
         INSERT INTO users (entity_id, full_name, email, phone, password_hash, role) VALUES (@entity, @name, @email, @phone, @hash, @role)`,
      { entity: db.typed.int(a.role === 'driver' ? liu : null), name: a.fullName, email: a.email, phone: a.phone,
        hash: bcrypt.hashSync(a.password, config.bcryptRounds), role: a.role });
  }
  await db.query(`
    IF NOT EXISTS (SELECT 1 FROM vehicles) BEGIN
      INSERT INTO vehicles (user_id, plate_number, make_model, color, status)
        SELECT user_id, 'B 123456', 'Toyota Corolla', 'White', 'approved' FROM users WHERE email = 'driver1@parkvision.test';
      INSERT INTO vehicles (user_id, plate_number, make_model, color, status)
        SELECT user_id, 'T 987654', 'Kia Picanto', 'Red', 'pending' FROM users WHERE email = 'driver2@parkvision.test';
    END`);
  if (!quiet) console.log('seed data loaded (synthetic accounts are listed in README.md)');
}

module.exports = { seed, ACCOUNTS };
if (require.main === module) seed().then(() => db.close()).catch((e) => { console.error(e.message); process.exit(1); });
