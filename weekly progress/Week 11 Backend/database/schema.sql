-- ParkVision AI: complete schema, the three migrations in order.
-- Generated for reading. To build a database use the migrations (npm run migrate in the back end),
-- which also record what has been applied in schema_migrations.

-- ============ migrations/001_initial_schema.sql ============
-- ParkVision AI - migration 001: the 11 tables of the updated ERD (ERD updated/ParkVision_AI_ERD.pptx)
-- Target: SQL Server 2019+ / Express. Type mapping from the ERD is documented in docs/DATABASE.md.

CREATE TABLE entities (
  entity_id   INT IDENTITY(1,1) NOT NULL,
  name        NVARCHAR(100) NOT NULL,
  created_at  DATETIME2(0)  NOT NULL CONSTRAINT DF_entities_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_entities PRIMARY KEY (entity_id),
  CONSTRAINT UQ_entities_name UNIQUE (name)
);

CREATE TABLE locations (
  location_id INT IDENTITY(1,1) NOT NULL,
  entity_id   INT NOT NULL,
  name        NVARCHAR(60) NOT NULL,
  CONSTRAINT PK_locations PRIMARY KEY (location_id),
  CONSTRAINT FK_locations_entity FOREIGN KEY (entity_id) REFERENCES entities (entity_id),
  CONSTRAINT UQ_locations_entity_name UNIQUE (entity_id, name)
);

CREATE TABLE users (
  user_id        INT IDENTITY(1,1) NOT NULL,
  entity_id      INT NULL,
  full_name      NVARCHAR(100) NOT NULL,
  email          NVARCHAR(120) NOT NULL,
  phone          NVARCHAR(20)  NOT NULL,
  password_hash  NVARCHAR(255) NOT NULL,
  role           NVARCHAR(10)  NOT NULL,
  notify_gate    BIT NOT NULL CONSTRAINT DF_users_notify DEFAULT 1,
  created_at     DATETIME2(0) NOT NULL CONSTRAINT DF_users_created DEFAULT SYSUTCDATETIME(),
  last_login_at  DATETIME2(0) NULL,
  CONSTRAINT PK_users PRIMARY KEY (user_id),
  CONSTRAINT FK_users_entity FOREIGN KEY (entity_id) REFERENCES entities (entity_id),
  CONSTRAINT UQ_users_email UNIQUE (email),
  CONSTRAINT CK_users_role CHECK (role IN ('driver', 'admin'))
);

CREATE TABLE vehicles (
  vehicle_id        INT IDENTITY(1,1) NOT NULL,
  user_id           INT NOT NULL,
  plate_number      NVARCHAR(15) NOT NULL,
  make_model        NVARCHAR(60) NULL,
  color             NVARCHAR(30) NULL,
  status            NVARCHAR(10) NOT NULL CONSTRAINT DF_vehicles_status DEFAULT 'pending',
  rejection_reason  NVARCHAR(255) NULL,
  created_at        DATETIME2(0) NOT NULL CONSTRAINT DF_vehicles_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_vehicles PRIMARY KEY (vehicle_id),
  CONSTRAINT FK_vehicles_user FOREIGN KEY (user_id) REFERENCES users (user_id),
  CONSTRAINT UQ_vehicles_plate UNIQUE (plate_number),
  CONSTRAINT CK_vehicles_status CHECK (status IN ('pending', 'approved', 'rejected', 'blocked'))
);

CREATE TABLE admin_actions (
  action_id   INT IDENTITY(1,1) NOT NULL,
  admin_id    INT NOT NULL,
  vehicle_id  INT NOT NULL,
  action      NVARCHAR(10) NOT NULL,
  reason      NVARCHAR(255) NULL,
  created_at  DATETIME2(0) NOT NULL CONSTRAINT DF_admin_actions_created DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_admin_actions PRIMARY KEY (action_id),
  CONSTRAINT FK_admin_actions_admin FOREIGN KEY (admin_id) REFERENCES users (user_id),
  CONSTRAINT FK_admin_actions_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (vehicle_id),
  CONSTRAINT CK_admin_actions_action CHECK (action IN ('approve', 'reject', 'block', 'unblock'))
);

CREATE TABLE notifications (
  notification_id INT IDENTITY(1,1) NOT NULL,
  user_id         INT NOT NULL,
  type            NVARCHAR(10) NOT NULL,
  title           NVARCHAR(80) NOT NULL,
  message         NVARCHAR(255) NOT NULL,
  is_read         BIT NOT NULL CONSTRAINT DF_notifications_read DEFAULT 0,
  sent_at         DATETIME2(0) NOT NULL CONSTRAINT DF_notifications_sent DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_notifications PRIMARY KEY (notification_id),
  CONSTRAINT FK_notifications_user FOREIGN KEY (user_id) REFERENCES users (user_id),
  CONSTRAINT CK_notifications_type CHECK (type IN ('entry', 'exit', 'approved', 'rejected', 'spaces'))
);

CREATE TABLE parking_lots (
  lot_id          INT IDENTITY(1,1) NOT NULL,
  location_id     INT NOT NULL,
  name            NVARCHAR(60) NOT NULL,
  total_slots     INT NOT NULL,
  occupied_slots  INT NOT NULL CONSTRAINT DF_lots_occupied DEFAULT 0,
  updated_at      DATETIME2(0) NOT NULL CONSTRAINT DF_lots_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_parking_lots PRIMARY KEY (lot_id),
  CONSTRAINT FK_lots_location FOREIGN KEY (location_id) REFERENCES locations (location_id),
  CONSTRAINT UQ_lots_location_name UNIQUE (location_id, name)
);

