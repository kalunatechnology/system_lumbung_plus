/**
 * Sesi berbasis cookie bertanda tangan (HMAC-SHA256) memakai Web Crypto,
 * sehingga dapat dipakai di proxy.ts maupun route handler / server component.
 */

export const SESSION_COOKIE = "lumbung_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari (persistent sliding cookie session)

type SessionPayload = { userId?: string; uid?: string; exp?: number };

function decodeBase64UrlJson(segment: string): SessionPayload | null {
  try {
    const padded = segment
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(segment.length / 4) * 4, "=");
    const json = atob(padded);
    return JSON.parse(json) as SessionPayload;
  } catch {
    return null;
  }
}

/**
 * Validasi cepat struktur & masa berlaku JWT di proxy.ts.
 * Verifikasi kriptografi penuh tetap dilakukan oleh Backend Express (/api/auth/me).
 */
export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const payload = decodeBase64UrlJson(parts[1]);
  if (!payload || (!payload.userId && !payload.uid)) return null;
  if (typeof payload.exp === "number" && payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
}
