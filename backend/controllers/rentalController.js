import { getPool, useMockDatabase } from '../config/db.js';
import { mockDb, nowSqlTimestamp } from '../data/mockStore.js';
import {
  calculateDeliveryFee,
  getDistanceToServiceZoneKm,
  isWithinServiceZone,
} from '../../shared/serviceZone.js';
import {
  getAvailableQuantity,
  getReservedQuantityForPeriod,
  isValidRentalDateRange,
} from '../utils/rentalAvailability.js';

function calculateRentalDays(startDateStr, dueDateStr) {
  const start = new Date(`${startDateStr}T00:00:00Z`);
  const due = new Date(`${dueDateStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(due.getTime())) {
    return null;
  }
  const diffMs = due.getTime() - start.getTime();
  if (diffMs < 0) return null;
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, days);
}

function getDistanceKm(from, to) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function getDeliveryDetails(locations, destination) {
  const nearest = locations
    .map((location) => ({
      location,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      distanceKm: getDistanceKm(destination, {
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
      }),
    }))
    .filter(
      (candidate) =>
        Number.isFinite(candidate.latitude) &&
        Number.isFinite(candidate.longitude) &&
        candidate.latitude >= -90 &&
        candidate.latitude <= 90 &&
        candidate.longitude >= -180 &&
        candidate.longitude <= 180
    )
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];

  if (!nearest) return null;

  const distanceFromZoneKm = getDistanceToServiceZoneKm(
    destination.latitude,
    destination.longitude
  );
  const fee = calculateDeliveryFee(
    distanceFromZoneKm,
    isWithinServiceZone(destination.latitude, destination.longitude)
  );

  return { location: nearest.location, distanceFromZoneKm, fee };
}

function formatMockRental(rental) {
  const user = mockDb.users.find((u) => u.user_id === rental.user_id);
  const location = mockDb.rental_locations.find((l) => l.location_id === rental.location_id);
  const payment = mockDb.payments.find((p) => p.rental_id === rental.rental_id) || null;
  const returnRecord = mockDb.returns.find((r) => r.rental_id === rental.rental_id) || null;
  const items = mockDb.rental_items
    .filter((ri) => ri.rental_id === rental.rental_id)
    .map((ri) => {
      const product = mockDb.products.find((p) => p.product_id === ri.product_id);
      const jersey = mockDb.jersey_details.find((j) => j.product_id === ri.product_id);
      const ball = mockDb.ball_details.find((b) => b.product_id === ri.product_id);
      return {
        rental_item_id: ri.rental_item_id,
        rental_id: ri.rental_id,
        product_id: ri.product_id,
        quantity: ri.quantity,
        price_per_item: Number(ri.price_per_item),
        subtotal: Number(ri.subtotal),
        product_name: product ? product.product_name : 'Produk',
        product_type: product ? product.product_type : 'jersey',
        team_name: jersey ? jersey.team_name : null,
        size: jersey ? jersey.size : null,
        color: jersey ? jersey.color : null,
        ball_size: ball ? ball.ball_size : null,
        brand: ball ? ball.brand : null,
      };
    });

  return {
    rental_id: rental.rental_id,
    user_id: rental.user_id,
    customer_name: user ? user.full_name : 'Pelanggan',
    customer_phone: user ? user.phone_number : '-',
    customer_email: user ? user.email : '-',
    location_id: rental.location_id,
    location_name: location ? location.location_name : 'Toko Utama',
    location_address: location ? location.address : '',
    fulfillment_method: rental.fulfillment_method || 'pickup',
    delivery_address: rental.delivery_address || null,
    delivery_latitude:
      rental.delivery_latitude === undefined ? null : rental.delivery_latitude,
    delivery_longitude:
      rental.delivery_longitude === undefined ? null : rental.delivery_longitude,
    delivery_fee: Number(rental.delivery_fee || 0),
    rental_date: rental.rental_date,
    start_date: rental.start_date,
    due_date: rental.due_date,
    rental_status: rental.rental_status,
    total_amount: Number(rental.total_amount),
    payment: payment
      ? {
          payment_id: payment.payment_id,
          payment_date: payment.payment_date,
          amount: Number(payment.amount),
          payment_method: payment.payment_method,
          payment_status: payment.payment_status,
        }
      : null,
    return_record: returnRecord
      ? {
          return_id: returnRecord.return_id,
          return_date: returnRecord.return_date,
          condition_notes: returnRecord.condition_notes,
          late_fee: Number(returnRecord.late_fee),
          return_status: returnRecord.return_status,
        }
      : null,
    items,
  };
}

async function fetchMysqlRentals(whereClause, params) {
  const pool = getPool();
  const [rentalRows] = await pool.execute(
    `SELECT
      r.rental_id,
      r.user_id,
      u.full_name AS customer_name,
      u.phone_number AS customer_phone,
      u.email AS customer_email,
      r.location_id,
      loc.location_name,
      loc.address AS location_address,
      r.fulfillment_method,
      r.delivery_address,
      ST_Y(r.delivery_point) AS delivery_latitude,
      ST_X(r.delivery_point) AS delivery_longitude,
      r.delivery_fee,
      r.rental_date,
      DATE_FORMAT(r.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(r.due_date, '%Y-%m-%d') AS due_date,
      r.rental_status,
      r.total_amount,
      pay.payment_id,
      pay.payment_date,
      pay.amount AS payment_amount,
      pay.payment_method,
      pay.payment_status,
      ret.return_id,
      ret.return_date,
      ret.condition_notes,
      ret.late_fee,
      ret.return_status
    FROM rentals r
    JOIN users u ON u.user_id = r.user_id
    JOIN rental_locations loc ON loc.location_id = r.location_id
    LEFT JOIN payments pay ON pay.rental_id = r.rental_id
    LEFT JOIN returns ret ON ret.rental_id = r.rental_id
    ${whereClause}
    ORDER BY r.rental_date DESC, r.rental_id DESC`,
    params
  );

  if (rentalRows.length === 0) return [];

  const rentalIds = rentalRows.map((r) => r.rental_id);
  const placeholders = rentalIds.map(() => '?').join(', ');

  const [itemRows] = await pool.execute(
    `SELECT
      ri.rental_item_id,
      ri.rental_id,
      ri.product_id,
      ri.quantity,
      ri.price_per_item,
      ri.subtotal,
      p.product_name,
      p.product_type,
      jd.team_name,
      jd.size,
      jd.color,
      bd.ball_size,
      bd.brand
    FROM rental_items ri
    JOIN products p ON p.product_id = ri.product_id
    LEFT JOIN jersey_details jd ON jd.product_id = p.product_id
    LEFT JOIN ball_details bd ON bd.product_id = p.product_id
    WHERE ri.rental_id IN (${placeholders})
    ORDER BY ri.rental_item_id ASC`,
    rentalIds
  );

  const itemsByRental = new Map();
  for (const item of itemRows) {
    if (!itemsByRental.has(item.rental_id)) {
      itemsByRental.set(item.rental_id, []);
    }
    itemsByRental.get(item.rental_id).push({
      ...item,
      price_per_item: Number(item.price_per_item),
      subtotal: Number(item.subtotal),
    });
  }

  return rentalRows.map((r) => ({
    rental_id: r.rental_id,
    user_id: r.user_id,
    customer_name: r.customer_name,
    customer_phone: r.customer_phone,
    customer_email: r.customer_email,
    location_id: r.location_id,
    location_name: r.location_name,
    location_address: r.location_address,
    fulfillment_method: r.fulfillment_method || 'pickup',
    delivery_address: r.delivery_address || null,
    delivery_latitude:
      r.delivery_latitude === null ? null : Number(r.delivery_latitude),
    delivery_longitude:
      r.delivery_longitude === null ? null : Number(r.delivery_longitude),
    delivery_fee: Number(r.delivery_fee || 0),
    rental_date: r.rental_date,
    start_date: r.start_date,
    due_date: r.due_date,
    rental_status: r.rental_status,
    total_amount: Number(r.total_amount),
    payment: r.payment_id
      ? {
          payment_id: r.payment_id,
          payment_date: r.payment_date,
          amount: Number(r.payment_amount),
          payment_method: r.payment_method,
          payment_status: r.payment_status,
        }
      : null,
    return_record: r.return_id
      ? {
          return_id: r.return_id,
          return_date: r.return_date,
          condition_notes: r.condition_notes,
          late_fee: Number(r.late_fee),
          return_status: r.return_status,
        }
      : null,
    items: itemsByRental.get(r.rental_id) || [],
  }));
}

export async function createRental(req, res) {
  const userId = req.user.user_id;
  const {
    location_id,
    start_date,
    due_date,
    payment_method,
    fulfillment_method,
    delivery_address,
    delivery_latitude,
    delivery_longitude,
    items,
  } = req.body || {};

  if (!location_id || !start_date || !due_date || !payment_method || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      message: 'Outlet, tanggal sewa, metode pembayaran, dan minimal 1 produk wajib diisi.',
    });
  }
  if (
    items.some(
      (item) =>
        !item ||
        typeof item !== 'object' ||
        !Number.isInteger(Number(item.product_id)) ||
        Number(item.product_id) <= 0
    )
  ) {
    return res.status(400).json({ message: 'Daftar produk tidak valid.' });
  }
  const orderedItems = [...items].sort(
    (first, second) => Number(first.product_id) - Number(second.product_id)
  );

  const cleanFulfillmentMethod = String(fulfillment_method || 'pickup').trim();
  if (!['pickup', 'delivery'].includes(cleanFulfillmentMethod)) {
    return res.status(400).json({ message: 'Metode penerimaan pesanan tidak valid.' });
  }

  let cleanDeliveryAddress = null;
  let destination = null;
  if (cleanFulfillmentMethod === 'delivery') {
    const latitude = Number(delivery_latitude);
    const longitude = Number(delivery_longitude);
    if (
      typeof delivery_address !== 'string' ||
      delivery_address.trim().length < 5 ||
      delivery_address.trim().length > 500 ||
      delivery_latitude === null ||
      delivery_longitude === null ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        message: 'Alamat pengantaran dan pin lokasi yang valid wajib diisi untuk layanan antar.',
      });
    }
    cleanDeliveryAddress = delivery_address.trim();
    destination = { latitude, longitude };
  }

  if (!isValidRentalDateRange(start_date, due_date)) {
    return res.status(400).json({
      message: 'Tanggal selesai sewa harus sama dengan atau setelah tanggal mulai.',
    });
  }
  const days = calculateRentalDays(start_date, due_date);

  const cleanPaymentMethod = String(payment_method).trim();
  const allowedMethods = ['Tunai di Toko'];
  if (!allowedMethods.includes(cleanPaymentMethod)) {
    return res.status(400).json({ message: 'Pembayaran saat ini hanya tersedia secara tunai.' });
  }

  try {
    if (await useMockDatabase()) {
      const deliveryDetails =
        cleanFulfillmentMethod === 'delivery'
          ? getDeliveryDetails(mockDb.rental_locations, destination)
          : null;
      if (cleanFulfillmentMethod === 'delivery' && !deliveryDetails) {
        return res.status(400).json({ message: 'Outlet pengiriman belum tersedia.' });
      }

      const loc =
        deliveryDetails?.location ||
        mockDb.rental_locations.find((l) => l.location_id === Number(location_id));
      if (!loc) {
        return res.status(400).json({ message: 'Outlet tidak ditemukan.' });
      }

      const deliveryFee = deliveryDetails ? deliveryDetails.fee : 0;
      const validatedItems = [];
      const requestedQuantityByProduct = new Map();
      let totalAmount = deliveryFee;

      for (const reqItem of orderedItems) {
        const productId = Number(reqItem.product_id);
        const qty = Number(reqItem.quantity);
        if (!Number.isInteger(qty) || qty <= 0) {
          return res.status(400).json({ message: 'Jumlah sewa harus minimal 1 unit.' });
        }
        const product = mockDb.products.find(
          (p) => p.product_id === productId && p.status === 'active'
        );
        if (!product) {
          return res.status(404).json({ message: `Produk #${productId} tidak tersedia.` });
        }
        const detail =
          product.product_type === 'jersey'
            ? mockDb.jersey_details.find((j) => j.product_id === productId)
            : mockDb.ball_details.find((b) => b.product_id === productId);

        const requestedQuantity =
          (requestedQuantityByProduct.get(productId) || 0) + qty;
        const locationStock =
          product.product_type === 'jersey'
            ? mockDb.product_location_stock.find(
                (stock) =>
                  stock.product_id === productId &&
                  stock.location_id === loc.location_id
              )
            : null;
        const reservedQuantity = getReservedQuantityForPeriod(
          mockDb.rentals,
          mockDb.rental_items,
          productId,
          start_date,
          due_date,
          product.product_type === 'jersey' ? loc.location_id : undefined
        );
        const stockCapacity =
          product.product_type === 'jersey'
            ? locationStock?.stock_available
            : detail?.stock_available;
        const stockAvailable = stockCapacity !== undefined
          ? getAvailableQuantity(stockCapacity, reservedQuantity)
          : 0;
        if (!detail || stockAvailable < requestedQuantity) {
          return res.status(409).json({
            message: `Stok "${product.product_name}" untuk tanggal tersebut tidak mencukupi (tersedia ${stockAvailable}).`,
          });
        }
        requestedQuantityByProduct.set(productId, requestedQuantity);

        const pricePerItem = Number(product.rental_price);
        const subtotal = pricePerItem * qty * days;
        totalAmount += subtotal;
        validatedItems.push({ product, qty, pricePerItem, subtotal });
      }

      // Apply atomic state update in mockDb
      const rentalId = mockDb.counters.rental_id++;
      const now = nowSqlTimestamp();
      const newRental = {
        rental_id: rentalId,
        user_id: userId,
        location_id: loc.location_id,
        fulfillment_method: cleanFulfillmentMethod,
        delivery_address: cleanDeliveryAddress,
        delivery_latitude: destination?.latitude ?? null,
        delivery_longitude: destination?.longitude ?? null,
        delivery_fee: deliveryFee,
        rental_date: now,
        start_date,
        due_date,
        rental_status: 'pending',
        total_amount: totalAmount,
      };
      mockDb.rentals.push(newRental);

      for (const vi of validatedItems) {
        mockDb.rental_items.push({
          rental_item_id: mockDb.counters.rental_item_id++,
          rental_id: rentalId,
          product_id: vi.product.product_id,
          quantity: vi.qty,
          price_per_item: vi.pricePerItem,
          subtotal: vi.subtotal,
        });
      }

      mockDb.payments.push({
        payment_id: mockDb.counters.payment_id++,
        rental_id: rentalId,
        payment_date: now,
        amount: totalAmount,
        payment_method: cleanPaymentMethod,
        payment_status: 'pending',
      });

      return res.status(201).json({
        message: 'Pesanan penyewaan berhasil dibuat.',
        rental: formatMockRental(newRental),
      });
    }

    // Real MySQL Transaction
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let loc;
      let deliveryFee = 0;
      if (cleanFulfillmentMethod === 'delivery') {
        const [locationRows] = await conn.execute(
          `SELECT
            location_id,
            CASE
              WHEN ST_Y(location_point) BETWEEN -90 AND 90 THEN ST_Y(location_point)
              ELSE ST_X(location_point)
            END AS latitude,
            CASE
              WHEN ST_Y(location_point) BETWEEN -90 AND 90 THEN ST_X(location_point)
              ELSE ST_Y(location_point)
            END AS longitude
          FROM rental_locations
          WHERE is_active = TRUE`
        );
        const deliveryDetails = getDeliveryDetails(locationRows, destination);
        if (!deliveryDetails) {
          await conn.rollback();
          return res.status(400).json({ message: 'Outlet pengiriman belum tersedia.' });
        }
        loc = deliveryDetails.location;
        deliveryFee = deliveryDetails.fee;
      } else {
        const [locRows] = await conn.execute(
          'SELECT location_id FROM rental_locations WHERE location_id = ? AND is_active = TRUE',
          [Number(location_id)]
        );
        loc = locRows[0];
      }
      if (!loc) {
        await conn.rollback();
        return res.status(400).json({ message: 'Outlet tidak ditemukan.' });
      }

      const validatedItems = [];
      const requestedQuantityByProduct = new Map();
      let totalAmount = deliveryFee;

      for (const reqItem of orderedItems) {
        const productId = Number(reqItem.product_id);
        const qty = Number(reqItem.quantity);
        if (!Number.isInteger(qty) || qty <= 0) {
          await conn.rollback();
          return res.status(400).json({ message: 'Jumlah sewa harus minimal 1 unit.' });
        }

        const [prodRows] = await conn.execute(
          `SELECT product_id, product_name, product_type, rental_price, status
           FROM products WHERE product_id = ? AND status = 'active'`,
          [productId]
        );
        if (prodRows.length === 0) {
          await conn.rollback();
          return res.status(404).json({ message: `Produk #${productId} tidak tersedia.` });
        }

        const product = prodRows[0];
        const isJersey = product.product_type === 'jersey';
        const [detRows] = await conn.execute(
          isJersey
            ? `SELECT stock_available
               FROM product_location_stock
               WHERE product_id = ? AND location_id = ?
               FOR UPDATE`
            : `SELECT stock_available
               FROM ball_details
               WHERE product_id = ?
               FOR UPDATE`,
          isJersey ? [productId, Number(loc.location_id)] : [productId]
        );

        const [reservationRows] = await conn.execute(
          `SELECT ri.quantity
           FROM rental_items ri
           JOIN rentals r ON r.rental_id = ri.rental_id
           WHERE ri.product_id = ?
             AND r.rental_status IN ('pending', 'confirmed', 'rented')
             AND r.start_date <= ?
             AND r.due_date >= ?
             ${isJersey ? 'AND r.location_id = ?' : ''}
           FOR UPDATE`,
          isJersey
            ? [productId, due_date, start_date, Number(loc.location_id)]
            : [productId, due_date, start_date]
        );
        const reservedQuantity = reservationRows.reduce(
          (total, reservation) => total + Number(reservation.quantity),
          0
        );
        const requestedQuantity =
          (requestedQuantityByProduct.get(productId) || 0) + qty;
        const stockAvailable = detRows.length
          ? getAvailableQuantity(detRows[0].stock_available, reservedQuantity)
          : 0;
        if (detRows.length === 0 || stockAvailable < requestedQuantity) {
          await conn.rollback();
          return res.status(409).json({
            message: `Stok "${product.product_name}" untuk tanggal tersebut tidak mencukupi (tersedia ${stockAvailable}).`,
          });
        }
        requestedQuantityByProduct.set(productId, requestedQuantity);

        const pricePerItem = Number(product.rental_price);
        const subtotal = pricePerItem * qty * days;
        totalAmount += subtotal;
        validatedItems.push({ product, qty, pricePerItem, subtotal });
      }

      const deliveryPointSql =
        cleanFulfillmentMethod === 'delivery'
          ? 'ST_SRID(POINT(?, ?), 4326)'
          : 'NULL';
      const rentalParams = [
        userId,
        Number(loc.location_id),
        cleanFulfillmentMethod,
        cleanDeliveryAddress,
        start_date,
        due_date,
      ];
      if (destination) {
        rentalParams.push(destination.longitude, destination.latitude);
      }
      rentalParams.push(deliveryFee, totalAmount);

      const [rentalResult] = await conn.execute(
        `INSERT INTO rentals (
          user_id, location_id, fulfillment_method, delivery_address, start_date, due_date,
          delivery_point, delivery_fee, rental_status, total_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ${deliveryPointSql}, ?, 'pending', ?)`,
        rentalParams
      );
      const rentalId = rentalResult.insertId;

      for (const vi of validatedItems) {
        await conn.execute(
          `INSERT INTO rental_items (rental_id, product_id, quantity, price_per_item, subtotal)
           VALUES (?, ?, ?, ?, ?)`,
          [rentalId, vi.product.product_id, vi.qty, vi.pricePerItem, vi.subtotal]
        );
      }

      await conn.execute(
        `INSERT INTO payments (rental_id, amount, payment_method, payment_status)
         VALUES (?, ?, ?, 'pending')`,
        [rentalId, totalAmount, cleanPaymentMethod]
      );

      await conn.commit();

      const rentals = await fetchMysqlRentals('WHERE r.rental_id = ?', [rentalId]);
      return res.status(201).json({
        message: 'Pesanan penyewaan berhasil dibuat.',
        rental: rentals[0],
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('CreateRental error:', error);
    return res.status(500).json({ message: 'Gagal memproses pesanan penyewaan.' });
  }
}

