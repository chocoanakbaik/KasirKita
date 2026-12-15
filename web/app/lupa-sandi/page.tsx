"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { normalizeBusinessMode } from "@/lib/business-modes";

function ForgotPassword() {
  const params = useSearchParams();
  const mode = normalizeBusinessMode(params.get("mode"));
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await fetch("/api/tcs-account/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof payload.error === "string" ? payload.error : "Pemulihan akun belum dapat diproses. Coba lagi.");
        return;
      }
      setNotice(typeof payload.message === "string"
        ? payload.message
        : "Jika email tersebut terdaftar, instruksi pemulihan akan dikirim.");
    } catch {
      setError("Layanan pemulihan akun sementara tidak tersedia. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-brand"><Link href="/" className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></Link></div>
      <section className="auth-card">
        <span className="eyebrow">PEMULIHAN TCS ACCOUNT</span>
        <h1>Lupa kata sandi?</h1>
        <p>Masukkan email TCS Account. Instruksi pemulihan akan dikirim melalui layanan akun pusat.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>Email TCS Account<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="nama@email.com" maxLength={254}/></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {notice && <div className="auth-success" role="status">{notice}</div>}
          <button className="auth-primary" disabled={busy}>{busy ? "Mengirim..." : "Kirim instruksi pemulihan"}</button>
        </form>
        <Link className="auth-back" href={"/login?mode="+encodeURIComponent(mode)}>← Kembali ke halaman masuk</Link>
      </section>
    </main>
  );
}
export default function Page() { return <Suspense><ForgotPassword/></Suspense>; }
