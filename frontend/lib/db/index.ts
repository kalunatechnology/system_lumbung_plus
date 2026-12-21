import {
  USERS,
  type DbUser,
} from "@/lib/db/seed";

export * from "@/lib/db/seed";

export type PublicUser = Omit<DbUser, "passwordHash">;

function toPublic(user: DbUser): PublicUser {
  const { passwordHash, ...rest } = user;
  void passwordHash;
  return rest;
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const usersRepo = {
  findById(id: string): PublicUser | null {
    const user = USERS.find((u) => u.id === id);
    return user ? toPublic(user) : null;
  },

  /** Verifikasi kredensial terhadap user hardcode. Mengembalikan user publik atau null. */
  async verifyCredentials(
    email: string,
    password: string
  ): Promise<PublicUser | null> {
    const normalized = email.trim().toLowerCase();
    const user = USERS.find((u) => u.email.toLowerCase() === normalized);
    const hash = await sha256Hex(password);
    // Selalu bandingkan hash agar waktu respons konsisten.
    const expected = user?.passwordHash ?? "0".repeat(64);
    const ok = safeEqual(hash, expected);
    return user && ok ? toPublic(user) : null;
  },
};
