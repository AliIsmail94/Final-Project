-- ParkVision AI - migration 002: business rules as database constraints, plus indexes.
-- These go beyond the ERD's column list; each one is explained in docs/DATABASE.md.

-- BR-02: a driver belongs to one entity, an admin to none.
ALTER TABLE users ADD CONSTRAINT CK_users_entity_by_role
  CHECK ((role = 'driver' AND entity_id IS NOT NULL) OR (role = 'admin' AND entity_id IS NULL));

-- The API looks drivers up by phone as well as e-mail, and rejects duplicate phones (409 phone_taken).
ALTER TABLE users ADD CONSTRAINT UQ_users_phone UNIQUE (phone);

-- A lot can never show a negative or more-than-full count.
ALTER TABLE parking_lots ADD CONSTRAINT CK_lots_slots
  CHECK (total_slots > 0 AND occupied_slots >= 0 AND occupied_slots <= total_slots);

-- Visit consistency: open <=> no exit time; exit never before entry.
ALTER TABLE visits ADD CONSTRAINT CK_visits_open_closed
  CHECK ((status = 'open' AND exit_time IS NULL AND duration_min IS NULL)
      OR (status = 'closed' AND exit_time IS NOT NULL AND exit_time >= entry_time));

-- A vehicle can be parked only once at a time.
CREATE UNIQUE INDEX UX_visits_one_open_per_vehicle ON visits (vehicle_id) WHERE status = 'open';

-- Confidence is a percentage.
ALTER TABLE gate_events ADD CONSTRAINT CK_events_confidence CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 100));

-- Indexes named in the ERD design decisions (plate_number is already indexed by its UNIQUE constraint).
CREATE INDEX IX_gate_events_created_at ON gate_events (created_at);
CREATE INDEX IX_gate_events_gate ON gate_events (gate_id);
CREATE INDEX IX_gate_events_vehicle ON gate_events (vehicle_id);
CREATE INDEX IX_visits_vehicle_entry ON visits (vehicle_id, entry_time DESC);
CREATE INDEX IX_visits_lot ON visits (lot_id);
CREATE INDEX IX_vehicles_user ON vehicles (user_id);
CREATE INDEX IX_vehicles_status ON vehicles (status);
CREATE INDEX IX_notifications_user_sent ON notifications (user_id, sent_at DESC);
CREATE INDEX IX_reviews_pending ON manual_reviews (outcome, opened_at);
