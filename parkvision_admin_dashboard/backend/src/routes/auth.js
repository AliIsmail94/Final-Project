const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const db = require('../db');
const logger = require('../logger');
const v = require('../validation');
const { unauthorized, unprocessable } = require('../errors');
const { signToken, authenticate } = require('../middleware');
const { userDto } = require('../dto');

const router = express.Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: config.rateLimit.authMax, standardHeaders: true, legacyHeaders: false,
  skip: () => !config.rateLimit.enabled,
  handler: (_req, res) => res.status(429).json({ error: 'too_many_requests', message: 'Too many attempts. Try again in a few minutes.' }),
});

const signupSchema = v.z.object({
  fullName: v.text(2, 100, 'Full name'),
  email: v.email,
  phone: v.phone,
  password: v.password,
  entityId: v.id('Entity'),
});
const loginSchema = v.z.object({
  login: v.text(1, 120, 'Login'),
  password: v.str('Password').min(1, 'Password is required').max(72),
});

const USER_SQL = `SELECT u.user_id, u.full_name, u.email, u.phone, u.role, u.entity_id, u.notify_gate, u.password_hash, e.name AS entity_name
                  FROM users u LEFT JOIN entities e ON e.entity_id = u.entity_id`;
// Compared against when the account does not exist, so a missing account takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', config.bcryptRounds);

router.post('/signup', limiter, v.body(signupSchema), async (req, res) => {
  const { fullName, email, phone, password, entityId } = req.body;
  const entity = await db.query('SELECT entity_id FROM entities WHERE entity_id = @id', { id: entityId });
  if (!entity.rows.length) throw unprocessable('unknown_entity', 'That entity does not exist.');

  const hash = await bcrypt.hash(password, config.bcryptRounds);
  const ins = await db.query(
    `INSERT INTO users (entity_id, full_name, email, phone, password_hash, role)
     OUTPUT inserted.user_id VALUES (@entityId, @fullName, @email, @phone, @hash, 'driver')`,
    { entityId, fullName, email, phone, hash });
  const user = (await db.query(`${USER_SQL} WHERE u.user_id = @id`, { id: ins.rows[0].user_id })).rows[0];
  logger.info('signup', { userId: user.user_id, role: 'driver' });
  res.status(201).json({ token: signToken(user), user: userDto(user) });
});

router.post('/login', limiter, v.body(loginSchema), async (req, res) => {
  const login = req.body.login.toLowerCase();
  const { rows } = await db.query(`${USER_SQL} WHERE u.email = @login OR u.phone = @phone`,
    { login, phone: /^[+\d\s()-]+$/.test(login) ? v.normalizePhone(login) : '' });
  const user = rows[0];
  const ok = await bcrypt.compare(req.body.password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) {
    // Never log the password or the typed login; the user id is only known on a wrong password.
    logger.warn('login_failed', { userId: user ? user.user_id : undefined, ip: req.ip });
    throw unauthorized('Wrong e-mail, phone or password.', 'invalid_credentials');
  }
  await db.query('UPDATE users SET last_login_at = SYSUTCDATETIME() WHERE user_id = @id', { id: user.user_id });
  logger.info('login', { userId: user.user_id, role: user.role });
  res.json({ token: signToken(user), user: userDto(user) });
});

router.get('/me', authenticate, async (req, res) => {
  const { rows } = await db.query(`${USER_SQL} WHERE u.user_id = @id`, { id: req.user.id });
  if (!rows.length) throw unauthorized('Account no longer exists.', 'invalid_token');
  res.json(userDto(rows[0]));
});

module.exports = router;
