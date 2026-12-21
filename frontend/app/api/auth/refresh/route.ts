import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth/session";
import { BACKEND_API_URL } from "@/lib/api/backend";

export async function POST() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ success: false, message: "Tidak ada sesi" }, { status: 401 });
  }

  try {
    const upstream = await fetch(`${BACKEND_API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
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

    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE, json.data.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
    return response;
  } catch {
    return NextResponse.json({ success: false }, { status: 502 });
  }
}
