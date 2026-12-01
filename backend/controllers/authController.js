import { getPool, useMockDatabase } from '../config/db.js';
import { mockDb, nowSqlTimestamp } from '../data/mockStore.js';
import { hashPassword, signToken, verifyPassword } from '../utils/cryptoAuth.js';

function sanitizeUser(user) {
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    phone_number: user.phone_number,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
  };
}

export async function register(req, res) {
  try {
    const { full_name, phone_number, email, password } = req.body || {};

    if (!full_name || !phone_number || !email || !password) {
      return res.status(400).json({
        message: 'Nama lengkap, nomor HP, email, dan kata sandi wajib diisi.',
      });
    }

    const cleanName = String(full_name).trim();
    const cleanPhone = String(phone_number).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (cleanName.length < 2 || !cleanEmail.includes('@') || rawPassword.length < 6) {
      return res.status(400).json({
        message: 'Pastikan format email benar dan kata sandi minimal 6 karakter.',
      });
    }

    const passwordHash = hashPassword(rawPassword);

    if (await useMockDatabase()) {
      const existing = mockDb.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        return res.status(409).json({ message: 'Email sudah terdaftar. Silakan masuk.' });
      }
      const newUser = {
        user_id: mockDb.counters.user_id++,
        full_name: cleanName,
        phone_number: cleanPhone,
        email: cleanEmail,
        password: passwordHash,
        role: 'customer',
        created_at: nowSqlTimestamp(),
      };
      mockDb.users.push(newUser);
      const safeUser = sanitizeUser(newUser);
      const token = signToken(safeUser);
      return res.status(201).json({
        message: 'Pendaftaran akun berhasil.',
        user: safeUser,
        token,
      });
    }

    const pool = getPool();
    const [existingRows] = await pool.execute('SELECT user_id FROM users WHERE email = ?', [
      cleanEmail,
    ]);
    if (existingRows.length > 0) {
      return res.status(409).json({ message: 'Email sudah terdaftar. Silakan masuk.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO users (full_name, phone_number, email, password, role)
       VALUES (?, ?, ?, ?, 'customer')`,
      [cleanName, cleanPhone, cleanEmail, passwordHash]
    );

    const [createdRows] = await pool.execute(
      'SELECT user_id, full_name, phone_number, email, role, created_at FROM users WHERE user_id = ?',
      [result.insertId]
    );

    const safeUser = sanitizeUser(createdRows[0]);
    const token = signToken(safeUser);
    return res.status(201).json({
      message: 'Pendaftaran akun berhasil.',
      user: safeUser,
      token,
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan saat mendaftarkan akun.' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: 'Email dan kata sandi wajib diisi.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    let userRecord = null;

    if (await useMockDatabase()) {
      userRecord = mockDb.users.find((u) => u.email.toLowerCase() === cleanEmail) || null;
    } else {
      const pool = getPool();
      const [rows] = await pool.execute(
        'SELECT user_id, full_name, phone_number, email, password, role, created_at FROM users WHERE email = ?',
        [cleanEmail]
      );
      userRecord = rows[0] || null;
    }

    if (!userRecord || !verifyPassword(rawPassword, userRecord.password)) {
      return res.status(401).json({ message: 'Email atau kata sandi tidak sesuai.' });
    }

    const safeUser = sanitizeUser(userRecord);
    const token = signToken(safeUser);
    return res.json({
      message: 'Berhasil masuk.',
      user: safeUser,
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan saat proses masuk.' });
  }
}

export async function getMe(req, res) {
  try {
    const userId = req.user.user_id;
    let userRecord = null;

    if (await useMockDatabase()) {
      userRecord = mockDb.users.find((u) => u.user_id === userId) || null;
    } else {
      const pool = getPool();
      const [rows] = await pool.execute(
        'SELECT user_id, full_name, phone_number, email, role, created_at FROM users WHERE user_id = ?',
        [userId]
      );
      userRecord = rows[0] || null;
    }

    if (!userRecord) {
      return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
    }

    return res.json({ user: sanitizeUser(userRecord) });
  } catch (error) {
    console.error('GetMe error:', error);
    return res.status(500).json({ message: 'Gagal memuat profil pengguna.' });
  }
}
