import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const headers = request.headers;
  const forwardedFor = headers.get("x-forwarded-for") || "";
  const url = request.nextUrl;

  console.info(JSON.stringify({
    event: "tcs_access",
    service: "kasirkita",
    timestamp: new Date().toISOString(),
    host: headers.get("x-forwarded-host") || headers.get("host") || url.host,
    path: url.pathname,
    method: request.method,
    ip: forwardedFor.split(",")[0]?.trim() || headers.get("x-real-ip") || null,
    forwarded_for: forwardedFor || null,
    user_agent: headers.get("user-agent"),
    referer: headers.get("referer"),
    origin: headers.get("origin"),
    country: headers.get("x-vercel-ip-country"),
    region: headers.get("x-vercel-ip-country-region"),
    city: headers.get("x-vercel-ip-city"),
    request_id: headers.get("x-vercel-id") || headers.get("x-request-id")
  }));

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