export async function getUserRentals(req, res) {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ message: 'ID pengguna tidak valid.' });
  }

  if (req.user.user_id !== targetUserId && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Anda tidak memiliki izin melihat riwayat pengguna ini.' });
  }

  try {
    if (await useMockDatabase()) {
      const rentals = mockDb.rentals
        .filter((r) => r.user_id === targetUserId)
        .sort((a, b) => b.rental_id - a.rental_id)
        .map(formatMockRental);
      return res.json({ rentals });
    }

    const rentals = await fetchMysqlRentals('WHERE r.user_id = ?', [targetUserId]);
    return res.json({ rentals });
  } catch (error) {
    console.error('GetUserRentals error:', error);
    return res.status(500).json({ message: 'Gagal memuat riwayat penyewaan.' });
  }
}

export async function payRental(req, res) {
  const rentalId = Number(req.params.rentalId);
  if (!Number.isInteger(rentalId) || rentalId <= 0) {
    return res.status(400).json({ message: 'ID penyewaan tidak valid.' });
  }

  try {
    if (await useMockDatabase()) {
      const rental = mockDb.rentals.find((r) => r.rental_id === rentalId);
      if (!rental) {
        return res.status(404).json({ message: 'Data penyewaan tidak ditemukan.' });
      }
      if (rental.user_id !== req.user.user_id && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Akses ditolak.' });
      }
      if (rental.rental_status === 'cancelled') {
        return res.status(400).json({ message: 'Pesanan yang dibatalkan tidak dapat dibayar.' });
      }
      const payment = mockDb.payments.find((p) => p.rental_id === rentalId);
      if (!payment) {
        return res.status(404).json({ message: 'Data pembayaran tidak ditemukan.' });
      }
      payment.payment_status = 'paid';
      payment.payment_date = nowSqlTimestamp();

      return res.json({
        message: 'Pembayaran berhasil dikonfirmasi.',
        rental: formatMockRental(rental),
      });
    }

    const pool = getPool();
    const [rentalRows] = await pool.execute('SELECT * FROM rentals WHERE rental_id = ?', [
      rentalId,
    ]);
    if (rentalRows.length === 0) {
      return res.status(404).json({ message: 'Data penyewaan tidak ditemukan.' });
    }
    const rental = rentalRows[0];
    if (rental.user_id !== req.user.user_id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }
    if (rental.rental_status === 'cancelled') {
      return res.status(400).json({ message: 'Pesanan yang dibatalkan tidak dapat dibayar.' });
    }

    await pool.execute(
      `UPDATE payments SET payment_status = 'paid', payment_date = NOW() WHERE rental_id = ?`,
      [rentalId]
    );

    const rentals = await fetchMysqlRentals('WHERE r.rental_id = ?', [rentalId]);
    return res.json({
      message: 'Pembayaran berhasil dikonfirmasi.',
      rental: rentals[0],
    });
  } catch (error) {
    console.error('PayRental error:', error);
    return res.status(500).json({ message: 'Gagal memproses konfirmasi pembayaran.' });
  }
}

