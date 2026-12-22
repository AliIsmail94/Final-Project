const express = require('express');
const db = require('../db');
const v = require('../validation');
const logger = require('../logger');
const { authenticate, requireRole } = require('../middleware');
const { notFound, conflict, unprocessable, badRequest } = require('../errors');
const { vehicleDto } = require('../dto');
const { resolveReview, expirePendingReviews } = require('../services/gate');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

// ---- sites (create) ----
router.post('/entities', v.body(v.z.object({
  name: v.text(2, 100, 'Name'),
  type: v.z.enum(['university', 'mall', 'hospital', 'residential', 'company'], { error: 'Type must be university, mall, hospital, residential or company' }).default('company'),
})), async (req, res) => {
  const { rows } = await db.query('INSERT INTO entities (name, type) OUTPUT inserted.entity_id AS id, inserted.name, inserted.type VALUES (@n, @t)', { n: req.body.name, t: req.body.type });
  logger.info('entity_created', { adminId: req.user.id, entityId: rows[0].id });
  res.status(201).json(rows[0]);
});

router.post('/locations', v.body(v.z.object({ entityId: v.id('Entity'), name: v.text(2, 60, 'Name') })), async (req, res) => {
  const e = await db.query('SELECT 1 AS x FROM entities WHERE entity_id = @id', { id: req.body.entityId });
  if (!e.rows.length) throw unprocessable('unknown_entity', 'That entity does not exist.');
  const { rows } = await db.query(
    'INSERT INTO locations (entity_id, name) OUTPUT inserted.location_id AS id, inserted.entity_id AS entityId, inserted.name VALUES (@e, @n)',
    { e: req.body.entityId, n: req.body.name });
  res.status(201).json(rows[0]);
});

// ---- gates and cameras (read only; the dashboard shows each gate's camera) ----
router.get('/gates', async (_req, res) => {
  const { rows } = await db.query(
    `SELECT g.gate_id AS id, g.lot_id AS lotId, g.name, g.direction, g.camera_url AS cameraUrl, g.is_online AS isOnline
     FROM gates g ORDER BY g.lot_id, g.direction, g.gate_id`);
  res.json(rows.map((r) => ({ ...r, isOnline: !!r.isOnline })));
});

// ---- users (read only; password hashes are never selected) ----
router.get('/users', v.queryString(v.z.object({ role: v.z.enum(['driver', 'admin']).optional(), q: v.z.string().trim().max(60).optional(), ...v.paging })), async (req, res) => {
  const { role, q, limit, offset } = req.query;
  const { rows } = await db.query(
    `SELECT u.user_id AS id, u.full_name AS fullName, u.email, u.phone, u.role, u.entity_id AS entityId, e.name AS entityName, u.created_at AS createdAt, u.last_login_at AS lastLoginAt,
            (SELECT COUNT(*) FROM vehicles ve WHERE ve.user_id = u.user_id) AS vehicles
     FROM users u LEFT JOIN entities e ON e.entity_id = u.entity_id
     WHERE (@role IS NULL OR u.role = @role) AND (@q IS NULL OR CHARINDEX(@q, u.full_name) > 0 OR CHARINDEX(@q, u.email) > 0)
     ORDER BY u.user_id OFFSET @off ROWS FETCH NEXT @lim ROWS ONLY`,
    { role: db.typed.text(role), q: db.typed.text(q || null), off: offset, lim: limit });
  res.json(rows);
});

// ---- overview (screen 10) ----
router.get('/overview', v.queryString(v.z.object({ locationId: v.id('Location').optional() })), async (req, res) => {
  await expirePendingReviews();
  const loc = db.typed.int(req.query.locationId);
  const lots = (await db.query(
    'SELECT ISNULL(SUM(total_slots), 0) AS total, ISNULL(SUM(occupied_slots), 0) AS occupied FROM parking_lots WHERE (@loc IS NULL OR location_id = @loc)', { loc })).rows[0];
  const today = (await db.query(
    `SELECT ISNULL(SUM(CASE WHEN g.direction = 'entry' AND e.decision = 'opened' THEN 1 ELSE 0 END), 0) AS entriesToday,
            ISNULL(SUM(CASE WHEN g.direction = 'exit' AND e.decision = 'opened' THEN 1 ELSE 0 END), 0) AS exitsToday
     FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id JOIN parking_lots p ON p.lot_id = g.lot_id
     WHERE e.created_at >= CAST(CAST(SYSUTCDATETIME() AS date) AS datetime2) AND (@loc IS NULL OR p.location_id = @loc)`, { loc })).rows[0];
  const pending = (await db.query("SELECT COUNT(*) AS n FROM vehicles WHERE status = 'pending'")).rows[0].n;
  const alerts = (await db.query(
    `SELECT COUNT(*) AS n FROM manual_reviews mr JOIN gate_events e ON e.event_id = mr.event_id JOIN gates g ON g.gate_id = e.gate_id
     JOIN parking_lots p ON p.lot_id = g.lot_id WHERE mr.outcome = 'pending' AND (@loc IS NULL OR p.location_id = @loc)`, { loc })).rows[0].n;
  res.json({ free: lots.total - lots.occupied, total: lots.total, ...today, pending, openAlerts: alerts });
});

