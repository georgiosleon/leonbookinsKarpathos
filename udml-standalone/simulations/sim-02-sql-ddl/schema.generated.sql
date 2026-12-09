-- Generated from UDML (skeleton). Review types/nullability/FKs/migrations before use.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT NOT NULL,
  user_id INTEGER,
  room_id TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  num_of_nights INTEGER,
  charge INTEGER,
  received INTEGER,
  commission INTEGER,
  rental_tax INTEGER,
  balance INTEGER,
  due_date TEXT,
  status TEXT NOT NULL,
  customer_type_id TEXT,
  agency TEXT,
  num_of_guests INTEGER,
  request_DateTime TEXT,
  PRIMARY KEY (id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (customer_type_id) REFERENCES customer_types(id)
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  name TEXT NOT NULL,
  active INTEGER NOT NULL,
  rental_tax_per_night INTEGER,
  display_order INTEGER,
  housekeeping_status TEXT,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL,
  is_active INTEGER NOT NULL,
  created_at TEXT,
  PRIMARY KEY (id)
);