CREATE TABLE gates (
  gate_id     INT IDENTITY(1,1) NOT NULL,
  lot_id      INT NOT NULL,
  name        NVARCHAR(40) NOT NULL,
  direction   NVARCHAR(5)  NOT NULL,
  camera_url  NVARCHAR(255) NULL,
  is_online   BIT NOT NULL CONSTRAINT DF_gates_online DEFAULT 0,
  CONSTRAINT PK_gates PRIMARY KEY (gate_id),
  CONSTRAINT FK_gates_lot FOREIGN KEY (lot_id) REFERENCES parking_lots (lot_id),
  CONSTRAINT UQ_gates_lot_name UNIQUE (lot_id, name),
  CONSTRAINT CK_gates_direction CHECK (direction IN ('entry', 'exit'))
);

CREATE TABLE visits (
  visit_id      INT IDENTITY(1,1) NOT NULL,
  vehicle_id    INT NOT NULL,
  lot_id        INT NOT NULL,
  entry_time    DATETIME2(0) NOT NULL CONSTRAINT DF_visits_entry DEFAULT SYSUTCDATETIME(),
  exit_time     DATETIME2(0) NULL,
  duration_min  INT NULL,
  status        NVARCHAR(6) NOT NULL CONSTRAINT DF_visits_status DEFAULT 'open',
  CONSTRAINT PK_visits PRIMARY KEY (visit_id),
  CONSTRAINT FK_visits_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (vehicle_id),
  CONSTRAINT FK_visits_lot FOREIGN KEY (lot_id) REFERENCES parking_lots (lot_id),
  CONSTRAINT CK_visits_status CHECK (status IN ('open', 'closed'))
);

CREATE TABLE gate_events (
  event_id      INT IDENTITY(1,1) NOT NULL,
  gate_id       INT NOT NULL,
  vehicle_id    INT NULL,
  visit_id      INT NULL,
  plate_read    NVARCHAR(15) NULL,
  confidence    DECIMAL(5,2) NULL,
  snapshot_key  NVARCHAR(255) NOT NULL,
  decision      NVARCHAR(6) NOT NULL,
  decided_by    NVARCHAR(7) NOT NULL,
  created_at    DATETIME2(3) NOT NULL CONSTRAINT DF_events_created DEFAULT SYSUTCDATETIME(),
  opened_at     DATETIME2(3) NULL,
  CONSTRAINT PK_gate_events PRIMARY KEY (event_id),
  CONSTRAINT FK_events_gate FOREIGN KEY (gate_id) REFERENCES gates (gate_id),
  CONSTRAINT FK_events_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (vehicle_id),
  CONSTRAINT FK_events_visit FOREIGN KEY (visit_id) REFERENCES visits (visit_id),
  CONSTRAINT CK_events_decision CHECK (decision IN ('opened', 'denied', 'review')),
  CONSTRAINT CK_events_decided_by CHECK (decided_by IN ('auto', 'admin', 'timeout'))
);

CREATE TABLE manual_reviews (
  review_id        INT IDENTITY(1,1) NOT NULL,
  event_id         INT NOT NULL,
  admin_id         INT NULL,
  corrected_plate  NVARCHAR(15) NULL,
  outcome          NVARCHAR(9) NOT NULL CONSTRAINT DF_reviews_outcome DEFAULT 'pending',
  opened_at        DATETIME2(3) NOT NULL CONSTRAINT DF_reviews_opened DEFAULT SYSUTCDATETIME(),
  decided_at       DATETIME2(3) NULL,
  CONSTRAINT PK_manual_reviews PRIMARY KEY (review_id),
  CONSTRAINT UQ_reviews_event UNIQUE (event_id),
  CONSTRAINT FK_reviews_event FOREIGN KEY (event_id) REFERENCES gate_events (event_id),
  CONSTRAINT FK_reviews_admin FOREIGN KEY (admin_id) REFERENCES users (user_id),
  CONSTRAINT CK_reviews_outcome CHECK (outcome IN ('pending', 'opened', 'denied', 'timed_out'))
);

-- ============ migrations/002_integrity_rules_and_indexes.sql ============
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

-- ============ migrations/003_site_details_for_the_apps.sql ============
-- ParkVision AI - migration 003: fields the driver app shows that the first ERD did not have.
-- Entity type (icon and label in the app), the parking office contact of each location
-- (shown to a driver whose plate is rejected or blocked) and a short description of each lot.

ALTER TABLE entities ADD type NVARCHAR(12) NOT NULL CONSTRAINT DF_entities_type DEFAULT 'company';
-- EXEC: SQL Server cannot use a column in the same batch that adds it.
EXEC('ALTER TABLE entities ADD CONSTRAINT CK_entities_type CHECK (type IN (''university'', ''mall'', ''hospital'', ''residential'', ''company''))');

ALTER TABLE locations ADD office_phone NVARCHAR(20) NULL;
ALTER TABLE locations ADD office_email NVARCHAR(120) NULL;

ALTER TABLE parking_lots ADD description NVARCHAR(120) NULL;
