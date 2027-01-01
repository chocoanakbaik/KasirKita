export async function kasirApi<T>(action: string, payload: Record<string, unknown>, accessToken: string): Promise<T> {
  const response = await fetch("/api/kasir", {
    method: "POST",
    headers: {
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
