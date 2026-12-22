require('dotenv').config({ quiet: true });

function required(name, minLength = 1) {
  const v = process.env[name];
  if (!v || v.length < minLength) {
    throw new Error(`Missing or too short environment variable ${name} (see .env.example)`);
  }
  return v;
}

const int = (name, fallback) => {
  const n = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
};

const config = {
  env: process.env.NODE_ENV || 'development',
  port: int('PORT', 4000),
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim()),
  db: {
    server: process.env.DB_SERVER || 'localhost\\SQLEXPRESS',
    name: process.env.DB_NAME || 'parkvision',
    // When DB_USER is empty, Windows (trusted) authentication is used: no password needed.
    user: process.env.DB_USER || '',
    password: process.env.DB_PASSWORD || '',
    odbcDriver: process.env.DB_ODBC_DRIVER || 'ODBC Driver 18 for SQL Server',
  },
  jwt: {
    secret: required('JWT_SECRET', 32),
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  gateApiKey: required('GATE_API_KEY', 16),
  bcryptRounds: int('BCRYPT_ROUNDS', 10),
  reviewTimeoutSeconds: int('REVIEW_TIMEOUT_SECONDS', 30),
  confidenceThreshold: 80, // BR-04: the entry gate opens automatically at 80% or more
  rateLimit: {
    enabled: process.env.RATE_LIMIT !== 'off',
    authMax: int('AUTH_RATE_LIMIT_MAX', 20), // per 15 minutes per IP
  },
};

module.exports = config;
