import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Sesi TCS Account tidak ditemukan." }, { status: 401 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_ANON_KEY;
  if (!baseUrl || !publishableKey) {
    return NextResponse.json({ error: "Layanan KasirKita belum dikonfigurasi." }, { status: 503 });
  }

  try {
    const input = await request.json();
    const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
    const upstream = await fetch(normalizedBaseUrl + "/functions/v1/kk-api", {
      method: "POST",
      headers: {
        apikey: publishableKey,
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const body = await upstream.json().catch(() => ({ error: "Respons layanan KasirKita tidak valid." }));
    return NextResponse.json(body, { status: upstream.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[kasirkita-api] Request failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Layanan KasirKita sementara tidak tersedia." }, { status: 502 });
  }
}
