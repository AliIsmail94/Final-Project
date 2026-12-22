const express = require('express');
const db = require('../db');
const config = require('../config');
const v = require('../validation');
const logger = require('../logger');
const { authenticate, requireRole } = require('../middleware');
const bcrypt = require('bcryptjs');
const { notFound, unprocessable, conflict, unauthorized } = require('../errors');
const { vehicleDto, notificationDto, userDto } = require('../dto');

const router = express.Router();
// Guards are per route (not router.use) so unknown paths still fall through to a clean 404.
const guard = [authenticate, requireRole('driver')];

const vehicleSchema = v.z.object({
  plateNumber: v.plate,
  makeModel: v.text(1, 60, 'Make and model').optional(),
  color: v.text(1, 30, 'Colour').optional(),
});

// UC-03: register a plate. It starts as "pending" until an admin approves it.
router.post('/vehicles', ...guard, v.body(vehicleSchema), async (req, res) => {
  const { plateNumber, makeModel, color } = req.body;
  const { rows } = await db.query(
    `INSERT INTO vehicles (user_id, plate_number, make_model, color)
     OUTPUT inserted.* VALUES (@uid, @plate, @make, @color)`,
    { uid: req.user.id, plate: plateNumber, make: db.typed.text(makeModel), color: db.typed.text(color) });
  logger.info('vehicle_registered', { userId: req.user.id, vehicleId: rows[0].vehicle_id });
  res.status(201).json(vehicleDto(rows[0]));
});

router.get('/me/vehicles', ...guard, async (req, res) => {
  const { rows } = await db.query('SELECT * FROM vehicles WHERE user_id = @uid ORDER BY created_at DESC, vehicle_id DESC', { uid: req.user.id });
  res.json(rows.map(vehicleDto));
});

// Home status screen: the driver's most recent vehicle.
router.get('/me/vehicle', ...guard, async (req, res) => {
  const { rows } = await db.query('SELECT TOP 1 * FROM vehicles WHERE user_id = @uid ORDER BY created_at DESC, vehicle_id DESC', { uid: req.user.id });
  if (!rows.length) throw notFound('You have not registered a vehicle yet.');
  res.json(vehicleDto(rows[0]));
});

// FR-15: visit history, only the driver's own vehicles (the query is filtered by the token's user id).
router.get('/me/visits', ...guard, v.queryString(v.z.object(v.paging)), async (req, res) => {
  const { rows } = await db.query(
    `SELECT v.visit_id AS id, ve.plate_number AS plateNumber, l.name AS location, l.location_id AS locationId, p.name AS lot, p.lot_id AS lotId,
            v.entry_time AS enteredAt, v.exit_time AS exitedAt, v.duration_min AS durationMin, v.status,
            (SELECT TOP 1 g.name FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id WHERE e.visit_id = v.visit_id AND g.direction = 'entry' ORDER BY e.event_id) AS entryGate,
            (SELECT TOP 1 g.name FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id WHERE e.visit_id = v.visit_id AND g.direction = 'exit' ORDER BY e.event_id) AS exitGate,
            (SELECT TOP 1 e.confidence FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id WHERE e.visit_id = v.visit_id AND g.direction = 'entry' ORDER BY e.event_id) AS confidence
     FROM visits v
     JOIN vehicles ve ON ve.vehicle_id = v.vehicle_id
     JOIN parking_lots p ON p.lot_id = v.lot_id
     JOIN locations l ON l.location_id = p.location_id
     WHERE ve.user_id = @uid
     ORDER BY v.entry_time DESC, v.visit_id DESC
     OFFSET @off ROWS FETCH NEXT @lim ROWS ONLY`,
    { uid: req.user.id, off: req.query.offset, lim: req.query.limit });
  res.json(rows);
});

