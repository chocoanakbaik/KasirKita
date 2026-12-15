import { tcsAccountSupabase } from "@/lib/tcs-account";

export async function callKasirApi<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  if (!tcsAccountSupabase) throw new Error("TCS Account belum dikonfigurasi.");
  const { data, error } = await tcsAccountSupabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error("Sesi TCS Account sudah berakhir. Masuk kembali.");
  const response = await fetch("/api/kasir", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, payload }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Permintaan KasirKita gagal.");
  return result.data as T;
}
