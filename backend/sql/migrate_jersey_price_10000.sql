-- Run once on an existing database to update all jersey rental prices.
USE db_sewa_jersey_futsal;

UPDATE products
SET rental_price = 10000.00
WHERE product_type = 'jersey';
