-- Run once on existing databases before deploying the delivery checkout.
USE db_sewa_jersey_futsal;

ALTER TABLE rentals
  ADD COLUMN fulfillment_method ENUM('pickup', 'delivery') NOT NULL DEFAULT 'pickup' AFTER location_id,
  ADD COLUMN delivery_address TEXT NULL AFTER fulfillment_method,
  ADD COLUMN delivery_point POINT SRID 4326 NULL AFTER delivery_address,
  ADD COLUMN delivery_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER delivery_point;
