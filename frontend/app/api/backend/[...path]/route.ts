import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { DPOP_KEY_COOKIE, buildDpopAuthHeaders } from "@/lib/auth/dpop";
import { BACKEND_API_URL } from "@/lib/api/backend";

async function proxyRequest(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const serializedKey = cookieStore.get(DPOP_KEY_COOKIE)?.value || null;

  if (!token) {
    return NextResponse.json(
      { success: false, message: "Sesi berakhir. Silakan login kembali." },
      { status: 401 }
    );
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = `${BACKEND_API_URL}/api/${path.join("/")}${incomingUrl.search}`;

  const headers: Record<string, string> = {
    ...buildDpopAuthHeaders({
      token,
      serializedKey,
      method: request.method,
      url: targetUrl,
    }),
  };

  let body: BodyInit | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      headers["Content-Type"] = "application/json";
      body = await request.text();
    } else {
      body = await request.arrayBuffer();
      if (contentType) headers["Content-Type"] = contentType;
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    const contentType = upstream.headers.get("content-type") || "application/json";
    const disposition = upstream.headers.get("content-disposition");
    const responseHeaders = new Headers({ "Content-Type": contentType });
    if (disposition) {
      responseHeaders.set("Content-Disposition", disposition);
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Gagal terhubung ke Backend Express." },
      { status: 502 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
