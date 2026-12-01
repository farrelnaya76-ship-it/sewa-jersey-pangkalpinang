import { getPool, useMockDatabase } from '../config/db.js';
import { mockDb, nowSqlTimestamp } from '../data/mockStore.js';
import {
  getAvailableQuantity,
  getReservedQuantityForPeriod,
  isValidRentalDateRange,
} from '../utils/rentalAvailability.js';

function mergeProductDetails(product, jersey, ball) {
  return {
    product_id: product.product_id,
    product_name: product.product_name,
    product_type: product.product_type,
    description: product.description,
    image_url: product.image_url || null,
    rental_price: Number(product.rental_price),
    status: product.status,
    created_at: product.created_at,
    team_name: jersey ? jersey.team_name : null,
    size: jersey ? jersey.size : null,
    color: jersey ? jersey.color : null,
    ball_size: ball ? ball.ball_size : null,
    brand: ball ? ball.brand : null,
    stock_total: jersey ? Number(jersey.stock_total) : ball ? Number(ball.stock_total) : 0,
    stock_available: jersey
      ? Number(jersey.stock_available)
      : ball
      ? Number(ball.stock_available)
      : 0,
  };
}

export async function getActiveProducts(_req, res) {
  try {
    if (await useMockDatabase()) {
      const activeProducts = mockDb.products
        .filter((p) => p.status === 'active')
        .map((p) => {
          const jersey = mockDb.jersey_details.find((j) => j.product_id === p.product_id);
          const ball = mockDb.ball_details.find((b) => b.product_id === p.product_id);
          return mergeProductDetails(p, jersey, ball);
        });
      return res.json({ products: activeProducts });
    }

    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT
        p.product_id,
        p.product_name,
        p.product_type,
        p.description,
        p.image_url,
        p.rental_price,
        p.status,
        p.created_at,
        jd.team_name,
        jd.size,
        jd.color,
        bd.ball_size,
        bd.brand,
        COALESCE(jd.stock_total, bd.stock_total, 0) AS stock_total,
        COALESCE(jd.stock_available, bd.stock_available, 0) AS stock_available
      FROM products p
      LEFT JOIN jersey_details jd ON jd.product_id = p.product_id
      LEFT JOIN ball_details bd ON bd.product_id = p.product_id
      WHERE p.status = 'active'
      ORDER BY p.product_type ASC, p.product_id ASC`
    );

    const formatted = rows.map((r) => ({
      ...r,
      rental_price: Number(r.rental_price),
      stock_total: Number(r.stock_total),
      stock_available: Number(r.stock_available),
    }));

    return res.json({ products: formatted });
  } catch (error) {
    console.error('GetActiveProducts error:', error);
    return res.status(500).json({ message: 'Gagal memuat katalog produk.' });
  }
}

export async function getProductAvailability(req, res) {
  const { start_date, due_date, items } = req.body || {};
  if (!isValidRentalDateRange(start_date, due_date)) {
    return res.status(400).json({ message: 'Rentang tanggal sewa tidak valid.' });
  }
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 100 ||
    items.some(
      (item) =>
        !item ||
        typeof item !== 'object' ||
        !Number.isInteger(Number(item.product_id)) ||
        Number(item.product_id) <= 0 ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0
    )
  ) {
    return res.status(400).json({ message: 'Daftar produk dan jumlah sewa tidak valid.' });
  }

  const requestedQuantities = new Map();
  for (const item of items) {
    const productId = Number(item.product_id);
    requestedQuantities.set(
      productId,
      (requestedQuantities.get(productId) || 0) + Number(item.quantity)
    );
  }
  const productIds = [...requestedQuantities.keys()];

  try {
    if (await useMockDatabase()) {
      const availability = productIds.map((productId) => {
        const product = mockDb.products.find(
          (entry) => entry.product_id === productId && entry.status === 'active'
        );
        const detail =
          product?.product_type === 'jersey'
            ? mockDb.jersey_details.find((entry) => entry.product_id === productId)
            : mockDb.ball_details.find((entry) => entry.product_id === productId);
        const reservedQuantity = getReservedQuantityForPeriod(
          mockDb.rentals,
          mockDb.rental_items,
          productId,
          start_date,
          due_date
        );
        const stock_available = product && detail
          ? getAvailableQuantity(detail.stock_available, reservedQuantity)
          : 0;
        const requested_quantity = requestedQuantities.get(productId);

        return {
          product_id: productId,
          stock_available,
          requested_quantity,
          can_rent: Boolean(product && detail && stock_available >= requested_quantity),
        };
      });

      return res.json({ availability });
    }

    const pool = getPool();
    const placeholders = productIds.map(() => '?').join(', ');
    const [products] = await pool.execute(
      `SELECT
        p.product_id,
        COALESCE(jd.stock_available, bd.stock_available, 0) AS capacity
      FROM products p
      LEFT JOIN jersey_details jd ON jd.product_id = p.product_id
      LEFT JOIN ball_details bd ON bd.product_id = p.product_id
      WHERE p.status = 'active' AND p.product_id IN (${placeholders})`,
      productIds
    );
    const [reservations] = await pool.execute(
      `SELECT ri.product_id, SUM(ri.quantity) AS reserved_quantity
      FROM rental_items ri
      JOIN rentals r ON r.rental_id = ri.rental_id
      WHERE ri.product_id IN (${placeholders})
        AND r.rental_status IN ('pending', 'confirmed', 'rented')
        AND r.start_date <= ?
        AND r.due_date >= ?
      GROUP BY ri.product_id`,
      [...productIds, due_date, start_date]
    );

    const capacities = new Map(
      products.map((product) => [Number(product.product_id), Number(product.capacity)])
    );
    const reservedByProduct = new Map(
      reservations.map((reservation) => [
        Number(reservation.product_id),
        Number(reservation.reserved_quantity),
      ])
    );
    const availability = productIds.map((productId) => {
      const stock_available = getAvailableQuantity(
        capacities.get(productId) || 0,
        reservedByProduct.get(productId) || 0
      );
      const requested_quantity = requestedQuantities.get(productId);

      return {
        product_id: productId,
        stock_available,
        requested_quantity,
        can_rent: stock_available >= requested_quantity,
      };
    });

    return res.json({ availability });
  } catch (error) {
    console.error('GetProductAvailability error:', error);
    return res.status(500).json({ message: 'Gagal memeriksa ketersediaan produk.' });
  }
}

export async function getAdminInventory(_req, res) {
  try {
    if (await useMockDatabase()) {
      const allProducts = mockDb.products.map((p) => {
        const jersey = mockDb.jersey_details.find((j) => j.product_id === p.product_id);
        const ball = mockDb.ball_details.find((b) => b.product_id === p.product_id);
        return mergeProductDetails(p, jersey, ball);
      });
      return res.json({ inventory: allProducts });
    }

    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT
        p.product_id,
        p.product_name,
        p.product_type,
        p.description,
        p.image_url,
        p.rental_price,
        p.status,
        p.created_at,
        jd.team_name,
        jd.size,
        jd.color,
        bd.ball_size,
        bd.brand,
        COALESCE(jd.stock_total, bd.stock_total, 0) AS stock_total,
        COALESCE(jd.stock_available, bd.stock_available, 0) AS stock_available
      FROM products p
      LEFT JOIN jersey_details jd ON jd.product_id = p.product_id
      LEFT JOIN ball_details bd ON bd.product_id = p.product_id
      ORDER BY p.product_id DESC`
    );

    const formatted = rows.map((r) => ({
      ...r,
      rental_price: Number(r.rental_price),
      stock_total: Number(r.stock_total),
      stock_available: Number(r.stock_available),
    }));

    return res.json({ inventory: formatted });
  } catch (error) {
    console.error('GetAdminInventory error:', error);
    return res.status(500).json({ message: 'Gagal memuat data inventaris.' });
  }
}

