import { getPool, useMockDatabase } from '../config/db.js';
import { mockDb } from '../data/mockStore.js';

export async function getLocations(_req, res) {
  try {
    if (await useMockDatabase()) {
      return res.json({
        locations: mockDb.rental_locations.filter((location) => location.is_active !== false),
      });
    }

    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT
        location_id,
        location_name,
        address,
        CASE
          WHEN ST_Y(location_point) BETWEEN -90 AND 90 THEN ST_Y(location_point)
          ELSE ST_X(location_point)
        END AS latitude,
        CASE
          WHEN ST_Y(location_point) BETWEEN -90 AND 90 THEN ST_X(location_point)
          ELSE ST_Y(location_point)
        END AS longitude,
        phone_number,
        created_at
      FROM rental_locations
      WHERE is_active = TRUE
      ORDER BY location_id ASC`
    );

    return res.json({ locations: rows });
  } catch (error) {
    console.error('GetLocations error:', error);
    return res.status(500).json({ message: 'Gagal memuat daftar lokasi toko.' });
  }
}
