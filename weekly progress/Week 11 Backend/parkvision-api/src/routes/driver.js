const express = require('express');
const db = require('../db');
const v = require('../validation');
const logger = require('../logger');
const { authenticate, requireRole } = require('../middleware');
const { notFound, unprocessable } = require('../errors');
const { vehicleDto, notificationDto } = require('../dto');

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
    `SELECT v.visit_id AS id, ve.plate_number AS plateNumber, l.name AS location, p.name AS lot, p.lot_id AS lotId,
            v.entry_time AS enteredAt, v.exit_time AS exitedAt, v.duration_min AS durationMin, v.status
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

module.exports = router;
