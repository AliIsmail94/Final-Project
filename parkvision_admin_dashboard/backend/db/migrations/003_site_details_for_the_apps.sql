-- ParkVision AI - migration 003: fields the driver app shows that the first ERD did not have.
-- Entity type (icon and label in the app), the parking office contact of each location
-- (shown to a driver whose plate is rejected or blocked) and a short description of each lot.

ALTER TABLE entities ADD type NVARCHAR(12) NOT NULL CONSTRAINT DF_entities_type DEFAULT 'company';
-- EXEC: SQL Server cannot use a column in the same batch that adds it.
EXEC('ALTER TABLE entities ADD CONSTRAINT CK_entities_type CHECK (type IN (''university'', ''mall'', ''hospital'', ''residential'', ''company''))');

ALTER TABLE locations ADD office_phone NVARCHAR(20) NULL;
ALTER TABLE locations ADD office_email NVARCHAR(120) NULL;

ALTER TABLE parking_lots ADD description NVARCHAR(120) NULL;
