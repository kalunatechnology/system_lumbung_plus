const crypto = require('crypto');
const { AppError } = require('./errors');

// In-memory anti-replay cache untuk jti DPoP proof (TTL 3 menit)
const JTI_TTL_MS = 3 * 60 * 1000;
const IAT_SKEW_SEC = 120;
const usedJtiCache = new Map();

function pruneJtiCache(nowMs) {
  if (usedJtiCache.size < 500) return;
  for (const [jti, expiresAt] of usedJtiCache.entries()) {
    if (expiresAt <= nowMs) usedJtiCache.delete(jti);
  }
}

function base64UrlToBuffer(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

function decodeJwtPart(segment) {
  try {
    return JSON.parse(base64UrlToBuffer(segment).toString('utf8'));
  } catch {
    throw new AppError('Format DPoP proof JWT tidak valid', 401);
  }
}

function sha256Base64Url(input) {
  return crypto.createHash('sha256').update(input, 'utf8').digest('base64url');
}

/**
 * RFC 7638 JWK Thumbprint untuk EC P-256 (urutan kunci leksikografis: crv, kty, x, y).
 */
function computeJwkThumbprint(jwk) {
  if (!jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) {
    throw new AppError('Header JWK pada DPoP proof wajib menggunakan EC P-256', 401);
  }
  if (jwk.d) {
    throw new AppError('DPoP proof tidak boleh menyertakan private key (d)', 401);
  }
  const canonical = JSON.stringify({
    crv: jwk.crv,
    kty: jwk.kty,
    x: jwk.x,
    y: jwk.y,
  });
  return sha256Base64Url(canonical);
}

function normalizePathname(rawUrl) {
  try {
    const u = new URL(rawUrl, 'http://localhost');
    const p = u.pathname.replace(/\/+$/, '');
    return p || '/';
  } catch {
    const withoutQuery = String(rawUrl || '').split('?')[0].replace(/\/+$/, '');
    return withoutQuery || '/';
  }
}

/**
 * Verifikasi DPoP Proof JWT (RFC 9449) menggunakan ES256.
 */
function verifyDpopProof(
  dpopHeader,
  { method, urlPath, accessToken = null, expectedJkt = null } = {}
) {
  if (!dpopHeader || typeof dpopHeader !== 'string') {
    throw new AppError('Header DPoP proof wajib disertakan', 401);
  }

  const parts = dpopHeader.trim().split('.');
  if (parts.length !== 3) {
    throw new AppError('Format DPoP proof harus berupa JWT 3 segmen', 401);
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeJwtPart(headerB64);
  const payload = decodeJwtPart(payloadB64);

  if (header.typ !== 'dpop+jwt') {
    throw new AppError('Header typ DPoP proof harus "dpop+jwt"', 401);
  }
  if (header.alg !== 'ES256') {
    throw new AppError('Algoritma DPoP proof harus ES256', 401);
  }

  const jkt = computeJwkThumbprint(header.jwk);

  // Verifikasi tanda tangan ECDSA P-256 (IEEE P1363 format sesuai JWS RFC 7515)
  let publicKey;
  try {
    publicKey = crypto.createPublicKey({
      key: {
        kty: header.jwk.kty,
        crv: header.jwk.crv,
        x: header.jwk.x,
        y: header.jwk.y,
      },
      format: 'jwk',
    });
  } catch {
    throw new AppError('Kunci publik JWK pada DPoP proof tidak valid', 401);
  }

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = base64UrlToBuffer(sigB64);
  const validSig = crypto.verify(
    'sha256',
    signingInput,
    { key: publicKey, dsaEncoding: 'ieee-p1363' },
    signature
  );
  if (!validSig) {
    throw new AppError('Tanda tangan kriptografi DPoP proof tidak valid', 401);
  }

  // Validasi klaim wajib RFC 9449: jti, htm, htu, iat
  if (!payload.jti || typeof payload.jti !== 'string' || payload.jti.length < 8) {
    throw new AppError('Klaim jti pada DPoP proof wajib diisi', 401);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.iat !== 'number' || Math.abs(nowSec - payload.iat) > IAT_SKEW_SEC) {
    throw new AppError('DPoP proof kedaluwarsa atau selisih waktu terlalu besar (iat)', 401);
  }

  if (method && String(payload.htm || '').toUpperCase() !== method.toUpperCase()) {
    throw new AppError('Method HTTP (htm) pada DPoP proof tidak cocok', 401);
  }

  if (urlPath) {
    const proofPath = normalizePathname(payload.htu);
    const reqPath = normalizePathname(urlPath);
    if (proofPath !== reqPath) {
      throw new AppError('Target URL (htu) pada DPoP proof tidak cocok', 401);
    }
  }

  // Verifikasi ikatan ke kunci perangkat (cnf.jkt)
  if (expectedJkt) {
    const a = Buffer.from(jkt, 'utf8');
    const b = Buffer.from(expectedJkt, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError(
        'Token terikat ke perangkat/kunci kriptografi lain (DPoP key mismatch)',
        401
      );
    }
  }

  // Verifikasi Access Token Hash (ath) pada request terautentikasi
  if (accessToken) {
    const expectedAth = sha256Base64Url(accessToken);
    const providedAth = String(payload.ath || '');
    const a = Buffer.from(expectedAth, 'utf8');
    const b = Buffer.from(providedAth, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError('Access Token Hash (ath) pada DPoP proof tidak cocok', 401);
    }
  }

  // Anti-replay jti check (1 proof hanya boleh dipakai 1 kali)
  const nowMs = Date.now();
  pruneJtiCache(nowMs);
  const existingExp = usedJtiCache.get(payload.jti);
  if (existingExp && existingExp > nowMs) {
    throw new AppError('DPoP proof replay terdeteksi (jti sudah pernah digunakan)', 401);
  }
  usedJtiCache.set(payload.jti, nowMs + JTI_TTL_MS);

  return { jkt, jti: payload.jti };
}

module.exports = {
  computeJwkThumbprint,
  sha256Base64Url,
  verifyDpopProof,
};
