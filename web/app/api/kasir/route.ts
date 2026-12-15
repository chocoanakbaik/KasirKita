import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/tcs-account-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  }

  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (token.length < 100 || token.length > 4096 || /\s/.test(token)) {
    return NextResponse.json({ error: "Sesi TCS Account tidak valid." }, { status: 401 });
  }

  const backendUrl = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_URL;
  const backendKey = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_ANON_KEY;
  if (!backendUrl || !backendKey) {
    return NextResponse.json({ error: "Gateway KasirKita belum dikonfigurasi." }, { status: 503 });
  }

  try {
    const input = await request.json().catch(() => null);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return NextResponse.json({ error: "Permintaan KasirKita tidak valid." }, { status: 400 });
    }
    const endpoint = new URL("/functions/v1/kk-api", backendUrl);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: backendKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
      body: JSON.stringify(input),
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" },
    });
  } catch {
    return NextResponse.json(
      { error: "Gateway KasirKita sementara tidak tersedia." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