export async function cancelRental(req, res) {
  const rentalId = Number(req.params.rentalId);
  if (!Number.isInteger(rentalId) || rentalId <= 0) {
    return res.status(400).json({ message: 'ID penyewaan tidak valid.' });
  }

  try {
    if (await useMockDatabase()) {
      const rental = mockDb.rentals.find((r) => r.rental_id === rentalId);
      if (!rental) {
        return res.status(404).json({ message: 'Data penyewaan tidak ditemukan.' });
      }
      if (rental.user_id !== req.user.user_id && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Akses ditolak.' });
      }
      if (rental.rental_status !== 'pending') {
        return res.status(400).json({
          message: 'Hanya pesanan berstatus pending yang dapat dibatalkan.',
        });
      }

      rental.rental_status = 'cancelled';
      const payment = mockDb.payments.find((p) => p.rental_id === rentalId);
      if (payment && payment.payment_status === 'pending') {
        payment.payment_status = 'failed';
      }

      return res.json({
        message: 'Pesanan dibatalkan; ketersediaan untuk tanggal tersebut telah diperbarui.',
        rental: formatMockRental(rental),
      });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [rentalRows] = await conn.execute(
        'SELECT * FROM rentals WHERE rental_id = ? FOR UPDATE',
        [rentalId]
      );
      if (rentalRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Data penyewaan tidak ditemukan.' });
      }
      const rental = rentalRows[0];
      if (rental.user_id !== req.user.user_id && req.user.role !== 'admin') {
        await conn.rollback();
        return res.status(403).json({ message: 'Akses ditolak.' });
      }
      if (rental.rental_status !== 'pending') {
        await conn.rollback();
        return res.status(400).json({
          message: 'Hanya pesanan berstatus pending yang dapat dibatalkan.',
        });
      }

      await conn.execute(`UPDATE rentals SET rental_status = 'cancelled' WHERE rental_id = ?`, [
        rentalId,
      ]);
      await conn.execute(
        `UPDATE payments SET payment_status = 'failed' WHERE rental_id = ? AND payment_status = 'pending'`,
        [rentalId]
      );

      await conn.commit();
      const rentals = await fetchMysqlRentals('WHERE r.rental_id = ?', [rentalId]);
      return res.json({
        message: 'Pesanan dibatalkan; ketersediaan untuk tanggal tersebut telah diperbarui.',
        rental: rentals[0],
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('CancelRental error:', error);
    return res.status(500).json({ message: 'Gagal membatalkan penyewaan.' });
  }
}

export async function getAllAdminRentals(_req, res) {
  try {
    if (await useMockDatabase()) {
      const rentals = [...mockDb.rentals]
        .sort((a, b) => b.rental_id - a.rental_id)
        .map(formatMockRental);
      return res.json({ rentals });
    }

    const rentals = await fetchMysqlRentals('', []);
    return res.json({ rentals });
  } catch (error) {
    console.error('GetAllAdminRentals error:', error);
    return res.status(500).json({ message: 'Gagal memuat seluruh data penyewaan.' });
  }
}

export async function updateAdminRentalStatus(req, res) {
  const rentalId = Number(req.params.rentalId);
  const { rental_status, payment_status } = req.body || {};

  const allowedRentalStatuses = ['pending', 'confirmed', 'rented', 'completed', 'cancelled'];
  const allowedPaymentStatuses = ['pending', 'paid', 'failed'];

  if (rental_status && !allowedRentalStatuses.includes(rental_status)) {
    return res.status(400).json({ message: 'Status penyewaan tidak valid.' });
  }
  if (payment_status && !allowedPaymentStatuses.includes(payment_status)) {
    return res.status(400).json({ message: 'Status pembayaran tidak valid.' });
  }

  try {
    if (await useMockDatabase()) {
      const rental = mockDb.rentals.find((r) => r.rental_id === rentalId);
      if (!rental) {
        return res.status(404).json({ message: 'Penyewaan tidak ditemukan.' });
      }
      if (rental_status) {
        rental.rental_status = rental_status;
      }

      if (payment_status) {
        const payment = mockDb.payments.find((p) => p.rental_id === rentalId);
        if (payment) {
          payment.payment_status = payment_status;
          if (payment_status === 'paid') {
            payment.payment_date = nowSqlTimestamp();
          }
        }
      }

      return res.json({
        message: 'Status pesanan berhasil diperbarui.',
        rental: formatMockRental(rental),
      });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.execute('SELECT * FROM rentals WHERE rental_id = ? FOR UPDATE', [
        rentalId,
      ]);
      if (rows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Penyewaan tidak ditemukan.' });
      }
      if (rental_status) {
        await conn.execute('UPDATE rentals SET rental_status = ? WHERE rental_id = ?', [
          rental_status,
          rentalId,
        ]);
      }

      if (payment_status) {
        await conn.execute(
          `UPDATE payments
           SET payment_status = ?, payment_date = CASE WHEN ? = 'paid' THEN NOW() ELSE payment_date END
           WHERE rental_id = ?`,
          [payment_status, payment_status, rentalId]
        );
      }

      await conn.commit();
      const rentals = await fetchMysqlRentals('WHERE r.rental_id = ?', [rentalId]);
      return res.json({
        message: 'Status pesanan berhasil diperbarui.',
        rental: rentals[0],
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('UpdateAdminRentalStatus error:', error);
    return res.status(500).json({ message: 'Gagal memperbarui status pesanan.' });
  }
}

export async function processAdminReturn(req, res) {
  const { rental_id, condition_notes, late_fee = 0, return_status = 'good' } = req.body || {};
  const rentalId = Number(rental_id);
  const feeNum = Number(late_fee);

  if (!Number.isInteger(rentalId) || rentalId <= 0) {
    return res.status(400).json({ message: 'ID penyewaan tidak valid.' });
  }
  if (!['good', 'damaged', 'lost'].includes(return_status)) {
    return res.status(400).json({ message: 'Status kondisi pengembalian tidak valid.' });
  }
  if (!Number.isFinite(feeNum) || feeNum < 0) {
    return res.status(400).json({ message: 'Biaya keterlambatan tidak boleh negatif.' });
  }

  try {
    if (await useMockDatabase()) {
      const rental = mockDb.rentals.find((r) => r.rental_id === rentalId);
      if (!rental) {
        return res.status(404).json({ message: 'Penyewaan tidak ditemukan.' });
      }
      if (rental.rental_status === 'cancelled') {
        return res.status(400).json({ message: 'Pesanan yang dibatalkan tidak dapat diproses kembali.' });
      }
      if (mockDb.returns.some((ret) => ret.rental_id === rentalId)) {
        return res.status(409).json({ message: 'Pengembalian untuk pesanan ini sudah diproses.' });
      }

      mockDb.returns.push({
        return_id: mockDb.counters.return_id++,
        rental_id: rentalId,
        return_date: nowSqlTimestamp(),
        condition_notes: String(condition_notes || '').trim() || 'Perlengkapan diperiksa petugas.',
        late_fee: feeNum,
        return_status,
      });

      rental.rental_status = 'completed';

      return res.status(201).json({
        message: 'Pengembalian perlengkapan berhasil dicatat; ketersediaan kalender diperbarui.',
        rental: formatMockRental(rental),
      });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [rentalRows] = await conn.execute(
        'SELECT * FROM rentals WHERE rental_id = ? FOR UPDATE',
        [rentalId]
      );
      if (rentalRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Penyewaan tidak ditemukan.' });
      }
      const rental = rentalRows[0];
      if (rental.rental_status === 'cancelled') {
        await conn.rollback();
        return res.status(400).json({ message: 'Pesanan yang dibatalkan tidak dapat diproses kembali.' });
      }

      const [existingRet] = await conn.execute(
        'SELECT return_id FROM returns WHERE rental_id = ?',
        [rentalId]
      );
      if (existingRet.length > 0) {
        await conn.rollback();
        return res.status(409).json({ message: 'Pengembalian untuk pesanan ini sudah diproses.' });
      }

      await conn.execute(
        `INSERT INTO returns (rental_id, condition_notes, late_fee, return_status)
         VALUES (?, ?, ?, ?)`,
        [
          rentalId,
          String(condition_notes || '').trim() || 'Perlengkapan diperiksa petugas.',
          feeNum,
          return_status,
        ]
      );

      await conn.execute(`UPDATE rentals SET rental_status = 'completed' WHERE rental_id = ?`, [
        rentalId,
      ]);

      await conn.commit();
      const rentals = await fetchMysqlRentals('WHERE r.rental_id = ?', [rentalId]);
      return res.status(201).json({
        message: 'Pengembalian perlengkapan berhasil dicatat; ketersediaan kalender diperbarui.',
        rental: rentals[0],
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('ProcessAdminReturn error:', error);
    return res.status(500).json({ message: 'Gagal mencatat pengembalian perlengkapan.' });
  }
}
