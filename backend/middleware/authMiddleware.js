import { verifyToken } from '../utils/cryptoAuth.js';

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Silakan masuk terlebih dahulu untuk melanjutkan.' });
  }
  const token = authHeader.slice(7).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ message: 'Sesi Anda telah berakhir. Silakan masuk kembali.' });
  }
  req.user = decoded;
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Akses ditolak. Khusus administrator toko.' });
  }
  return next();
}