// ---- vehicles (screens 11 and 12) ----
const vehicleList = v.z.object({
  status: v.z.enum(['pending', 'approved', 'rejected', 'blocked'], { error: 'Status must be pending, approved, rejected or blocked' }).optional(),
  q: v.z.string().trim().max(60).optional(),
  ...v.paging,
});
router.get('/vehicles', v.queryString(vehicleList), async (req, res) => {
  const { status, q, limit, offset } = req.query;
  const { rows } = await db.query(
    `SELECT ve.*, u.full_name, u.email FROM vehicles ve JOIN users u ON u.user_id = ve.user_id
     WHERE (@status IS NULL OR ve.status = @status)
       AND (@q IS NULL OR CHARINDEX(@q, ve.plate_number) > 0 OR CHARINDEX(@q, u.full_name) > 0 OR CHARINDEX(@q, u.email) > 0)
     ORDER BY ve.created_at, ve.vehicle_id OFFSET @off ROWS FETCH NEXT @lim ROWS ONLY`,
    { status: db.typed.text(status), q: db.typed.text(q || null), off: offset, lim: limit });
  res.json(rows.map(vehicleDto));
});

// Allowed moves: [from][to] -> the admin_actions.action it records.
const TRANSITIONS = {
  pending: { approved: 'approve', rejected: 'reject' },
  approved: { blocked: 'block' },
  blocked: { approved: 'unblock' },
};
const vehiclePatch = v.z.object({
  status: v.z.enum(['approved', 'rejected', 'blocked'], { error: 'Status must be approved, rejected or blocked' }),
  rejectionReason: v.text(1, 200, 'Reason').optional(),
});
router.patch('/vehicles/:id', v.params(v.z.object({ id: v.id('Vehicle') })), v.body(vehiclePatch), async (req, res) => {
  const { status, rejectionReason } = req.body;
  const out = await db.withTransaction(async (tx) => {
    const cur = (await db.query('SELECT * FROM vehicles WHERE vehicle_id = @id', { id: req.params.id }, tx)).rows[0];
    if (!cur) throw notFound('Vehicle not found.');
    const action = (TRANSITIONS[cur.status] || {})[status];
    if (!action) throw conflict('invalid_transition', `A ${cur.status} vehicle cannot become ${status}.`);
    if (action === 'reject' && !rejectionReason) throw unprocessable('reason_required', 'A reason is required to reject a vehicle.');

    // "AND status = @from" stops two admins acting on the same old state at once.
    const upd = await db.query(
      `UPDATE vehicles SET status = @to, rejection_reason = @reason OUTPUT inserted.*
       WHERE vehicle_id = @id AND status = @from`,
      { to: status, reason: db.typed.text(action === 'reject' ? rejectionReason : null), id: cur.vehicle_id, from: cur.status }, tx);
    if (!upd.rows.length) throw conflict('invalid_transition', 'The vehicle was changed by someone else. Reload and try again.');
    await db.query('INSERT INTO admin_actions (admin_id, vehicle_id, action, reason) VALUES (@a, @v, @act, @r)',
      { a: req.user.id, v: cur.vehicle_id, act: action, r: db.typed.text(rejectionReason || null) }, tx);
    if (action === 'approve' || action === 'reject') {
      await db.query('INSERT INTO notifications (user_id, type, title, message) VALUES (@u, @t, @title, @msg)', {
        u: cur.user_id, t: action === 'approve' ? 'approved' : 'rejected',
        title: action === 'approve' ? 'Plate approved' : 'Plate rejected',
        msg: action === 'approve' ? `Your plate ${cur.plate_number} is approved.` : `Your plate ${cur.plate_number} was rejected: ${rejectionReason}`.slice(0, 255),
      }, tx);
    }
    return { vehicle: upd.rows[0], action };
  });
  logger.info('vehicle_status_changed', { adminId: req.user.id, vehicleId: out.vehicle.vehicle_id, action: out.action });
  res.json(vehicleDto(out.vehicle));
});

