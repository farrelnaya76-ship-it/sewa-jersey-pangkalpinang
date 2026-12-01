-- Run once on an existing database before enabling date-based availability.
-- Restores reserved quantities to each product's base rental capacity.
UPDATE jersey_details jd
LEFT JOIN (
  SELECT ri.product_id, SUM(ri.quantity) AS reserved_quantity
  FROM rental_items ri
  JOIN rentals r ON r.rental_id = ri.rental_id
  WHERE r.rental_status IN ('pending', 'confirmed', 'rented')
  GROUP BY ri.product_id
) reservations ON reservations.product_id = jd.product_id
SET jd.stock_available = LEAST(
  jd.stock_total,
  jd.stock_available + COALESCE(reservations.reserved_quantity, 0)
);

UPDATE ball_details bd
LEFT JOIN (
  SELECT ri.product_id, SUM(ri.quantity) AS reserved_quantity
  FROM rental_items ri
  JOIN rentals r ON r.rental_id = ri.rental_id
  WHERE r.rental_status IN ('pending', 'confirmed', 'rented')
  GROUP BY ri.product_id
) reservations ON reservations.product_id = bd.product_id
SET bd.stock_available = LEAST(
  bd.stock_total,
  bd.stock_available + COALESCE(reservations.reserved_quantity, 0)
);
