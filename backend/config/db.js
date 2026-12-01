import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

let pool = null;
let dbMode = process.env.USE_MOCK_DB === 'true' ? 'mock' : 'untested';

function createPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'db_sewa_jersey_futsal',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 1500,
    });
  }
  return pool;
}

/**
 * Checks if MySQL is configured and reachable.
 * Automatically falls back to the in-memory mock adapter if USE_MOCK_DB=true
 * or if MySQL cannot be reached (e.g., cloud preview environments).
 */
export async function useMockDatabase() {
  if (process.env.USE_MOCK_DB === 'true') {
    dbMode = 'mock';
    return true;
  }
  if (dbMode === 'mysql') return false;
  if (dbMode === 'mock') return true;

  try {
    const mysqlPool = createPool();
    const conn = await mysqlPool.getConnection();
    await conn.ping();
    conn.release();
    dbMode = 'mysql';
    return false;
  } catch (err) {
    console.warn(
      `[DB] MySQL (${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'db_sewa_jersey_futsal'}) tidak terjangkau (${err.code || err.message}). Mengaktifkan mode fallback in-memory.`
    );
    dbMode = 'mock';
    return true;
  }
}

export function getPool() {
  return createPool();
}

export function getDbMode() {
  return dbMode;
}
