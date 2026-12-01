import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import rentalRoutes from './routes/rentalRoutes.js';
import { getDbMode, useMockDatabase } from './config/db.js';

export function createApiRouter() {
  const api = express.Router();

  const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:5173',
    process.env.APP_URL,
  ].filter(Boolean);

  api.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const sameOriginHttp = host ? `http://${host}` : null;
      const sameOriginHttps = host ? `https://${host}` : null;

      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin === sameOriginHttp ||
        origin === sameOriginHttps
      ) {
        return callback(null, { origin: true, credentials: false });
      }
      return callback(new Error('Origin not allowed by CORS'));
    })
  );

  api.use(express.json({ limit: '1mb' }));

  api.get('/health', async (_req, res) => {
    await useMockDatabase();
    res.json({ ok: true, db_mode: getDbMode() });
  });

  api.use('/auth', authRoutes);
  api.use('/products', productRoutes);
  api.use('/locations', locationRoutes);
  api.use('/', rentalRoutes);

  return api;
}
