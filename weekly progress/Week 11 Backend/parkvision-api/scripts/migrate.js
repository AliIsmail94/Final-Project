// Usage: node scripts/migrate.js [--reset]
// Creates the database if needed and applies db/migrations/*.sql in order, once each.
// --reset drops the database first (refused for any name that does not look like a dev/test database).
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const db = require('../src/db');

async function migrate({ reset = false, quiet = false } = {}) {
  const name = config.db.name;
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error('DB_NAME may only contain letters, digits and underscores');
  const master = await db.connect('master');
  if (reset) {
    if (!/parkvision/i.test(name)) throw new Error('Refusing to reset a database whose name does not contain "parkvision"');
    await master.request().query(`IF DB_ID('${name}') IS NOT NULL BEGIN ALTER DATABASE [${name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${name}]; END`);
  }
  await master.request().query(`IF DB_ID('${name}') IS NULL CREATE DATABASE [${name}]`);
  await master.close();

  await db.query(`IF OBJECT_ID('schema_migrations') IS NULL
    CREATE TABLE schema_migrations (file_name NVARCHAR(200) NOT NULL PRIMARY KEY, applied_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME())`);
  const dir = path.join(__dirname, '..', 'db', 'migrations');
  const done = new Set((await db.query('SELECT file_name FROM schema_migrations')).rows.map((r) => r.file_name));
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    await db.withTransaction(async (tx) => {
      await db.query(fs.readFileSync(path.join(dir, file), 'utf8'), {}, tx);
      await db.query('INSERT INTO schema_migrations (file_name) VALUES (@f)', { f: file }, tx);
    });
    if (!quiet) console.log(`applied ${file}`);
  }
  if (!quiet) console.log(`database ${name} is up to date`);
}

module.exports = { migrate };
if (require.main === module) {
  migrate({ reset: process.argv.includes('--reset') }).then(() => db.close()).catch((e) => { console.error(e.message); process.exit(1); });
}
