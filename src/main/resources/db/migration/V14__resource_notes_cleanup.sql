-- Replace resource compliance fields with a single notes field.
-- Rebuild table for SQLite compatibility and to remove old columns.
CREATE TABLE booking_resources_new (
    id VARCHAR(255) NOT NULL PRIMARY KEY,
    resource_type VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL,
    rental_tax_per_night INTEGER,
    notes TEXT
);

INSERT INTO booking_resources_new (id, resource_type, name, active, rental_tax_per_night, notes)
SELECT id, resource_type, name, active, rental_tax_per_night, NULL
FROM booking_resources;

DROP TABLE booking_resources;
ALTER TABLE booking_resources_new RENAME TO booking_resources;
