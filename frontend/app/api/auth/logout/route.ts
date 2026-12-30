import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { DPOP_KEY_COOKIE } from "@/lib/auth/dpop";

export async function POST() {
  const response = NextResponse.json({ success: true });
  const clearOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(SESSION_COOKIE, "", clearOpts);
  response.cookies.set(DPOP_KEY_COOKIE, "", clearOpts);
  return response;
}
