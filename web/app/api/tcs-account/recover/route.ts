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
    const email = input && typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: true, message: "Jika email tersebut terdaftar, instruksi pemulihan akan dikirim." }, { status: 202 });
    }
    const { response, data } = await callTcsAccount("recover", { action: "recover", email }, request);
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" },
    });
  } catch {
    return NextResponse.json(
      { error: "Pemulihan akun sementara tidak tersedia. Coba lagi." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
