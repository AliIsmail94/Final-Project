// Gate business rules (BR-04 .. BR-07). Every decision runs in one transaction, so the visit,
// the slot count, the gate event and the notification either all happen or none do.
const config = require('../config');
const db = require('../db');
const logger = require('../logger');
const { AppError, notFound, conflict, unprocessable } = require('../errors');

const INSERT_EVENT = `
  INSERT INTO gate_events (gate_id, vehicle_id, visit_id, plate_read, confidence, snapshot_key, decision, decided_by, opened_at)
  OUTPUT inserted.event_id, inserted.created_at
  VALUES (@gate, @vehicle, @visit, @plate, @conf, @snap, @decision, @by, CASE WHEN @decision = 'opened' THEN SYSUTCDATETIME() END)`;

async function notify(tx, userId, type, title, message) {
  // Entry/exit messages respect the driver's "gate notifications" switch.
  await db.query(
    `INSERT INTO notifications (user_id, type, title, message)
     SELECT user_id, @type, @title, @msg FROM users WHERE user_id = @uid AND notify_gate = 1`,
    { uid: userId, type, title, msg: message }, tx);
}

// Takes one slot atomically and starts a visit. Returns { visitId } or { reason }.
async function openEntry(tx, vehicle, lotId) {
  const inside = await db.query("SELECT 1 AS x FROM visits WHERE vehicle_id = @v AND status = 'open'", { v: vehicle.vehicle_id }, tx);
  if (inside.rows.length) return { reason: 'already_inside' };
  // The WHERE clause makes "is there a free slot" and "take it" a single atomic step: no overbooking.
  const slot = await db.query(
    `UPDATE parking_lots SET occupied_slots = occupied_slots + 1, updated_at = SYSUTCDATETIME()
     WHERE lot_id = @lot AND occupied_slots < total_slots`, { lot: lotId }, tx);
  if (!slot.rowsAffected[0]) return { reason: 'lot_full' };
  const visit = await db.query(
    'INSERT INTO visits (vehicle_id, lot_id) OUTPUT inserted.visit_id VALUES (@v, @lot)', { v: vehicle.vehicle_id, lot: lotId }, tx);
  return { visitId: visit.rows[0].visit_id };
}

async function findVehicle(tx, plate) {
  if (!plate) return null;
  const { rows } = await db.query('SELECT vehicle_id, user_id, status, plate_number FROM vehicles WHERE plate_number = @p', { p: plate }, tx);
  return rows[0] || null;
}

async function recordEvent(tx, gate, { vehicle, visitId, plate, confidence, snapshotKey, decision, by }) {
  const r = await db.query(INSERT_EVENT, {
    gate: gate.gate_id, vehicle: db.typed.int(vehicle && vehicle.vehicle_id), visit: db.typed.int(visitId),
    plate: db.typed.text(plate), conf: db.typed.decimal(confidence), snap: snapshotKey, decision, by,
  }, tx);
  return r.rows[0];
}

// POST /api/gate/events: the AI service reports one car at one gate and receives the decision.
async function handleGateEvent({ gateId, plate, confidence, snapshotKey }) {
  const out = await db.withTransaction(async (tx) => {
    const g = await db.query('SELECT gate_id, lot_id, direction, name FROM gates WHERE gate_id = @id', { id: gateId }, tx);
    if (!g.rows.length) throw notFound('Unknown gate.');
    const gate = g.rows[0];
    const vehicle = await findVehicle(tx, plate);
    const base = { vehicle, plate, confidence, snapshotKey };

    if (gate.direction === 'exit') {
      // BR-05: the exit gate always opens. An exit with no open visit is flagged for the admin.
      let visit = null;
      if (vehicle) {
        visit = (await db.query("SELECT visit_id, lot_id FROM visits WHERE vehicle_id = @v AND status = 'open'", { v: vehicle.vehicle_id }, tx)).rows[0];
      }
      if (visit) {
        await db.query(
          `UPDATE visits SET status = 'closed', exit_time = SYSUTCDATETIME(), duration_min = DATEDIFF(minute, entry_time, SYSUTCDATETIME())
           WHERE visit_id = @id AND status = 'open'`, { id: visit.visit_id }, tx);
        await db.query(
          `UPDATE parking_lots SET occupied_slots = occupied_slots - 1, updated_at = SYSUTCDATETIME()
           WHERE lot_id = @lot AND occupied_slots > 0`, { lot: visit.lot_id }, tx);
        await notify(tx, vehicle.user_id, 'exit', 'Goodbye! Gate opened', `Exit recorded for ${vehicle.plate_number}.`);
      }
      const ev = await recordEvent(tx, gate, { ...base, visitId: visit && visit.visit_id, decision: 'opened', by: 'auto' });
      return { eventId: ev.event_id, decision: 'opened', direction: 'exit', flagged: !visit, reason: visit ? undefined : 'exit_without_visit' };
    }

    // ---- entry gate ----
    // BR-06: unreadable or under 80%: admin review, never opened automatically.
    if (!plate || confidence == null || confidence < config.confidenceThreshold) {
      const ev = await recordEvent(tx, gate, { ...base, visitId: null, decision: 'review', by: 'auto' });
      const rv = await db.query('INSERT INTO manual_reviews (event_id) OUTPUT inserted.review_id VALUES (@e)', { e: ev.event_id }, tx);
      return { eventId: ev.event_id, reviewId: rv.rows[0].review_id, decision: 'review', direction: 'entry', timeoutSeconds: config.reviewTimeoutSeconds };
    }
    let denyReason = null;
    let visitId = null;
    if (!vehicle) denyReason = 'unregistered_plate';
    else if (vehicle.status !== 'approved') denyReason = `vehicle_${vehicle.status}`; // BR-04
    else {
      const o = await openEntry(tx, vehicle, gate.lot_id);
      if (o.reason) denyReason = o.reason; else visitId = o.visitId;
    }
    const ev = await recordEvent(tx, gate, { ...base, visitId, decision: denyReason ? 'denied' : 'opened', by: 'auto' });
    if (!denyReason) await notify(tx, vehicle.user_id, 'entry', 'Welcome! Gate opened', `Entry recorded for ${vehicle.plate_number}.`);
    return { eventId: ev.event_id, decision: denyReason ? 'denied' : 'opened', direction: 'entry', visitId: visitId || undefined, reason: denyReason || undefined };
  });
  logger.info('gate_event', { eventId: out.eventId, gateId, decision: out.decision, reason: out.reason });
  return out;
}