// ---- gate log (screen 13) ----
const eventList = v.z.object({
  date: v.date.optional(),
  decision: v.z.enum(['opened', 'denied', 'review'], { error: 'Decision must be opened, denied or review' }).optional(),
  q: v.z.string().trim().max(15).optional(),
  ...v.paging,
});
router.get('/gate-events', v.queryString(eventList), async (req, res) => {
  await expirePendingReviews();
  const { date, decision, q, limit, offset } = req.query;
  const { rows } = await db.query(
    `SELECT e.event_id AS id, e.created_at AS time, e.opened_at AS openedAt, g.name AS gate, g.direction, p.lot_id AS lotId,
            e.plate_read AS plateRead, e.confidence, e.decision, e.decided_by AS decidedBy, e.vehicle_id AS vehicleId,
            mr.outcome AS reviewOutcome
     FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id JOIN parking_lots p ON p.lot_id = g.lot_id
     LEFT JOIN manual_reviews mr ON mr.event_id = e.event_id
     WHERE (@date IS NULL OR (e.created_at >= CAST(@date AS datetime2) AND e.created_at < DATEADD(day, 1, CAST(@date AS datetime2))))
       AND (@decision IS NULL OR e.decision = @decision)
       AND (@q IS NULL OR CHARINDEX(@q, e.plate_read) > 0)
     ORDER BY e.created_at DESC, e.event_id DESC OFFSET @off ROWS FETCH NEXT @lim ROWS ONLY`,
    { date: db.typed.text(date), decision: db.typed.text(decision), q: db.typed.text(q || null), off: offset, lim: limit });
  res.json(rows);
});

router.post('/gate-events/:id/review', v.params(v.z.object({ id: v.id('Event') })),
  v.body(v.z.object({ open: v.bool('open'), correctedPlate: v.plate.optional() })), async (req, res) => {
    res.json(await resolveReview(req.params.id, req.user.id, req.body));
  });

// ---- reports (screen 14) ----
router.get('/reports', v.queryString(v.z.object({ from: v.date, to: v.date, locationId: v.id('Location').optional() })), async (req, res) => {
  const { from, to, locationId } = req.query;
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (days < 0 || days > 366) throw unprocessable('bad_range', 'The range must be 0-366 days and "from" must not be after "to".');
  const p = { from: db.typed.text(from), to: db.typed.text(to), loc: db.typed.int(locationId) };
  const where = `e.created_at >= CAST(@from AS datetime2) AND e.created_at < DATEADD(day, 1, CAST(@to AS datetime2))
                 AND (@loc IS NULL OR pl.location_id = @loc)`;
  const FROM = 'FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id JOIN parking_lots pl ON pl.lot_id = g.lot_id';
  const totals = (await db.query(
    `SELECT COUNT(*) AS events,
            ISNULL(SUM(CASE WHEN g.direction = 'entry' AND e.decision = 'opened' THEN 1 ELSE 0 END), 0) AS entries,
            ISNULL(SUM(CASE WHEN g.direction = 'exit' AND e.decision = 'opened' THEN 1 ELSE 0 END), 0) AS exits,
            ISNULL(SUM(CASE WHEN e.decision = 'denied' THEN 1 ELSE 0 END), 0) AS denied,
            ISNULL(SUM(CASE WHEN e.decided_by IN ('admin', 'timeout') THEN 1 ELSE 0 END), 0) AS reviewed
     ${FROM} WHERE ${where}`, p)).rows[0];
  const perDay = (await db.query(
    `SELECT CONVERT(varchar(10), CAST(e.created_at AS date), 23) AS date,
            SUM(CASE WHEN g.direction = 'entry' AND e.decision = 'opened' THEN 1 ELSE 0 END) AS entries,
            SUM(CASE WHEN g.direction = 'exit' AND e.decision = 'opened' THEN 1 ELSE 0 END) AS exits
     ${FROM} WHERE ${where} GROUP BY CAST(e.created_at AS date) ORDER BY CAST(e.created_at AS date)`, p)).rows;
  const acc = (await db.query(
    `SELECT COUNT(e.confidence) AS reads, ISNULL(SUM(CASE WHEN e.confidence >= 80 THEN 1 ELSE 0 END), 0) AS confident,
            CAST(AVG(e.confidence) AS decimal(5,2)) AS averageConfidence
     ${FROM} WHERE ${where}`, p)).rows[0];
  res.json({
    range: { from, to }, totals, perDay,
    accuracy: { reads: acc.reads, confident: acc.confident, averageConfidence: acc.averageConfidence,
                confidentShare: acc.reads ? Math.round((acc.confident / acc.reads) * 1000) / 10 : null },
  });
});

module.exports = router;
