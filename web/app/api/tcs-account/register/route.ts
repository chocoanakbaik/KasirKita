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
      return NextResponse.json({ error: "Data pendaftaran tidak valid." }, { status: 400 });
    }
    const allowed = ["display_name", "username", "email", "password", "challenge_id", "challenge_solution", "form_started_at", "website"];
    const payload: Record<string, unknown> = { action: "register", product: "kasirkita" };
    for (const key of allowed) {
      const value = (input as Record<string, unknown>)[key];
      if (value !== undefined) payload[key] = value;
    }
    const { response, data } = await callTcsAccount("register", payload, request);
    if (data.session) {
      delete data.session;
      data.message = "Akun TCS berhasil dibuat. Silakan masuk menggunakan TCS Account untuk melanjutkan.";
      data.requires_email_confirmation = false;
    }
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" },
    });
  } catch {
    return NextResponse.json(
      { error: "Pendaftaran belum dapat diproses. Coba lagi." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
