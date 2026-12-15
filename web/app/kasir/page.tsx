"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { tcsAccountSupabase } from "@/lib/tcs-account";
import { formatIDR } from "@/lib/money";
type Item = { id: number; name: string; category: string; price: number; unit?: string };
const items: Item[] = [
{id:1,name:"Nasi Ayam Geprek",category:"Makanan",price:15000},{id:2,name:"Nasi Telur",category:"Makanan",price:11000},{id:3,name:"Es Teh Manis",category:"Minuman",price:5000},{id:4,name:"Kopi Susu",category:"Minuman",price:12000},{id:5,name:"Tambah Telur",category:"Tambahan",price:4000},{id:6,name:"Air Mineral",category:"Minuman",price:4000}
];
export default function Kasir() {
 const router=useRouter(); const [authorized,setAuthorized]=useState(false);
 const [accountName,setAccountName]=useState("TCS Account");
 const [accountUsername,setAccountUsername]=useState("");
 useEffect(()=>{
  const mode=new URLSearchParams(window.location.search).get("mode");
  if(mode)setMode(mode);
  const accountClient=tcsAccountSupabase;
  if(!accountClient){router.replace("/login");return;}
  const loadProfile=async(userId:string)=>{
   const {data:profile}=await accountClient.from("tcs_profiles").select("display_name,username").eq("user_id",userId).maybeSingle();
   if(profile){
    setAccountName(profile.display_name||profile.username||"TCS Account");
    setAccountUsername(profile.username||"");
   }
  };
  accountClient.auth.getSession().then(({data})=>{
   if(data.session){setAuthorized(true);void loadProfile(data.session.user.id);}
   else router.replace("/login");
  });
  const {data:{subscription}}=accountClient.auth.onAuthStateChange((_event,session)=>{
   if(!session)router.replace("/login");
   else {setAuthorized(true);void loadProfile(session.user.id);}
  });
  return()=>subscription.unsubscribe();
 },[router]);
 const [mode,setMode]=useState("warteg"); const [tab,setTab]=useState("Kasir"); const [query,setQuery]=useState(""); const [cart,setCart]=useState<{item:Item;qty:number}[]>([]); const [orderType,setOrderType]=useState("Makan di tempat"); const [paid,setPaid]=useState("Tunai"); const [notice,setNotice]=useState("");
 const visible=items.filter(x=>(x.name+" "+x.category).toLowerCase().includes(query.toLowerCase()));
 if(!authorized)return <main className="placeholder"><h2>Memuat akun...</h2><p>Memeriksa sesi akun KasirKita.</p></main>;
 const total=cart.reduce((s,x)=>s+x.item.price*x.qty,0);
 function add(item:Item){setCart(old=>{const found=old.find(x=>x.item.id===item.id);return found?old.map(x=>x.item.id===item.id?{...x,qty:x.qty+1}:x):[...old,{item,qty:1}]})}
 function checkout(){if(!cart.length)return;setNotice("Transaksi demo berhasil dihitung. Hubungkan akun usaha untuk menyimpan transaksi ke server.");setCart([])}
 return <main className="shell"><aside className="sidebar"><div className="brand"><span className="brandmark">K</span><div><b>KasirKita</b><small>Point of Sale</small></div></div><div className="business-switch"><small>USAHA AKTIF</small><b>Warung Contoh</b><span>Outlet utama⌄</span></div><nav>{["Kasir","Transaksi","Produk & Stok","Pelanggan","Karyawan","Shift & Kas","Laporan","Pengaturan"].map(x=><button key={x} className={tab===x?"nav active":"nav"} onClick={()=>setTab(x)}>{x}</button>)}</nav><div className="profile"><div className="avatar">{accountName.trim().charAt(0).toUpperCase()||"T"}</div><div><b>{accountName}</b><small>{accountUsername ? "@"+accountUsername : "TCS Account"}</small></div><span>•••</span></div></aside><section className="content"><header className="topbar"><div><small>SELAMAT DATANG</small><h1>{tab}</h1></div><div className="top-actions"><span className="online"><i/> Sistem siap</span><button className="iconbtn">?</button></div></header>{tab==="Kasir"?<><div className="modebar"><div><b>Mode usaha</b><small>Pilih alur kasir sesuai jenis bisnis</small></div><select value={mode} onChange={e=>setMode(e.target.value)}><option value="warteg">Warteg</option><option value="kedai_kopi">Kedai kopi</option><option value="booth_makanan_minuman">Booth makanan/minuman</option><option value="angkringan">Angkringan</option><option value="barber">Barber</option><option value="salon">Salon</option><option value="steam_cuci_mobil_motor">Steam cuci mobil/motor</option><option value="sembako">Sembako</option><option value="kosmetik">Kosmetik</option><option value="petshop">Petshop</option><option value="agen">Agen</option><option value="toko">Toko</option></select></div><div className="workspace"><section className="catalog"><div className="catalog-head"><div><h2>Katalog produk</h2><p>Pilih item untuk menambahkan ke transaksi</p></div><button className="outline">＋ Produk</button></div><input className="search" placeholder="Cari produk atau scan barcode..." value={query} onChange={e=>setQuery(e.target.value)}/><div className="chips">{["Semua","Makanan","Minuman","Tambahan"].map(x=><button key={x} className="chip" onClick={()=>setQuery(x==="Semua"?"":x)}>{x}</button>)}</div><div className="product-grid">{visible.map(x=><button className="product" key={x.id} onClick={()=>add(x)}><span className="product-icon">{x.category==="Minuman"?"🥤":x.category==="Tambahan"?"＋":"🍽️"}</span><b>{x.name}</b><small>{x.category}</small><strong>{formatIDR(x.price)}</strong></button>)}</div></section><aside className="order"><div className="order-title"><div><h2>Pesanan baru</h2><p>Nomor otomatis saat disimpan</p></div><button className="clear" onClick={()=>setCart([])}>Kosongkan</button></div><label className="field-label">Tipe pesanan</label><div className="segmented">{["Makan di tempat","Bungkus"].map(x=><button key={x} className={orderType===x?"selected":""} onClick={()=>setOrderType(x)}>{x}</button>)}</div><div className="cart-list">{cart.length===0?<div className="empty"><span>🛒</span><b>Belum ada item</b><small>Pilih produk dari katalog</small></div>:cart.map(x=><div className="cart-row" key={x.item.id}><div><b>{x.item.name}</b><small>{formatIDR(x.item.price)} × {x.qty}</small></div><div className="qty"><button onClick={()=>setCart(old=>old.flatMap(y=>y.item.id===x.item.id?(y.qty===1?[]:[{...y,qty:y.qty-1}]):[y]))}>−</button><b>{x.qty}</b><button onClick={()=>add(x.item)}>＋</button></div></div>)}</div><div className="summary"><div><span>Subtotal</span><b>{formatIDR(total)}</b></div><div><span>Diskon</span><b>{formatIDR(0)}</b></div><div className="grand"><span>Total</span><strong>{formatIDR(total)}</strong></div></div><label className="field-label">Metode pembayaran</label><select className="payment" value={paid} onChange={e=>setPaid(e.target.value)}><option>Tunai</option><option>Transfer bank</option><option>QRIS</option><option>Piutang</option></select><button className="checkout" disabled={!cart.length} onClick={checkout}>Selesaikan transaksi <span>{formatIDR(total)}</span></button>{notice&&<p className="notice">{notice}</p>}</aside></div></>:<div className="placeholder"><div className="placeholder-icon">▦</div><h2>{tab}</h2><p>Modul ini disiapkan dalam fondasi KasirKita. Data usaha akan tampil setelah akun terhubung.</p></div>}<footer>KasirKita <span>•</span> Dibuat untuk usaha yang terus bergerak</footer></section></main>
}
