USE db_sewa_jersey_futsal;

UPDATE rental_locations
SET location_point = ST_SRID(POINT(106.1054334086125, -2.1172872134712026), 4326)
WHERE location_name = 'Toko Utama';
