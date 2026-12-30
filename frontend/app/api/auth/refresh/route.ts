import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth/session";
import { DPOP_KEY_COOKIE, buildDpopAuthHeaders } from "@/lib/auth/dpop";
import { BACKEND_API_URL } from "@/lib/api/backend";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const serializedKey = cookieStore.get(DPOP_KEY_COOKIE)?.value || null;
  if (!token) {
    return NextResponse.json({ success: false, message: "Tidak ada sesi" }, { status: 401 });
  }

  try {
    const refreshUrl = `${BACKEND_API_URL}/api/auth/refresh`;
    const authHeaders = buildDpopAuthHeaders({
      token,
      serializedKey,
      method: "POST",
      url: refreshUrl,
    });

    const upstream = await fetch(refreshUrl, {
      method: "POST",
      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });

    const json = (await upstream.json()) as {
      success?: boolean;
      data?: { token?: string };
    };

    if (!upstream.ok || !json.success || !json.data?.token) {
      return NextResponse.json({ success: false }, { status: upstream.status || 401 });
    }

    const cookieOptions = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    };

    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE, json.data.token, cookieOptions);
    if (serializedKey) {
      response.cookies.set(DPOP_KEY_COOKIE, serializedKey, cookieOptions);
    }
    return response;
  } catch {
    return NextResponse.json({ success: false }, { status: 502 });
  }
}
