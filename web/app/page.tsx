"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
const modes = [
 {id:"food_beverage",icon:"🍜",title:"Makanan & Minuman",desc:"Warteg, kedai kopi, booth minuman, angkringan",tags:["Pesanan","Dapur","Varian"]},
 {id:"services",icon:"✂️",title:"Jasa & Layanan",desc:"Barbershop, salon, cuci kendaraan",tags:["Layanan","Karyawan","Komisi"]},
 {id:"retail",icon:"🛍️",title:"Toko & Retail",desc:"Kelontong, kosmetik, pet shop",tags:["Barcode","Stok","Piutang"]},
 {id:"fractional_goods",icon:"⚖️",title:"Barang Curah",desc:"Agen gas, galon, plastik, toko kue",tags:["Desimal","Satuan","Stok otomatis"]}
];
export default function Home(){const router=useRouter();return <main className="welcome"><div className="welcome-head"><div className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></div><span className="welcome-caption">POINT OF SALE UNTUK USAHA INDONESIA</span></div><section className="welcome-content"><div className="welcome-copy"><span className="eyebrow">MULAI DARI SINI</span><h1>Satu kasir untuk<br/><em>berbagai jenis usaha.</em></h1><p>Pilih jenis usaha untuk menyiapkan pengalaman kasir yang sesuai dengan kebutuhan operasionalmu.</p></div><div className="mode-cards">{modes.map(m=><button className="mode-card" key={m.id} onClick={()=>router.push('/akses?mode='+m.id)}><span className="mode-icon">{m.icon}</span><span className="mode-card-body"><b>{m.title}</b><small>{m.desc}</small><span className="mode-tags">{m.tags.map(t=><i key={t}>{t}</i>)}</span></span><span className="mode-arrow">↗</span></button>)}</div><div className="welcome-foot"><span>Sudah punya akun?</span> <Link href="/login">Masuk ke KasirKita</Link></div></section><footer className="welcome-footer">KasirKita · Dibuat untuk usaha yang terus bergerak</footer></main>}
