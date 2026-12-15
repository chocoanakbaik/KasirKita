import { NextResponse } from "next/server";
import { assertSameOrigin, callTcsAccount } from "@/lib/tcs-account-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  }
  try {
    const input = await request.json().catch(() => null);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return NextResponse.json({ error: "Data login tidak valid." }, { status: 400 });
    }
    const body = input as Record<string, unknown>;
    const payload = {
      identifier: typeof body.identifier === "string" ? body.identifier.trim() : "",
      password: typeof body.password === "string" ? body.password : "",
      product: "kasirkita",
      form_started_at: Number(body.form_started_at),
      website: typeof body.website === "string" ? body.website : "",
    };
    if (!payload.identifier || payload.identifier.length > 254 || !payload.password || payload.password.length > 256) {
      return NextResponse.json({ error: "Email atau kata sandi tidak sesuai." }, { status: 400 });
    }
    const { response, data } = await callTcsAccount("login", payload, request);
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" },
    });
  } catch {
    return NextResponse.json(
      { error: "Layanan login sementara tidak tersedia. Coba lagi." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
