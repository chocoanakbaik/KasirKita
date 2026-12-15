"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { normalizeBusinessMode } from "@/lib/business-modes";
import { tcsAccountSupabase } from "@/lib/tcs-account";

function Login() {
  const params = useSearchParams();
  const router = useRouter();
  const mode = normalizeBusinessMode(params.get("mode"));
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [formStartedAt] = useState(() => Date.now());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!tcsAccountSupabase) {
      setError("Layanan TCS Account belum dikonfigurasi. Hubungi administrator.");
      return;
    }
    if (Date.now() - formStartedAt > 30 * 60 * 1000) {
      setError("Halaman login sudah terlalu lama terbuka. Muat ulang halaman.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/tcs-account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ identifier: identifier.trim(), password, form_started_at: formStartedAt, website: "" }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.session?.access_token || !payload.session?.refresh_token) {
        setError(typeof payload.error === "string" ? payload.error : "Email atau kata sandi tidak sesuai.");
        return;
      }
      const { error: sessionError } = await tcsAccountSupabase.auth.setSession({
        access_token: payload.session.access_token,
        refresh_token: payload.session.refresh_token,
      });
      if (sessionError) {
        setError("Sesi TCS Account belum dapat disimpan. Coba masuk kembali.");
        return;
      }
      const syncResponse = await fetch("/api/tcs-account/sync", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${payload.session.access_token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: "{}",
      });
      const syncPayload = await syncResponse.json().catch(() => ({}));
      if (!syncResponse.ok) {
        setError(typeof syncPayload.error === "string" ? syncPayload.error : "Akun belum berhasil disinkronkan dengan KasirKita.");
        return;
      }
      router.replace("/kasir?mode=" + encodeURIComponent(mode));
      router.refresh();
    } catch {
      setError("Layanan login sementara tidak dapat dihubungi. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-brand"><Link href="/" className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></Link></div>
      <section className="auth-card">
        <span className="eyebrow">AKUN TCS</span>
        <h1>Masuk ke akunmu.</h1>
        <p>Gunakan TCS Account yang sama untuk seluruh produk The Choco Studios.</p>
        <form onSubmit={submit} className="auth-form">
          <label>Email atau username
            <input type="text" required autoComplete="username" value={identifier} onChange={event => setIdentifier(event.target.value)} placeholder="Email atau username TCS" maxLength={254}/>
          </label>
          <label>Kata sandi
            <input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Masukkan kata sandi" maxLength={256}/>
          </label>
          <div style={{textAlign:"right",marginTop:-7}}><Link href={"/lupa-sandi?mode="+encodeURIComponent(mode)} style={{fontSize:11,color:"#315ee8",fontWeight:700,textDecoration:"none"}}>Lupa sandi?</Link></div>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-primary" disabled={busy}>{busy ? "Memverifikasi..." : "Masuk dengan TCS Account"}</button>
        </form>
        <div className="auth-switch">Belum punya TCS Account? <Link href={"/register?mode="+encodeURIComponent(mode)}>Daftar sekarang</Link></div>
        <Link className="auth-back" href={"/akses?mode="+encodeURIComponent(mode)}>← Kembali</Link>
      </section>
    </main>
  );
}
export default function Page() { return <Suspense><Login/></Suspense>; }
