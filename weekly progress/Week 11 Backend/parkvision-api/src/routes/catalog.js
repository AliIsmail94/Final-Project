const express = require('express');
const db = require('../db');
const v = require('../validation');
const { authenticate } = require('../middleware');
const { forbidden } = require('../errors');

const router = express.Router();

// Public: the sign-up screen needs the entity list before anyone has an account.
router.get('/entities', async (_req, res) => {
  const { rows } = await db.query('SELECT entity_id AS id, name FROM entities ORDER BY name');
  res.json(rows);
});

// A driver only sees the locations of their own entity; an admin can pass any entityId.
router.get('/locations', authenticate, v.queryString(v.z.object({ entityId: v.id('Entity').optional() })), async (req, res) => {
  let entityId = req.query.entityId;
  if (req.user.role === 'driver') {
    const me = await db.query('SELECT entity_id FROM users WHERE user_id = @id', { id: req.user.id });
    entityId = me.rows[0].entity_id;
  }
  const { rows } = await db.query(
    'SELECT location_id AS id, entity_id AS entityId, name FROM locations WHERE (@e IS NULL OR entity_id = @e) ORDER BY name',
    { e: db.typed.int(entityId) });
  res.json(rows);
});

router.get('/lots', authenticate, v.queryString(v.z.object({ locationId: v.id('Location') })), async (req, res) => {
  if (req.user.role === 'driver') {
    const own = await db.query(
      `SELECT 1 AS ok FROM locations l JOIN users u ON u.entity_id = l.entity_id
       WHERE l.location_id = @loc AND u.user_id = @uid`, { loc: req.query.locationId, uid: req.user.id });
    if (!own.rows.length) throw forbidden('That location belongs to another entity.');
  }
  const { rows } = await db.query(
    `SELECT lot_id AS id, name, total_slots AS totalSlots, occupied_slots AS occupiedSlots, updated_at AS updatedAt
     FROM parking_lots WHERE location_id = @loc ORDER BY name`, { loc: req.query.locationId });
  res.json(rows);
});

module.exports = router;
