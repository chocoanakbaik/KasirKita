"use client";
import Link from "next/link";
import {FormEvent,Suspense,useState} from "react";
import {useSearchParams,useRouter} from "next/navigation";
import {supabase} from "@/lib/supabase";

function ForgotPassword(){
 const params=useSearchParams(),router=useRouter(),mode=params.get("mode")||"food_beverage";
 const [step,setStep]=useState<"email"|"otp"|"password">("email");
 const [email,setEmail]=useState(""),[token,setToken]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState("");
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[resendWait,setResendWait]=useState(0);
 async function requestCode(e:FormEvent){
  e.preventDefault();setError("");setNotice("");
  if(!supabase){setError("Layanan akun belum dikonfigurasi.");return}
  setBusy(true);
  const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+"/lupa-sandi"});
  setBusy(false);
  if(error){setError("Kode belum bisa dikirim. Periksa email atau coba lagi beberapa saat.");return}
  setStep("otp");setNotice("Jika email terdaftar, kode verifikasi 6 digit sudah dikirim. Periksa kotak masuk atau spam.");setResendWait(30);
  const until=Date.now()+30000;
  const timer=window.setInterval(()=>{const left=Math.max(0,Math.ceil((until-Date.now())/1000));setResendWait(left);if(left===0)window.clearInterval(timer)},500);
 }
 async function verifyCode(e:FormEvent){
  e.preventDefault();setError("");setNotice("");
  if(!supabase){setError("Layanan akun belum dikonfigurasi.");return}
  if(!/^\d{6}$/.test(token)){setError("Masukkan kode OTP 6 digit.");return}
  setBusy(true);const {error}=await supabase.auth.verifyOtp({email:email.trim(),token,type:"recovery"});setBusy(false);
  if(error){setError("Kode salah atau sudah kedaluwarsa. Minta kode baru.");return}
  setStep("password");setNotice("Email berhasil diverifikasi. Buat kata sandi baru.");
 }
 async function savePassword(e:FormEvent){
  e.preventDefault();setError("");setNotice("");
  if(!supabase){setError("Layanan akun belum dikonfigurasi.");return}
  if(password.length<8){setError("Kata sandi minimal 8 karakter.");return}
  if(password!==confirm){setError("Konfirmasi kata sandi tidak sama.");return}
  setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);
  if(error){setError("Kata sandi belum berhasil diperbarui. Coba lagi.");return}
  setNotice("Kata sandi berhasil diperbarui. Mengalihkan ke halaman masuk...");
  window.setTimeout(()=>router.replace("/login?mode="+encodeURIComponent(mode)),1200);
 }
 return <main className="auth-shell"><div className="auth-brand"><Link href="/" className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></Link></div><section className="auth-card">
 <span className="eyebrow">PEMULIHAN AKUN</span>
 <h1>{step==="email"?"Lupa kata sandi?":step==="otp"?"Masukkan kode OTP.":"Buat kata sandi baru."}</h1>
 <p>{step==="email"?"Masukkan email akun KasirKita. Kami akan mengirim kode verifikasi 6 digit.":step==="otp"?"Masukkan kode 6 digit yang dikirim ke email "+email+".":"Gunakan kata sandi baru minimal 8 karakter."}</p>
 {step==="email"&&<form className="auth-form" onSubmit={requestCode}><label>Email<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com"/></label>{error&&<div className="auth-error">{error}</div>}{notice&&<div className="auth-success">{notice}</div>}<button className="auth-primary" disabled={busy}>{busy?"Mengirim...":"Kirim kode OTP"}</button></form>}
 {step==="otp"&&<form className="auth-form" onSubmit={verifyCode}><label>Kode OTP<input type="text" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={token} onChange={e=>setToken(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="000000" style={{letterSpacing:8,fontSize:20,textAlign:"center"}}/></label>{error&&<div className="auth-error">{error}</div>}{notice&&<div className="auth-success">{notice}</div>}<button className="auth-primary" disabled={busy||token.length!==6}>{busy?"Memverifikasi...":"Verifikasi kode"}</button><button type="button" className="auth-secondary" disabled={busy||resendWait>0} onClick={()=>{setStep("email");setToken("");setNotice("");setError("");}}>{resendWait>0?"Kirim ulang tersedia dalam "+resendWait+" detik":"Kirim ulang kode"}</button></form>}
 {step==="password"&&<form className="auth-form" onSubmit={savePassword}><label>Kata sandi baru<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimal 8 karakter"/></label><label>Ulangi kata sandi<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Masukkan ulang kata sandi"/></label>{error&&<div className="auth-error">{error}</div>}{notice&&<div className="auth-success">{notice}</div>}<button className="auth-primary" disabled={busy}>{busy?"Menyimpan...":"Simpan kata sandi baru"}</button></form>}
 <Link className="auth-back" href={"/login?mode="+encodeURIComponent(mode)}>← Kembali ke halaman masuk</Link>
 </section></main>
}
export default function Page(){return <Suspense><ForgotPassword/></Suspense>}
