const config = require('./config');

let lib; // 'mssql' (SQL login over TCP) or 'mssql/msnodesqlv8' (Windows authentication via ODBC)
let pool;

function loadLib() {
  if (!lib) lib = config.db.user ? require('mssql') : require('mssql/msnodesqlv8');
  return lib;
}

function poolConfig(database) {
  if (config.db.user) {
    const [host, instance] = config.db.server.split('\\');
    return {
      server: host, database, user: config.db.user, password: config.db.password,
      options: { instanceName: instance, encrypt: true, trustServerCertificate: true },
    };
  }
  return {
    connectionString: `Driver={${config.db.odbcDriver}};Server=${config.db.server};Database=${database};Trusted_Connection=yes;TrustServerCertificate=yes;`,
  };
}

async function connect(database = config.db.name) {
  const sql = loadLib();
  const p = new sql.ConnectionPool(poolConfig(database));
  await p.connect();
  return p;
}

async function init() {
  if (!pool) pool = await connect();
  return pool;
}

async function close() {
  if (pool) { await pool.close(); pool = null; }
}

// Every value reaches SQL Server as a bound parameter (@name), never by string concatenation.
// A value may be given as [sqlType, value] to force a type.
function bind(request, params) {
  for (const [name, v] of Object.entries(params || {})) {
    if (Array.isArray(v)) request.input(name, v[0], v[1]);
    else request.input(name, v);
  }
  return request;
}

async function query(text, params, tx) {
  const sql = loadLib();
  const request = tx ? new sql.Request(tx) : (await init()).request();
  const result = await bind(request, params).query(text);
  return { rows: result.recordset || [], rowsAffected: result.rowsAffected };
}

async function withTransaction(fn) {
  const sql = loadLib();
  const tx = new sql.Transaction(await init());
  await tx.begin();
  try {
    const out = await fn(tx);
    await tx.commit();
    return out;
  } catch (err) {
    try { await tx.rollback(); } catch (_) { /* already rolled back */ }
    throw err;
  }
}

// Typed parameters, used where a NULL must keep a type (e.g. optional filters).
const typed = {
  int: (v) => [loadLib().Int, v ?? null],
  text: (v) => [loadLib().NVarChar(255), v ?? null],
  decimal: (v) => [loadLib().Decimal(5, 2), v ?? null],
};

module.exports = {
  typed, init, close, query, withTransaction, connect,
  get sql() { return loadLib(); },
};
