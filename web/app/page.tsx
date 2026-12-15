"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
const modes = [
 {id:"warteg",icon:"🍛",title:"Warteg",desc:"Penjualan makanan harian dan lauk siap saji"},
 {id:"kedai_kopi",icon:"☕",title:"Kedai kopi",desc:"Kopi, minuman, dan makanan pendamping"},
 {id:"booth_makanan_minuman",icon:"🥤",title:"Booth makanan/minuman",desc:"Penjualan cepat di booth atau gerai"},
 {id:"angkringan",icon:"🍢",title:"Angkringan",desc:"Makanan, minuman, dan pesanan sederhana"},
 {id:"barber",icon:"💈",title:"Barber",desc:"Layanan pangkas rambut dan komisi barber"},
 {id:"salon",icon:"💇",title:"Salon",desc:"Layanan perawatan dan penjadwalan karyawan"},
 {id:"steam_cuci_mobil_motor",icon:"🚗",title:"Steam cuci mobil/motor",desc:"Paket pencucian kendaraan dan layanan tambahan"},
 {id:"sembako",icon:"🛒",title:"Sembako",desc:"Stok kebutuhan harian dan penjualan eceran"},
 {id:"kosmetik",icon:"💄",title:"Kosmetik",desc:"Produk kecantikan, varian, dan stok"},
 {id:"petshop",icon:"🐾",title:"Petshop",desc:"Produk hewan peliharaan dan kebutuhan perawatan"},
 {id:"agen",icon:"📦",title:"Agen",desc:"Penjualan gas, galon, dan distribusi barang"},
 {id:"toko",icon:"🏪",title:"Toko",desc:"Berbagai jenis produk dan penjualan retail"}
];
export default function Home(){const router=useRouter();return <main className="welcome"><div className="welcome-head"><div className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></div><span className="welcome-caption">POINT OF SALE UNTUK USAHA INDONESIA</span></div><section className="welcome-content"><div className="welcome-copy"><span className="eyebrow">MULAI DARI SINI</span><h1>Satu kasir untuk<br/><em>berbagai jenis usaha.</em></h1><p>Pilih jenis usaha untuk menyiapkan pengalaman kasir yang sesuai dengan kebutuhan operasionalmu.</p></div><div className="mode-cards">{modes.map(m=><button className="mode-card" key={m.id} onClick={()=>router.push('/akses?mode='+m.id)}><span className="mode-icon">{m.icon}</span><span className="mode-card-body"><b>{m.title}</b><small>{m.desc}</small><span className="mode-tags">{m.tags.map(t=><i key={t}>{t}</i>)}</span></span><span className="mode-arrow">↗</span></button>)}</div><div className="welcome-foot"><span>Sudah punya akun?</span> <Link href="/login">Masuk ke KasirKita</Link></div></section><footer className="welcome-footer">KasirKita · Dibuat untuk usaha yang terus bergerak</footer></main>}
