const TCS_TELEMETRY_URL = "https://jzatbvxpclwbkjflkyan.supabase.co/functions/v1/tcs-telemetry";
const TCS_TELEMETRY_KEY = "sb_publishable_CXEBG6c3PXW8DuQTn2IOyw_y9ZQdYBz";
async function sendTelemetry(request: Request, response: Response, startedAt: number, siteKey: string): Promise<void> {
  const h = request.headers;
  const forwardedFor = h.get("x-forwarded-for") || "";
  const host = h.get("x-forwarded-host") || h.get("host") || new URL(request.url).host;
  const referrer = h.get("referer") || "";
  const origin = h.get("origin") || "";
  const requestId = h.get("x-vercel-id") || h.get("x-request-id") || "";
  const outgoing = new Headers({ apikey: TCS_TELEMETRY_KEY, "Content-Type": "application/json" });
  const meta: Record<string, string> = {
    "x-tcs-client-ip": forwardedFor.split(",")[0]?.trim() || h.get("x-real-ip") || "",
    "x-tcs-forwarded-for": forwardedFor,
    "x-tcs-original-user-agent": h.get("user-agent") || "",
    "x-tcs-referrer": referrer,
    "x-tcs-original-origin": origin,
    "x-tcs-original-host": host,
    "x-tcs-country": h.get("x-vercel-ip-country") || "",
    "x-tcs-region": h.get("x-vercel-ip-country-region") || "",
    "x-tcs-city": h.get("x-vercel-ip-city") || "",
    "x-tcs-request-id": requestId,
  };
  for (const [name, value] of Object.entries(meta)) if (value) outgoing.set(name, value);
  try {
    const result = await fetch(TCS_TELEMETRY_URL, {
      method: "POST", headers: outgoing,
      body: JSON.stringify({ action: "track", event: "access", siteKey, host, path: new URL(request.url).pathname, method: request.method, status: response.status, durationMs: Date.now() - startedAt, referrer, origin, requestId }),
      cache: "no-store", signal: AbortSignal.timeout(1800),
    });
    if (!result.ok) console.warn("TCS telemetry rejected access log", siteKey, result.status);
  } catch (error) {
    console.warn("TCS telemetry request failed", siteKey, String(error));
  }
}

import { NextRequest, NextResponse } from "next/server";

export async function middleware(request: NextRequest) {
  const startedAt = Date.now();
  const headers = request.headers;
  const forwardedFor = headers.get("x-forwarded-for") || "";
  const url = request.nextUrl;

  const response = NextResponse.next();
  console.info(JSON.stringify({
    event: "tcs_access",
    service: "kasirkita",
    timestamp: new Date().toISOString(),
    host: headers.get("x-forwarded-host") || headers.get("host") || url.host,
    path: url.pathname,
    method: request.method,
    status: response.status,
    duration_ms: Date.now() - startedAt,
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

  await sendTelemetry(request, response, startedAt, "kasirkita");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
