"use client";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Suspense} from "react";
const labels:Record<string,string>={warteg:"Warteg",kedai_kopi:"Kedai kopi",booth_makanan_minuman:"Booth makanan/minuman",angkringan:"Angkringan",barber:"Barber",salon:"Salon",steam_cuci_mobil_motor:"Steam cuci mobil/motor",sembako:"Sembako",kosmetik:"Kosmetik",petshop:"Petshop",agen:"Agen",toko:"Toko"};
function Access(){const p=useSearchParams();const mode=p.get("mode")||"warteg";const valid=labels[mode]?mode :"warteg";return <main className="auth-shell"><div className="auth-brand"><Link href="/" className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></Link></div><section className="auth-card"><span className="eyebrow">JENIS USAHA DIPILIH</span><div className="selected-mode">{labels[valid]}</div><h1>Mulai kelola usahamu.</h1><p>Masuk dengan akun yang sudah ada atau buat akun baru untuk mulai menggunakan KasirKita.</p><Link className="auth-primary" href={'/register?mode='+valid}>Buat akun baru</Link><Link className="auth-secondary" href={'/login?mode='+valid}>Saya sudah punya akun</Link><Link className="auth-back" href="/">← Ganti jenis usaha</Link></section><footer className="welcome-footer">KasirKita · Data usaha tersimpan dengan akunmu</footer></main>}
export default function Page(){return <Suspense><Access/></Suspense>}
