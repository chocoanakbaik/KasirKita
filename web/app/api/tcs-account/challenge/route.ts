import { NextResponse } from "next/server";
import { assertSameOrigin, callTcsAccount } from "@/lib/tcs-account-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  }
  try {
    const { response, data } = await callTcsAccount("challenge", { action: "challenge" }, request);
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" },
    });
  } catch {
    return NextResponse.json(
      { error: "Pemeriksaan keamanan belum tersedia. Coba lagi." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
