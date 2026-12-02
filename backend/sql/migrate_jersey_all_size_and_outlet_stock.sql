-- Run once on an existing database to assign 10 units of each jersey model to every active outlet.
CREATE TABLE IF NOT EXISTS product_location_stock (
  product_id INT NOT NULL,
  location_id INT NOT NULL,
  stock_total INT NOT NULL DEFAULT 0,
  stock_available INT NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, location_id),
  CONSTRAINT fk_product_location_stock_product
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_location_stock_location
    FOREIGN KEY (location_id) REFERENCES rental_locations(location_id) ON DELETE CASCADE
);

UPDATE jersey_details
SET size = 'All Size';

INSERT INTO product_location_stock (product_id, location_id, stock_total, stock_available)
SELECT jd.product_id, loc.location_id, 10, 10
FROM jersey_details jd
CROSS JOIN rental_locations loc
WHERE loc.is_active = TRUE
ON DUPLICATE KEY UPDATE
  stock_total = 10,
  stock_available = 10;

UPDATE jersey_details jd
LEFT JOIN (
  SELECT product_id, SUM(stock_total) AS stock_total, SUM(stock_available) AS stock_available
  FROM product_location_stock
  GROUP BY product_id
) outlet_stock ON outlet_stock.product_id = jd.product_id
SET jd.stock_total = COALESCE(outlet_stock.stock_total, 0),
    jd.stock_available = COALESCE(outlet_stock.stock_available, 0);
