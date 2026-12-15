import { createHash, createHmac, randomUUID } from "node:crypto";

const portalOrigin = "https://account.tcs.thechocostudios.bond";

type AccountAction = "register" | "login" | "challenge" | "recover";

export async function callTcsAccount(
  action: AccountAction,
  payload: Record<string, unknown>,
  request: Request,
): Promise<{ response: Response; data: Record<string, unknown> }> {
  const endpoint = action === "login"
    ? process.env.TCS_ACCOUNT_LOGIN_URL
    : process.env.TCS_ACCOUNT_REGISTER_URL;
  const secret = process.env.TCS_ACCOUNT_PORTAL_SIGNING_SECRET;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!endpoint || !secret || secret.length < 64 || !key) {
    throw new Error("Layanan TCS Account belum dikonfigurasi.");
  }

  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.hostname !== "cvfuviuqukqockiahtca.supabase.co") {
    throw new Error("Endpoint TCS Account tidak valid.");
  }

  const body = JSON.stringify(payload);
  if (Buffer.byteLength(body, "utf8") > 8192) {
    throw new Error("Permintaan terlalu besar.");
  }

  const timestamp = String(Date.now());
  const nonce = randomUUID();
  const bodyHash = createHash("sha256").update(body, "utf8").digest("hex");
  const canonical = [
    "TCS-PORTAL-REQUEST-V1",
    "POST",
    url.pathname,
    timestamp,
    nonce,
    bodyHash,
  ].join("\n");
  const signature = createHmac("sha256", secret).update(canonical, "utf8").digest("hex");

  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Origin: portalOrigin,
    "x-tcs-timestamp": timestamp,
    "x-tcs-nonce": nonce,
    "x-tcs-signature": signature,
  };

  const trustedIp = request.headers.get("x-real-ip");
  if (trustedIp && trustedIp.length <= 64 && /^[0-9a-fA-F:.]+$/.test(trustedIp.trim())) {
    headers["x-real-ip"] = trustedIp.trim();
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data: data && typeof data === "object" ? data : {} };
}

export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
