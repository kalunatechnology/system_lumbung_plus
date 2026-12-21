import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";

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
  const token = init?.token !== undefined ? init.token : await getAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(`${BACKEND_API_URL}${path}`, {
      ...init,
      cache: "no-store",
      signal: init?.signal ?? AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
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