router.get('/me/notifications', ...guard, v.queryString(v.z.object(v.paging)), async (req, res) => {
  const { rows } = await db.query(
    `SELECT * FROM notifications WHERE user_id = @uid ORDER BY sent_at DESC, notification_id DESC
     OFFSET @off ROWS FETCH NEXT @lim ROWS ONLY`, { uid: req.user.id, off: req.query.offset, lim: req.query.limit });
  res.json(rows.map(notificationDto));
});

// "Mark all as read" on the notifications screen.
router.patch('/me/notifications/read', ...guard, async (req, res) => {
  const r = await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = @uid AND is_read = 0', { uid: req.user.id });
  res.json({ updated: r.rowsAffected[0] });
});

// Updating by (id AND user_id) means another driver's notification is simply "not found".
router.patch('/me/notifications/:id/read', ...guard, v.params(v.z.object({ id: v.id('Id') })), async (req, res) => {
  const r = await db.query(
    'UPDATE notifications SET is_read = 1 OUTPUT inserted.* WHERE notification_id = @id AND user_id = @uid',
    { id: req.params.id, uid: req.user.id });
  if (!r.rows.length) throw notFound('Notification not found.');
  res.json(notificationDto(r.rows[0]));
});

router.patch('/me/settings', ...guard, v.body(v.z.object({ notifyGate: v.bool('notifyGate') })), async (req, res) => {
  await db.query('UPDATE users SET notify_gate = @n WHERE user_id = @uid', { n: req.body.notifyGate, uid: req.user.id });
  res.json({ notifyGate: req.body.notifyGate });
});

// Change password: the current password must be right, and the new one follows the sign-up rules.
router.patch('/me/password', ...guard, v.body(v.z.object({ currentPassword: v.str('Current password'), newPassword: v.password })), async (req, res) => {
  const u = (await db.query('SELECT password_hash FROM users WHERE user_id = @uid', { uid: req.user.id })).rows[0];
  if (!(await bcrypt.compare(req.body.currentPassword, u.password_hash))) throw unauthorized('The current password is wrong.', 'invalid_credentials');
  const hash = await bcrypt.hash(req.body.newPassword, config.bcryptRounds);
  await db.query('UPDATE users SET password_hash = @h WHERE user_id = @uid', { h: hash, uid: req.user.id });
  logger.info('password_changed', { userId: req.user.id });
  res.json({ changed: true });
});

// BR-10 / ERD slide 19: changing entity sends every approved/rejected plate back to "pending".
router.patch('/me/entity', ...guard, v.body(v.z.object({ entityId: v.id('Entity') })), async (req, res) => {
  const out = await db.withTransaction(async (tx) => {
    const e = await db.query('SELECT entity_id FROM entities WHERE entity_id = @id', { id: req.body.entityId }, tx);
    if (!e.rows.length) throw unprocessable('unknown_entity', 'That entity does not exist.');
    await db.query('UPDATE users SET entity_id = @e WHERE user_id = @uid', { e: req.body.entityId, uid: req.user.id }, tx);
    const r = await db.query(
      `UPDATE vehicles SET status = 'pending', rejection_reason = NULL
       WHERE user_id = @uid AND status IN ('approved', 'rejected')`, { uid: req.user.id }, tx);
    return r.rowsAffected[0];
  });
  logger.info('entity_changed', { userId: req.user.id, entityId: req.body.entityId, vehiclesReset: out });
  res.json({ entityId: req.body.entityId, vehiclesReset: out });
});

// ---- update / delete a vehicle (owner only) ----
const vehicleEdit = v.z.object({
  plateNumber: v.plate.optional(), makeModel: v.text(1, 60, 'Make and model').optional(), color: v.text(1, 30, 'Colour').optional(),
}).refine((o) => Object.keys(o).length > 0, { message: 'Send at least one field to change' });
const idParam = v.z.object({ id: v.id('Id') });

