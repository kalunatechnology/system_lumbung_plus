import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { DPOP_KEY_COOKIE, buildDpopAuthHeaders } from "@/lib/auth/dpop";

export const BACKEND_API_URL =
  process.env.BACKEND_API_URL || "http://127.0.0.1:4000";

export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export async function getAuthToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value || null;
}

export async function backendFetch<T>(
  path: string,
  init?: RequestInit & { token?: string | null }
): Promise<T | null> {
  const cookieStore = await cookies();
  const token =
    init?.token !== undefined ? init.token : cookieStore.get(SESSION_COOKIE)?.value || null;
  if (!token) return null;

  const serializedKey = cookieStore.get(DPOP_KEY_COOKIE)?.value || null;
  const targetUrl = `${BACKEND_API_URL}${path}`;
  const method = (init?.method || "GET").toUpperCase();
  const authHeaders = buildDpopAuthHeaders({
    token,
    serializedKey,
    method,
    url: targetUrl,
  });

  try {
    const res = await fetch(targetUrl, {
      ...init,
      cache: "no-store",
      signal: init?.signal ?? AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
        ...(init?.headers || {}),
      },
    });

    if (!res.ok) return null;
    const json = (await res.json()) as ApiResponse<T>;
    return json.success ? json.data : null;
  } catch {
    return null;
  }
}
