import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const projectRef = "jzatbvxpclwbkjflkyan";
const issuer = "https://cvfuviuqukqockiahtca.supabase.co/auth/v1";
const endpoint = `https://api.supabase.com/v1/projects/${projectRef}/config/auth/third-party-auth`;

export async function GET() {
  if (process.env.VERCEL_ENV !== "preview") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const token = process.env.SUPABASE_MANAGEMENT_API_TOKEN;
  if (!token || token.length < 30) {
    return NextResponse.json({ error: "Management API token is not configured." }, { status: 503 });
  }

  try {
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    };

    const listResponse = await fetch(endpoint, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!listResponse.ok) {
      return NextResponse.json({
        ok: false,
        stage: "list_integrations",
        status: listResponse.status,
        message: listResponse.status === 403
          ? "Token needs auth_config_read and auth_config_write permissions."
          : "Could not read third-party auth integrations.",
      }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    const existing = await listResponse.json().catch(() => []);
    const match = Array.isArray(existing)
      ? existing.find((item: Record<string, unknown>) => item.oidc_issuer_url === issuer)
      : null;

    if (match) {
      return NextResponse.json({
        ok: true,
        created: false,
        integration_id: match.id,
        issuer,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const createResponse = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ oidc_issuer_url: issuer }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const result = await createResponse.json().catch(() => ({}));
    if (!createResponse.ok) {
      return NextResponse.json({
        ok: false,
        stage: "create_integration",
        status: createResponse.status,
        message: createResponse.status === 403
          ? "Token needs auth_config_write permission."
          : "Could not create the TCS Register OIDC integration.",
      }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json({
      ok: true,
      created: true,
      integration_id: result.id ?? null,
      issuer: result.oidc_issuer_url ?? issuer,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Supabase Management API is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
