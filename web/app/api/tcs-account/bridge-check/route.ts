import { NextResponse } from "next/server";
import { callTcsAccount } from "@/lib/tcs-account-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV !== "preview") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  try {
    const { response, data } = await callTcsAccount("challenge", { action: "challenge" }, request);
    return NextResponse.json({
      ok: response.ok,
      upstream_status: response.status,
      challenge_received: typeof data.challenge_id === "string" && typeof data.nonce === "string",
      difficulty_bits: Number(data.difficulty_bits ?? 0),
    }, { status: response.ok ? 200 : 502, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Bridge check failed." }, { status: 503 });
  }
}
