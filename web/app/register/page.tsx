"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { tcsAccountSupabase } from "@/lib/tcs-account";

const labels: Record<string, string> = {
  food_beverage: "Makanan & Minuman",
  services: "Jasa & Layanan",
  retail: "Toko & Retail",
  fractional_goods: "Barang Curah",
};

async function solveSignupChallenge(nonce: string): Promise<string> {
  if (!/^[a-f0-9]+$/i.test(nonce)) throw new Error("Tantangan keamanan tidak valid.");
  const encoder = new TextEncoder();
  for (let counter = 0; counter < 1_000_000; counter++) {
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(nonce + ":" + counter));
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    if (hash.startsWith("0000")) return String(counter);
    if (counter % 256 === 255) await new Promise(resolve => setTimeout(resolve, 0));
  }
  throw new Error("Pemeriksaan keamanan gagal. Muat ulang halaman.");
}

function Register() {
  const params = useSearchParams();
  const router = useRouter();
  const mode = params.get("mode") || "food_beverage";
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [formStartedAt] = useState(() => Date.now());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!tcsAccountSupabase) {
      setError("Layanan TCS Account belum dikonfigurasi. Hubungi administrator.");
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(cleanUsername)) {
      setError("Username harus 3 sampai 24 karakter, menggunakan huruf kecil, angka, atau garis bawah.");
      return;
    }
    if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password) || new TextEncoder().encode(password).length > 72) {
      setError("Kata sandi minimal 12 karakter dan harus mengandung huruf serta angka.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    if (Date.now() - formStartedAt > 30 * 60 * 1000) {
      setError("Formulir sudah terlalu lama terbuka. Muat ulang halaman.");
      return;
    }
    setBusy(true);
    try {
      const challengeResponse = await fetch("/api/tcs-account/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: "{}",
      });
      const challenge = await challengeResponse.json().catch(() => ({}));
      if (!challengeResponse.ok || typeof challenge.challenge_id !== "string" || typeof challenge.nonce !== "string" || Number(challenge.difficulty_bits) !== 16) {
        throw new Error(typeof challenge.error === "string" ? challenge.error : "Tantangan keamanan tidak dapat dimulai.");
      }
      const solution = await solveSignupChallenge(challenge.nonce);
      const response = await fetch("/api/tcs-account/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          display_name: displayName.trim(),
          username: cleanUsername,
          email: email.trim().toLowerCase(),
          password,
          challenge_id: challenge.challenge_id,
          challenge_solution: solution,
          form_started_at: formStartedAt,
          website: "",
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Pendaftaran belum dapat diproses.");
      if (payload.session?.access_token && payload.session?.refresh_token) {
        const { error: sessionError } = await tcsAccountSupabase.auth.setSession({
          access_token: payload.session.access_token,
          refresh_token: payload.session.refresh_token,
        });
        if (sessionError) throw new Error("Akun berhasil dibuat, tetapi sesi belum dapat disimpan. Silakan masuk.");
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
          throw new Error(typeof syncPayload.error === "string" ? syncPayload.error : "Akun belum berhasil disinkronkan dengan KasirKita.");
        }
        router.replace("/kasir?mode=" + encodeURIComponent(mode));
        router.refresh();
        return;
      }
      setMessage(typeof payload.message === "string" ? payload.message : "Pendaftaran diterima. Periksa email untuk menyelesaikan verifikasi TCS Account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pendaftaran belum dapat diproses. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-brand"><Link href="/" className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></Link></div>
      <section className="auth-card">
        <span className="eyebrow">PENDAFTARAN TCS ACCOUNT</span>
        <div className="selected-mode">{labels[mode] || "Makanan & Minuman"}</div>
        <h1>Buat akun TCS.</h1>
        <p>Satu akun untuk KasirKita dan produk The Choco Studios lainnya.</p>
        <form onSubmit={submit} className="auth-form">
          <label>Nama tampilan<input required autoComplete="name" value={displayName} onChange={event => setDisplayName(event.target.value)} placeholder="Nama lengkap" maxLength={80}/></label>
          <label>Username TCS<input required autoComplete="username" value={username} onChange={event => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0,24))} placeholder="contoh: namakamu" minLength={3} maxLength={24}/></label>
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="nama@email.com" maxLength={254}/></label>
          <label>Kata sandi<input type="password" required autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Minimal 12 karakter" maxLength={72}/></label>
          <label>Ulangi kata sandi<input type="password" required autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Masukkan ulang kata sandi" maxLength={72}/></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {message && <div className="auth-success" role="status">{message}</div>}
          <button className="auth-primary" disabled={busy}>{busy ? "Memproses pendaftaran..." : "Daftar dengan TCS Account"}</button>
        </form>
        <div className="auth-switch">Sudah punya TCS Account? <Link href={"/login?mode="+encodeURIComponent(mode)}>Masuk</Link></div>
        <Link className="auth-back" href={"/akses?mode="+encodeURIComponent(mode)}>← Kembali</Link>
      </section>
    </main>
  );
}
export default function Page() { return <Suspense><Register/></Suspense>; }
