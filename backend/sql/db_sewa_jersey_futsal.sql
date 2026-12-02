-- Database Schema: db_sewa_jersey_futsal
-- Platform: Sewa Jersey Pangkalpinang

CREATE DATABASE IF NOT EXISTS db_sewa_jersey_futsal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_sewa_jersey_futsal;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone_number VARCHAR(30) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  product_id INT AUTO_INCREMENT PRIMARY KEY,
  product_name VARCHAR(160) NOT NULL,
  product_type ENUM('jersey', 'ball') NOT NULL,
  description TEXT,
  rental_price DECIMAL(10, 2) NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jersey_details (
  jersey_id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  team_name VARCHAR(120) NOT NULL,
  size VARCHAR(40) NOT NULL,
  color VARCHAR(60) NOT NULL,
  stock_total INT NOT NULL DEFAULT 0,
  stock_available INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_jersey_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ball_details (
  ball_id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  ball_size VARCHAR(40) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  stock_total INT NOT NULL DEFAULT 0,
  stock_available INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_ball_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rental_locations (
  location_id INT AUTO_INCREMENT PRIMARY KEY,
  location_name VARCHAR(120) NOT NULL,
  address TEXT NOT NULL,
  location_point POINT SRID 4326 NOT NULL,
  phone_number VARCHAR(30) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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

CREATE TABLE IF NOT EXISTS rentals (
  rental_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  location_id INT NOT NULL,
  fulfillment_method ENUM('pickup', 'delivery') NOT NULL DEFAULT 'pickup',
  delivery_address TEXT NULL,
  delivery_point POINT SRID 4326 NULL,
  delivery_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  rental_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  start_date DATE NOT NULL,
  due_date DATE NOT NULL,
  rental_status ENUM('pending', 'confirmed', 'rented', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_rentals_user FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_rentals_location FOREIGN KEY (location_id) REFERENCES rental_locations(location_id)
);

CREATE TABLE IF NOT EXISTS rental_items (
  rental_item_id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  price_per_item DECIMAL(10, 2) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_items_rental FOREIGN KEY (rental_id) REFERENCES rentals(rental_id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT NOT NULL,
  payment_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  amount DECIMAL(10, 2) NOT NULL,
  payment_method VARCHAR(60) NOT NULL,
  payment_status ENUM('pending', 'paid', 'failed') NOT NULL DEFAULT 'pending',
  CONSTRAINT fk_payments_rental FOREIGN KEY (rental_id) REFERENCES rentals(rental_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS returns (
  return_id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT NOT NULL,
  return_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  condition_notes TEXT,
  late_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  return_status ENUM('good', 'damaged', 'lost') NOT NULL DEFAULT 'good',
  CONSTRAINT fk_returns_rental FOREIGN KEY (rental_id) REFERENCES rentals(rental_id) ON DELETE CASCADE
);

-- Seed Rental Locations (Pangkalpinang, Bangka Belitung)
INSERT INTO rental_locations (location_name, address, location_point, phone_number) VALUES
('Toko Utama', 'Jl. Jenderal Sudirman No. 48, Taman Sari, Pangkalpinang, Bangka Belitung', ST_SRID(POINT(106.1054334086125, -2.1172872134712026), 4326), '0812-7100-1001'),
('Cabang Gabek Arena', 'Jl. Soekarno-Hatta KM 4, Gabek, Pangkalpinang, Bangka Belitung', ST_SRID(POINT(106.1014, -2.1045), 4326), '0812-7100-2002');

-- Seed Products & Details
INSERT INTO products (product_name, product_type, description, rental_price, status) VALUES
('Jersey Garuda Babel Home (Navy Gold)', 'jersey', 'Setelan jersey futsal dry-fit premium warna navy dengan aksen kerah emas.', 10000.00, 'active'),
('Jersey Bangka Emerald Away', 'jersey', 'Jersey tim futsal warna hijau zamrud dengan bahu putih klasik.', 10000.00, 'active'),
('Jersey Elang Timah Crimson Pro', 'jersey', 'Jersey pertandingan merah crimson & hitam dengan panel bahu geometris.', 10000.00, 'active'),
('Jersey Kiper Nusantara Navy (Setelan)', 'jersey', 'Jersey khusus penjaga gawang dengan bahan elastis fleksibel.', 10000.00, 'active'),
('Bola Futsal Specs Match Pro FIFA', 'ball', 'Bola futsal resmi pantulan rendah (low-bounce) berstandar turnamen.', 25000.00, 'active'),
('Bola Futsal Ortuseight Gold Edition', 'ball', 'Bola latihan dan pertandingan indoor ukuran 4 dengan motif emas-navy.', 22000.00, 'active');

INSERT INTO jersey_details (product_id, team_name, size, color, stock_total, stock_available) VALUES
(1, 'Garuda Babel FC', 'All Size', 'Navy & Emas', 20, 20),
(2, 'Bangka United', 'All Size', 'Hijau Emerald & Putih', 20, 20),
(3, 'Elang Timah PKP', 'All Size', 'Merah Crimson & Hitam', 20, 20),
(4, 'Nusantara Keeper', 'All Size', 'Navy Gelap', 20, 20);

INSERT INTO product_location_stock (product_id, location_id, stock_total, stock_available)
SELECT jd.product_id, loc.location_id, 10, 10
FROM jersey_details jd
CROSS JOIN rental_locations loc
WHERE loc.is_active = TRUE;

INSERT INTO ball_details (product_id, ball_size, brand, stock_total, stock_available) VALUES
(5, 'Size 4 (Futsal Resmi)', 'Specs Indonesia', 10, 9),
(6, 'Size 4 (Indoor Pro)', 'Ortuseight', 12, 10);
