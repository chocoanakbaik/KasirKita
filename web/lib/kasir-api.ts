export async function kasirApi<T>(action: string, payload: Record<string, unknown>, accessToken: string): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_ANON_KEY;
  if (!baseUrl || !publishableKey) throw new Error("Koneksi layanan KasirKita belum dikonfigurasi.");

  const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const response = await fetch(`${normalizedBaseUrl}/functions/v1/kk-api`, {
    method: "POST",
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, payload }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Layanan KasirKita gagal merespons.");
  return result.data as T;
}