export async function createAdminProduct(req, res) {
  const {
    product_name,
    product_type,
    description,
    image_url,
    rental_price,
    status = 'active',
    team_name,
    size,
    color,
    ball_size,
    brand,
    stock_total,
    stock_available,
  } = req.body || {};

  if (!product_name || !['jersey', 'ball'].includes(product_type)) {
    return res.status(400).json({
      message: 'Nama produk dan tipe produk (jersey atau ball) wajib diisi.',
    });
  }

  const priceNum = Number(rental_price);
  const totalNum = Number(stock_total);
  const availNum =
    stock_available !== undefined && stock_available !== '' ? Number(stock_available) : totalNum;

  if (!Number.isFinite(priceNum) || priceNum <= 0) {
    return res.status(400).json({ message: 'Harga sewa harus lebih besar dari 0.' });
  }
  if (!Number.isInteger(totalNum) || totalNum < 0 || !Number.isInteger(availNum) || availNum < 0) {
    return res.status(400).json({ message: 'Stok harus berupa angka bulat non-negatif.' });
  }
  if (availNum > totalNum) {
    return res.status(400).json({ message: 'Stok tersedia tidak boleh melebihi stok total.' });
  }

  if (product_type === 'jersey' && (!team_name || !size || !color)) {
    return res.status(400).json({
      message: 'Untuk jersey, nama tim, ukuran, dan warna wajib diisi.',
    });
  }
  if (product_type === 'ball' && (!ball_size || !brand)) {
    return res.status(400).json({
      message: 'Untuk bola, ukuran bola dan merek wajib diisi.',
    });
  }

  const cleanStatus = status === 'inactive' ? 'inactive' : 'active';
  const cleanImageUrl = image_url ? String(image_url).trim() : null;

  try {
    if (await useMockDatabase()) {
      const productId = mockDb.counters.product_id++;
      const product = {
        product_id: productId,
        product_name: String(product_name).trim(),
        product_type,
        description: String(description || '').trim(),
        image_url: cleanImageUrl,
        rental_price: priceNum,
        status: cleanStatus,
        created_at: nowSqlTimestamp(),
      };
      mockDb.products.push(product);

      let jersey = null;
      let ball = null;
      if (product_type === 'jersey') {
        jersey = {
          jersey_id: mockDb.counters.jersey_id++,
          product_id: productId,
          team_name: String(team_name).trim(),
          size: String(size).trim(),
          color: String(color).trim(),
          stock_total: totalNum,
          stock_available: availNum,
        };
        mockDb.jersey_details.push(jersey);
      } else {
        ball = {
          ball_id: mockDb.counters.ball_id++,
          product_id: productId,
          ball_size: String(ball_size).trim(),
          brand: String(brand).trim(),
          stock_total: totalNum,
          stock_available: availNum,
        };
        mockDb.ball_details.push(ball);
      }

      return res.status(201).json({
        message: 'Produk berhasil ditambahkan ke inventaris.',
        product: mergeProductDetails(product, jersey, ball),
      });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [prodResult] = await conn.execute(
        `INSERT INTO products (product_name, product_type, description, image_url, rental_price, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          String(product_name).trim(),
          product_type,
          String(description || '').trim(),
          cleanImageUrl,
          priceNum,
          cleanStatus,
        ]
      );
      const productId = prodResult.insertId;

      if (product_type === 'jersey') {
        await conn.execute(
          `INSERT INTO jersey_details (product_id, team_name, size, color, stock_total, stock_available)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            productId,
            String(team_name).trim(),
            String(size).trim(),
            String(color).trim(),
            totalNum,
            availNum,
          ]
        );
      } else {
        await conn.execute(
          `INSERT INTO ball_details (product_id, ball_size, brand, stock_total, stock_available)
           VALUES (?, ?, ?, ?, ?)`,
          [productId, String(ball_size).trim(), String(brand).trim(), totalNum, availNum]
        );
      }

      await conn.commit();

      const [rows] = await pool.execute(
        `SELECT
          p.product_id, p.product_name, p.product_type, p.description, p.image_url, p.rental_price, p.status, p.created_at,
          jd.team_name, jd.size, jd.color, bd.ball_size, bd.brand,
          COALESCE(jd.stock_total, bd.stock_total, 0) AS stock_total,
          COALESCE(jd.stock_available, bd.stock_available, 0) AS stock_available
        FROM products p
        LEFT JOIN jersey_details jd ON jd.product_id = p.product_id
        LEFT JOIN ball_details bd ON bd.product_id = p.product_id
        WHERE p.product_id = ?`,
        [productId]
      );

      return res.status(201).json({
        message: 'Produk berhasil ditambahkan ke inventaris.',
        product: {
          ...rows[0],
          rental_price: Number(rows[0].rental_price),
          stock_total: Number(rows[0].stock_total),
          stock_available: Number(rows[0].stock_available),
        },
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('CreateAdminProduct error:', error);
    return res.status(500).json({ message: 'Gagal menambahkan produk baru.' });
  }
}

export async function updateAdminProduct(req, res) {
  const productId = Number(req.params.productId);
  const { rental_price, status, stock_total, stock_available } = req.body || {};

  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({ message: 'ID produk tidak valid.' });
  }

  try {
    if (await useMockDatabase()) {
      const product = mockDb.products.find((p) => p.product_id === productId);
      if (!product) {
        return res.status(404).json({ message: 'Produk tidak ditemukan.' });
      }
      if (rental_price !== undefined) {
        const p = Number(rental_price);
        if (!Number.isFinite(p) || p <= 0) {
          return res.status(400).json({ message: 'Harga sewa tidak valid.' });
        }
        product.rental_price = p;
      }
      if (status && ['active', 'inactive'].includes(status)) {
        product.status = status;
      }
      const jersey = mockDb.jersey_details.find((j) => j.product_id === productId);
      const ball = mockDb.ball_details.find((b) => b.product_id === productId);
      const detail = jersey || ball;
      if (detail) {
        if (stock_total !== undefined) detail.stock_total = Math.max(0, Number(stock_total));
        if (stock_available !== undefined) {
          detail.stock_available = Math.min(detail.stock_total, Math.max(0, Number(stock_available)));
        }
      }
      return res.json({
        message: 'Data produk berhasil diperbarui.',
        product: mergeProductDetails(product, jersey, ball),
      });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [existing] = await conn.execute('SELECT * FROM products WHERE product_id = ?', [
        productId,
      ]);
      if (existing.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Produk tidak ditemukan.' });
      }

      const prod = existing[0];
      const nextPrice =
        rental_price !== undefined ? Number(rental_price) : Number(prod.rental_price);
      const nextStatus =
        status && ['active', 'inactive'].includes(status) ? status : prod.status;

      await conn.execute('UPDATE products SET rental_price = ?, status = ? WHERE product_id = ?', [
        nextPrice,
        nextStatus,
        productId,
      ]);

      if (stock_total !== undefined || stock_available !== undefined) {
        const table = prod.product_type === 'jersey' ? 'jersey_details' : 'ball_details';
        const [detRows] = await conn.execute(`SELECT * FROM ${table} WHERE product_id = ?`, [
          productId,
        ]);
        if (detRows.length > 0) {
          const nextTotal =
            stock_total !== undefined ? Math.max(0, Number(stock_total)) : detRows[0].stock_total;
          const nextAvail =
            stock_available !== undefined
              ? Math.min(nextTotal, Math.max(0, Number(stock_available)))
              : Math.min(nextTotal, detRows[0].stock_available);
          await conn.execute(
            `UPDATE ${table} SET stock_total = ?, stock_available = ? WHERE product_id = ?`,
            [nextTotal, nextAvail, productId]
          );
        }
      }

      await conn.commit();
      return res.json({ message: 'Data produk berhasil diperbarui.' });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('UpdateAdminProduct error:', error);
    return res.status(500).json({ message: 'Gagal memperbarui data produk.' });
  }
}