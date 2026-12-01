import crypto from 'node:crypto';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret() {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_SECRET;
}

/**
 * Hash password in `salt:scryptHash` format using Node's built-in crypto.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

/**
 * Verify a candidate password against a stored `salt:scryptHash` string.
 * Also gracefully handles seeded customer test rows if an imported MySQL dump
 * contains plain or SHA-256 test strings.
 */
export function verifyPassword(password, storedPassword) {
  if (!password || !storedPassword) return false;
  const candidate = String(password);
  const stored = String(storedPassword);

  if (stored.includes(':')) {
    const [salt, keyHex] = stored.split(':');
    if (!salt || !keyHex) return false;
    try {
      const keyBuffer = Buffer.from(keyHex, 'hex');
      const derivedBuffer = crypto.scryptSync(candidate, salt, keyBuffer.length);
      if (keyBuffer.length !== derivedBuffer.length) return false;
      return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
    } catch {
      return false;
    }
  }

  // Fallback for seeded test accounts if imported without salt:scryptHash
  const candidateBuf = Buffer.from(candidate, 'utf8');
  const storedBuf = Buffer.from(stored, 'utf8');
  if (candidateBuf.length === storedBuf.length && crypto.timingSafeEqual(candidateBuf, storedBuf)) {
    return true;
  }

  const sha256Hex = crypto.createHash('sha256').update(candidate).digest('hex');
  const shaBuf = Buffer.from(sha256Hex, 'utf8');
  return shaBuf.length === storedBuf.length && crypto.timingSafeEqual(shaBuf, storedBuf);
}

/**
 * Sign a stateless HMAC-SHA256 Bearer session token.
 */
export function signToken(user) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      user_id: user.user_id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

/**
 * Verify and decode an HMAC-SHA256 Bearer session token.
 */
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
