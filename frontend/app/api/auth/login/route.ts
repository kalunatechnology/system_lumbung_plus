import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth/session";
import {
  DPOP_KEY_COOKIE,
  createDpopProof,
  generateSerializedDpopKeyPair,
} from "@/lib/auth/dpop";
import { BACKEND_API_URL } from "@/lib/api/backend";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Permintaan tidak valid." },
      { status: 400 }
    );
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { success: false, message: "Email dan kata sandi wajib diisi." },
      { status: 400 }
    );
  }

  try {
    const loginUrl = `${BACKEND_API_URL}/api/auth/login`;
    const serializedDpopKey = generateSerializedDpopKeyPair();
    const dpopProof = createDpopProof({
      serializedKey: serializedDpopKey,
      method: "POST",
      url: loginUrl,
    });

    const upstream = await fetch(loginUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(dpopProof ? { DPoP: dpopProof } : {}),
      },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(8000),
    });

    const json = (await upstream.json()) as {
      success?: boolean;
      message?: string;
      data?: {
        token?: string;
        dpopBound?: boolean;
        user?: { fullName?: string; email?: string };
      };
    };

    if (!upstream.ok || !json.success || !json.data?.token) {
      return NextResponse.json(
        { success: false, message: json.message || "Email atau kata sandi salah." },
        { status: upstream.status || 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      dpopBound: Boolean(json.data.dpopBound),
      user: {
        name: json.data.user?.fullName || email,
        email: json.data.user?.email || email,
      },
    });

    const cookieOptions = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    };

    response.cookies.set(SESSION_COOKIE, json.data.token, cookieOptions);
    response.cookies.set(DPOP_KEY_COOKIE, serializedDpopKey, cookieOptions);

    return response;
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Tidak dapat terhubung ke server backend Express (port 4000).",
      },
      { status: 502 }
    );
  }
}
