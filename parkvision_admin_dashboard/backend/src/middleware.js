const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('./config');
const logger = require('./logger');
const { AppError, unauthorized, forbidden } = require('./errors');

function signToken(user) {
  return jwt.sign({ sub: user.user_id, role: user.role }, config.jwt.secret, { algorithm: 'HS256', expiresIn: config.jwt.expiresIn });
}

// 401 when there is no valid token. Role is read from the signed token, never from the request body.
function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  try {
    const payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (_) {
    next(unauthorized('Your session is invalid or has expired. Please sign in again.', 'invalid_token'));
  }
}

// 403 when the token is valid but the role is not allowed.
const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    logger.warn('forbidden', { userId: req.user && req.user.id, role: req.user && req.user.role, method: req.method, path: req.path });
    return next(forbidden());
  }
  next();
};

// The Arduino / AI service is not a person: it authenticates with a shared key in X-Gate-Key.
function requireGateKey(req, _res, next) {
  const given = Buffer.from(String(req.headers['x-gate-key'] || ''));
  const expected = Buffer.from(config.gateApiKey);
  const ok = given.length === expected.length && crypto.timingSafeEqual(given, expected);
  if (!ok) return next(unauthorized('Invalid gate key.', 'invalid_gate_key'));
  next();
}

function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    logger.info('request', {
      method: req.method, path: req.originalUrl.split('?')[0], status: res.statusCode,
      ms: Number((process.hrtime.bigint() - start) / 1000000n), userId: req.user && req.user.id, ip: req.ip,
    });
  });
  next();
}

// SQL Server unique-key violations (numbers 2601/2627) become friendly 409s.
const UNIQUE_CODES = {
  UQ_users_email: ['email_taken', 'An account with this e-mail already exists.'],
  UQ_users_phone: ['phone_taken', 'An account with this phone number already exists.'],
  UQ_vehicles_plate: ['plate_taken', 'This plate is already registered.'],
  UQ_entities_name: ['entity_exists', 'An entity with this name already exists.'],
  UQ_locations_entity_name: ['location_exists', 'This entity already has a location with this name.'],
  UX_visits_one_open_per_vehicle: ['already_inside', 'This vehicle already has an open visit.'],
};

function translateDbError(err) {
  const msg = String((err && err.message) || '');
  if (/duplicate key|unique (key|index)/i.test(msg) || [2601, 2627].includes(err && err.number)) {
    const name = Object.keys(UNIQUE_CODES).find((k) => msg.includes(k));
    if (name) return new AppError(409, ...UNIQUE_CODES[name]);
    return new AppError(409, 'duplicate', 'This value already exists.');
  }
  if (/conflicted with the REFERENCE constraint/i.test(msg)) {
    return new AppError(409, 'in_use', 'This record is still used by other data, so it cannot be deleted.');
  }
  if (/conflicted with the (FOREIGN KEY|CHECK) constraint/i.test(msg)) {
    return new AppError(422, 'constraint_violation', 'The data breaks a database rule.');
  }
  return null;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let e = err;
  if (err && err.type === 'entity.parse.failed') e = new AppError(400, 'invalid_json', 'The request body is not valid JSON.');
  else if (err && err.type === 'entity.too.large') e = new AppError(413, 'payload_too_large', 'The request body is too large.');
  else if (!(err instanceof AppError)) e = translateDbError(err) || err;

  if (e instanceof AppError) {
    const out = { error: e.code, message: e.message };
    if (e.details) out.details = e.details;
    return res.status(e.status).json(out);
  }
  // Unexpected: log the cause server-side (message only, no request data), reveal nothing to the client.
  logger.error('unhandled_error', { method: req.method, path: req.path, cause: e && e.message });
  res.status(500).json({ error: 'server_error', message: 'Something went wrong on the server.' });
}

const notFoundHandler = (_req, _res, next) => next(new AppError(404, 'not_found', 'No such endpoint.'));

module.exports = { signToken, authenticate, requireRole, requireGateKey, requestLogger, errorHandler, notFoundHandler };