// Changing the plate, or fixing a rejected vehicle, sends it back to "pending" for the admin to check again.
router.patch('/vehicles/:id', ...guard, v.params(idParam), v.body(vehicleEdit), async (req, res) => {
  const cur = (await db.query('SELECT * FROM vehicles WHERE vehicle_id = @id AND user_id = @uid', { id: req.params.id, uid: req.user.id })).rows[0];
  if (!cur) throw notFound('Vehicle not found.');
  if (cur.status === 'blocked') throw conflict('vehicle_blocked', 'A blocked vehicle cannot be edited. Contact the parking office.');
  const plateChanged = req.body.plateNumber && req.body.plateNumber !== cur.plate_number;
  if (plateChanged) {
    const inside = await db.query("SELECT 1 AS x FROM visits WHERE vehicle_id = @id AND status = 'open'", { id: cur.vehicle_id });
    if (inside.rows.length) throw conflict('vehicle_inside', 'The plate cannot change while the car is parked inside.');
  }
  const resubmit = plateChanged || cur.status === 'rejected';
  const { rows } = await db.query(
    `UPDATE vehicles SET plate_number = @plate, make_model = ISNULL(@make, make_model), color = ISNULL(@color, color),
            status = CASE WHEN @re = 1 THEN 'pending' ELSE status END,
            rejection_reason = CASE WHEN @re = 1 THEN NULL ELSE rejection_reason END
     OUTPUT inserted.* WHERE vehicle_id = @id AND user_id = @uid`,
    { plate: req.body.plateNumber || cur.plate_number, make: db.typed.text(req.body.makeModel), color: db.typed.text(req.body.color),
      re: resubmit ? 1 : 0, id: cur.vehicle_id, uid: req.user.id });
  logger.info('vehicle_updated', { userId: req.user.id, vehicleId: cur.vehicle_id, resubmitted: resubmit });
  res.json(vehicleDto(rows[0]));
});

// A vehicle that already has visits, gate events or admin decisions is part of the audit trail: 409 in_use.
router.delete('/vehicles/:id', ...guard, v.params(idParam), async (req, res) => {
  const r = await db.query('DELETE FROM vehicles OUTPUT deleted.vehicle_id WHERE vehicle_id = @id AND user_id = @uid', { id: req.params.id, uid: req.user.id });
  if (!r.rows.length) throw notFound('Vehicle not found.');
  logger.info('vehicle_deleted', { userId: req.user.id, vehicleId: req.params.id });
  res.status(204).end();
});

// ---- own profile ----
router.patch('/me/profile', ...guard, v.body(v.z.object({ fullName: v.text(2, 100, 'Full name').optional(), phone: v.phone.optional() })
  .refine((o) => Object.keys(o).length > 0, { message: 'Send at least one field to change' })), async (req, res) => {
  const { rows } = await db.query(
    `UPDATE users SET full_name = ISNULL(@n, full_name), phone = ISNULL(@p, phone) OUTPUT inserted.*
     WHERE user_id = @uid`, { n: db.typed.text(req.body.fullName), p: db.typed.text(req.body.phone), uid: req.user.id });
  res.json(userDto({ ...rows[0] }));
});

// Deleting the account needs the password again, and is refused while vehicles are registered.
router.delete('/me', ...guard, v.body(v.z.object({ password: v.str('Password') })), async (req, res) => {
  const u = (await db.query('SELECT password_hash FROM users WHERE user_id = @uid', { uid: req.user.id })).rows[0];
  if (!(await bcrypt.compare(req.body.password, u.password_hash))) throw unauthorized('Wrong password.', 'invalid_credentials');
  await db.withTransaction(async (tx) => {
    const n = (await db.query('SELECT COUNT(*) AS n FROM vehicles WHERE user_id = @uid', { uid: req.user.id }, tx)).rows[0].n;
    if (n) throw conflict('account_has_vehicles', 'Delete or move your vehicles first.');
    await db.query('DELETE FROM notifications WHERE user_id = @uid', { uid: req.user.id }, tx);
    await db.query('DELETE FROM users WHERE user_id = @uid', { uid: req.user.id }, tx);
  });
  logger.info('account_deleted', { userId: req.user.id });
  res.status(204).end();
});

module.exports = router;
