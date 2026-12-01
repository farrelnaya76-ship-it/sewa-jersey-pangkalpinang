import express from 'express';
import dotenv from 'dotenv';
import { createApiRouter } from './app.js';
import { getDbMode, useMockDatabase } from './config/db.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use('/api', createApiRouter());

app.listen(PORT, async () => {
  await useMockDatabase();
  console.log(`Sewa Jersey Pangkalpinang API running on http://localhost:${PORT} (${getDbMode()})`);
});