// BR-06: a review nobody decided within the timeout is denied by the server itself.
async function expirePendingReviews() {
  const { rows } = await db.query(
    `SET XACT_ABORT ON;
     BEGIN TRAN;
     DECLARE @t TABLE (event_id INT);
     UPDATE manual_reviews SET outcome = 'timed_out', decided_at = SYSUTCDATETIME()
       OUTPUT inserted.event_id INTO @t
       WHERE outcome = 'pending' AND opened_at <= DATEADD(second, -@secs, SYSUTCDATETIME());
     UPDATE gate_events SET decision = 'denied', decided_by = 'timeout' WHERE event_id IN (SELECT event_id FROM @t);
     COMMIT;
     SELECT event_id FROM @t;`, { secs: config.reviewTimeoutSeconds });
  if (rows.length) logger.info('reviews_timed_out', { count: rows.length });
  return rows.length;
}

// POST /api/admin/gate-events/:id/review: the admin opens or denies a low-confidence read.
async function resolveReview(eventId, adminId, { open, correctedPlate }) {
  await expirePendingReviews();
  const out = await db.withTransaction(async (tx) => {
    const r = await db.query(
      `SELECT e.event_id, e.plate_read, e.snapshot_key, g.gate_id, g.lot_id, mr.review_id, mr.outcome
       FROM gate_events e JOIN gates g ON g.gate_id = e.gate_id
       JOIN manual_reviews mr ON mr.event_id = e.event_id WHERE e.event_id = @id`, { id: eventId }, tx);
    if (!r.rows.length) throw notFound('There is no review for that gate event.');
    const ev = r.rows[0];

    // Claiming the review with "WHERE outcome = 'pending'" means only one decision can ever win.
    const claim = await db.query(
      `UPDATE manual_reviews SET admin_id = @admin, corrected_plate = @cp, decided_at = SYSUTCDATETIME(),
              outcome = @outcome WHERE review_id = @rid AND outcome = 'pending'`,
      { admin: adminId, cp: db.typed.text(correctedPlate), outcome: open ? 'opened' : 'denied', rid: ev.review_id }, tx);
    if (!claim.rowsAffected[0]) throw conflict('already_resolved', 'This review was already decided or timed out.');

    if (!open) {
      await db.query("UPDATE gate_events SET decision = 'denied', decided_by = 'admin' WHERE event_id = @id", { id: eventId }, tx);
      return { eventId, decision: 'denied' };
    }
    const plate = correctedPlate || ev.plate_read;
    const vehicle = await findVehicle(tx, plate);
    if (!vehicle) throw unprocessable('no_matching_vehicle', 'No registered vehicle has that plate. Correct the plate or deny the car.');
    if (vehicle.status !== 'approved') throw unprocessable('vehicle_not_approved', `That vehicle is ${vehicle.status}, so the gate cannot open for it.`);
    const o = await openEntry(tx, vehicle, ev.lot_id);
    if (o.reason === 'lot_full') throw conflict('lot_full', 'The parking lot is full.');
    if (o.reason) throw conflict(o.reason, 'This vehicle is already inside.');
    await db.query(
      `UPDATE gate_events SET decision = 'opened', decided_by = 'admin', vehicle_id = @v, visit_id = @visit, opened_at = SYSUTCDATETIME()
       WHERE event_id = @id`, { v: vehicle.vehicle_id, visit: o.visitId, id: eventId }, tx);
    await notify(tx, vehicle.user_id, 'entry', 'Welcome! Gate opened', `Entry recorded for ${vehicle.plate_number}.`);
    return { eventId, decision: 'opened', visitId: o.visitId };
  });
  logger.info('review_resolved', { eventId, adminId, decision: out.decision });
  return out;
}

module.exports = { handleGateEvent, resolveReview, expirePendingReviews };
