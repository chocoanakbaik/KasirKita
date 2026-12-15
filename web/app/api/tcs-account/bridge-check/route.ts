import { NextResponse } from "next/server";
import { callTcsAccount } from "@/lib/tcs-account-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV !== "preview") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  try {
    const challengeResult = await callTcsAccount("challenge", { action: "challenge" }, request);
    const challengeOk = challengeResult.response.ok
      && typeof challengeResult.data.challenge_id === "string"
      && typeof challengeResult.data.nonce === "string";

    const loginResult = await callTcsAccount("login", {
      identifier: "kasirkita_probe_user",
      password: "invalid-probe-password",
      product: "kasirkita",
      form_started_at: Date.now() - 3000,
      website: "",
    }, request);

    return NextResponse.json({
      ok: challengeOk && loginResult.response.status === 401,
      challenge_status: challengeResult.response.status,
      challenge_received: challengeOk,
      difficulty_bits: Number(challengeResult.data.difficulty_bits ?? 0),
      login_status: loginResult.response.status,
      login_rejected_safely: loginResult.response.status === 401,
    }, { status: challengeOk && loginResult.response.status === 401 ? 200 : 502, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Bridge check failed." }, { status: 503 });
  }
}
