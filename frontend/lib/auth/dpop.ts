import crypto from "crypto";

export const DPOP_KEY_COOKIE = "lumbung_dpop_key";

type StoredDpopKey = {
  priv: crypto.JsonWebKey;
  pub: crypto.JsonWebKey;
};

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function sha256Base64Url(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("base64url");
}

function stripQueryAndFragment(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return `${u.origin}${u.pathname}`;
  } catch {
    return rawUrl.split("?")[0].split("#")[0];
  }
}

/**
 * Buat pasangan kunci EC P-256 (ES256) baru untuk mengikat sesi login ke perangkat/sesi browser.
 */
export function generateSerializedDpopKeyPair(): string {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const priv = privateKey.export({ format: "jwk" }) as crypto.JsonWebKey;
  const pub = publicKey.export({ format: "jwk" }) as crypto.JsonWebKey;
  const payload: StoredDpopKey = {
    priv,
    pub: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y },
  };
  return toBase64Url(JSON.stringify(payload));
}

function parseSerializedKey(serializedKey: string): StoredDpopKey | null {
  try {
    const raw = Buffer.from(serializedKey, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as StoredDpopKey;
    if (!parsed?.priv || !parsed?.pub?.x || !parsed?.pub?.y) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Buat DPoP Proof JWT (RFC 9449) unik per request (jti baru, iat terbaru, ath hash token).
 */
export function createDpopProof(params: {
  serializedKey: string;
  method: string;
  url: string;
  accessToken?: string | null;
}): string | null {
  const keyData = parseSerializedKey(params.serializedKey);
  if (!keyData) return null;

  const header = {
    typ: "dpop+jwt",
    alg: "ES256",
    jwk: {
      kty: keyData.pub.kty,
      crv: keyData.pub.crv,
      x: keyData.pub.x,
      y: keyData.pub.y,
    },
  };

  const payload: Record<string, unknown> = {
    jti: crypto.randomUUID(),
    htm: params.method.toUpperCase(),
    htu: stripQueryAndFragment(params.url),
    iat: Math.floor(Date.now() / 1000),
  };

  if (params.accessToken) {
    payload.ath = sha256Base64Url(params.accessToken);
  }

  const headerB64 = toBase64Url(JSON.stringify(header));
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;

  const privateKey = crypto.createPrivateKey({
    key: keyData.priv,
    format: "jwk",
  });

  const signature = crypto.sign("sha256", Buffer.from(signingInput, "utf8"), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });

  return `${signingInput}.${signature.toString("base64url")}`;
}

/**
 * Susun header Authorization + DPoP otomatis. Jika sesi lama belum punya kunci DPoP, fallback ke Bearer.
 */
export function buildDpopAuthHeaders(params: {
  token: string;
  serializedKey?: string | null;
  method: string;
  url: string;
}): Record<string, string> {
  if (params.serializedKey) {
    const proof = createDpopProof({
      serializedKey: params.serializedKey,
      method: params.method,
      url: params.url,
      accessToken: params.token,
    });
    if (proof) {
      return {
        Authorization: `DPoP ${params.token}`,
        DPoP: proof,
      };
    }
  }
  return {
    Authorization: `Bearer ${params.token}`,
  };
}
