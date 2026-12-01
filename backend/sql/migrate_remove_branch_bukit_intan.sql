USE db_sewa_jersey_futsal;

ALTER TABLE rental_locations
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE rental_locations
SET is_active = FALSE
WHERE location_name = 'Cabang Air Itam Bukit Intan';
