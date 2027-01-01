"use client";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { kasirApi } from "@/lib/kasir-api";
import { formatIDR } from "@/lib/money";

type BusinessMode = "warteg"|"kedai_kopi"|"booth_makanan_minuman"|"angkringan"|"barber"|"salon"|"steam_cuci_mobil_motor"|"sembako"|"kosmetik"|"petshop"|"agen"|"toko";
const MODE_LABELS: Record<BusinessMode,string> = {
  warteg:"Warteg", kedai_kopi:"Kedai kopi", booth_makanan_minuman:"Booth makanan/minuman", angkringan:"Angkringan",
  barber:"Barber", salon:"Salon", steam_cuci_mobil_motor:"Steam cuci mobil/motor", sembako:"Sembako",
  kosmetik:"Kosmetik", petshop:"Petshop", agen:"Agen", toko:"Toko",
};
type Business={id:string;name:string;business_mode:BusinessMode;tax_rate:number;receipt_footer?:string|null};
type Outlet={id:string;name:string;address?:string|null};
type Category={id:string;name:string;kind:string};
type Product={id:string;name:string;category_id:string|null;unit:string;price_retail:number;price_wholesale?:number|null;wholesale_min_qty?:number|null;track_stock:boolean;allow_fractional:boolean;is_active:boolean;barcode?:string|null};
type Customer={id:string;name:string;phone?:string|null;credit_limit?:number};
type Employee={id:string;name:string;role_title?:string|null;is_active:boolean;commission_rate?:number};
type Shift={id:string;status:string;opening_cash:number;opened_at:string;closed_at?:string|null};
type Order={id:string;order_number:string;total:number;paid_amount:number;payment_status:string;created_at:string;order_type:string};
type Workspace={businesses:Business[];business:Business|null;outlets:Outlet[];outlet:Outlet|null;role:string|null;products:Product[];categories:Category[];customers:Customer[];employees:Employee[];orders:Order[];shifts:Shift[];stock_movements:Array<{product_id:string;quantity_delta:number}>};
type CartLine={product:Product;quantity:number;employeeId:string};
const SERVICE_MODES:BusinessMode[]=["barber","salon","steam_cuci_mobil_motor","petshop","agen"];

export default function Kasir(){
  const router=useRouter();
  const [mode,setMode]=useState<BusinessMode>("warteg");
  const [token,setToken]=useState("");
  const [workspace,setWorkspace]=useState<Workspace|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [tab,setTab]=useState("Kasir");
  const [query,setQuery]=useState("");
  const [categoryFilter,setCategoryFilter]=useState("all");
  const [cart,setCart]=useState<CartLine[]>([]);
  const [orderType,setOrderType]=useState("walk_in");
  const [paymentMethod,setPaymentMethod]=useState("cash");
  const [cashReceived,setCashReceived]=useState("");
  const [businessName,setBusinessName]=useState("");
  const [outletName,setOutletName]=useState("Outlet utama");
  const [businessAddress,setBusinessAddress]=useState("");
  const [openingCash,setOpeningCash]=useState("0");
  const [countedCash,setCountedCash]=useState("0");
  const [productForm,setProductForm]=useState({name:"",price:"",unit:"pcs",categoryId:"",trackStock:false,initialStock:"0",costPrice:"0"});
  const [showProductForm,setShowProductForm]=useState(false);
  const [customerName,setCustomerName]=useState("");
  const [customerPhone,setCustomerPhone]=useState("");
  const [employeeName,setEmployeeName]=useState("");
  const [employeeRole,setEmployeeRole]=useState("");
  const [settings,setSettings]=useState({name:"",outletName:"",address:"",taxRate:"0",receiptFooter:""});

  useEffect(()=>{
    const requested=new URLSearchParams(window.location.search).get("mode")||"warteg";
    const initialMode=(requested in MODE_LABELS?requested:"warteg") as BusinessMode;
    setMode(initialMode);
    if(!supabase){router.replace("/login?mode="+initialMode);return;}
    let active=true;
    const load=async(accessToken:string)=>{
      setToken(accessToken);setLoading(true);
      try{
        const allBusinesses=await kasirApi<Workspace>("workspace",{},accessToken);
        let data:Workspace;
        if(allBusinesses.businesses.length>0){
          const selected=allBusinesses.businesses.find(b=>b.business_mode===initialMode)||allBusinesses.businesses[0];
          data=await kasirApi<Workspace>("workspace",{mode:selected.business_mode,business_id:selected.id},accessToken);
          data.businesses=allBusinesses.businesses.filter(b=>b.business_mode===selected.business_mode);
          if(active)setMode(selected.business_mode);
        }else{
          data=allBusinesses;
        }
        if(active){
          setWorkspace(data);
          setSettings({name:data.business?.name||"",outletName:data.outlet?.name||"",address:data.outlet?.address||"",taxRate:String(data.business?.tax_rate??0),receiptFooter:data.business?.receipt_footer||""});
        }
      }catch(e){if(active)setError(e instanceof Error?e.message:"Data usaha gagal dimuat.");}
      finally{if(active)setLoading(false);}
    };
    supabase.auth.getSession().then(({data})=>{
      if(!active)return;
      if(!data.session){router.replace("/login?mode="+initialMode);return;}
      void load(data.session.access_token);
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      if(!session){router.replace("/login?mode="+initialMode);return;}
      void load(session.access_token);
    });
    return()=>{active=false;subscription.unsubscribe();};
  },[router]);

  const refresh=async(businessId:string|null=workspace?.business?.id??null,outletId:string|null=workspace?.outlet?.id??null)=>{
    if(!token)return;
    setError("");
    try{
      const data=await kasirApi<Workspace>("workspace",{mode,business_id:businessId,outlet_id:outletId},token);
      setWorkspace(data);
      setSettings({name:data.business?.name||"",outletName:data.outlet?.name||"",address:data.outlet?.address||"",taxRate:String(data.business?.tax_rate??0),receiptFooter:data.business?.receipt_footer||""});
    }catch(e){setError(e instanceof Error?e.message:"Data usaha gagal diperbarui.");}
  };

  const business=workspace?.business||null;
  const outlet=workspace?.outlet||null;
  const products=(workspace?.products||[]).filter(p=>p.is_active);
  const categories=workspace?.categories||[];
  const employees=(workspace?.employees||[]).filter(e=>e.is_active);
  const activeShift=(workspace?.shifts||[]).find(s=>s.status==="open")||null;
  const canManage=["owner","admin","manager"].includes(workspace?.role||"");
  const isService=SERVICE_MODES.includes(mode);
  const stockByProduct=useMemo(()=>{
    const map=new Map<string,number>();
    for(const row of workspace?.stock_movements||[])map.set(row.product_id,(map.get(row.product_id)||0)+Number(row.quantity_delta||0));
    return map;
  },[workspace]);
  const visibleProducts=useMemo(()=>products.filter(p=>{
    const categoryOk=categoryFilter==="all"||p.category_id===categoryFilter;
    const searchOk=(p.name+" "+(p.barcode||"")).toLowerCase().includes(query.toLowerCase());
    return categoryOk&&searchOk;
  }),[products,categoryFilter,query]);
  const subtotal=cart.reduce((sum,line)=>{const wholesale=line.product.price_wholesale!=null&&line.product.wholesale_min_qty!=null&&line.quantity>=Number(line.product.wholesale_min_qty);const unitPrice=wholesale?Number(line.product.price_wholesale):Number(line.product.price_retail);return sum+unitPrice*line.quantity;},0);
  const tax=Math.round(subtotal*Number(business?.tax_rate||0)/100);
  const total=subtotal+tax;
  const todayOrders=(workspace?.orders||[]).filter(o=>new Date(o.created_at).toDateString()===new Date().toDateString());
  const todayRevenue=todayOrders.reduce((sum,o)=>sum+Number(o.total||0),0);
  const categoryName=(id:string|null)=>categories.find(c=>c.id===id)?.name||"Lainnya";
  const addToCart=(product:Product)=>{
    const currentQty=cart.find(x=>x.product.id===product.id)?.quantity||0;
    if(product.track_stock&&(stockByProduct.get(product.id)||0)<currentQty+1){setError("Stok produk tidak mencukupi.");return;}
    setError("");
    setCart(old=>{const found=old.find(x=>x.product.id===product.id);return found?old.map(x=>x.product.id===product.id?{...x,quantity:x.quantity+1}:x):[...old,{product,quantity:1,employeeId:employees[0]?.id||""}]});
  };
  const changeQty=(productId:string,delta:number)=>{
    const line=cart.find(x=>x.product.id===productId);
    if(delta>0&&line?.product.track_stock&&(stockByProduct.get(productId)||0)<line.quantity+delta){setError("Stok produk tidak mencukupi.");return;}
    setCart(old=>old.flatMap(line=>line.product.id!==productId?[line]:line.quantity+delta<=0?[]:[{...line,quantity:line.quantity+delta}]));
  };
  const createBusiness=async(e:FormEvent)=>{
    e.preventDefault();if(!token)return;
    setBusy(true);setError("");setNotice("");
    try{
      const {data:{user}}=await supabase!.auth.getUser();
      const ownerDisplayName=typeof user?.user_metadata?.full_name==="string"?user.user_metadata.full_name:(user?.email?.split("@")[0]||"Pemilik");
      await kasirApi("create_business",{name:businessName,business_mode:mode,outlet_name:outletName,address:businessAddress,tax_rate:0,owner_display_name:ownerDisplayName},token);
      await refresh(null,null);setNotice("Usaha berhasil dibuat dan tersimpan di server.");
    }catch(e){setError(e instanceof Error?e.message:"Usaha gagal dibuat.");}
    finally{setBusy(false);}
  };
  const openShift=async(e:FormEvent)=>{
    e.preventDefault();if(!business||!outlet||!token)return;
    setBusy(true);setError("");
    try{await kasirApi("open_shift",{business_id:business.id,outlet_id:outlet.id,opening_cash:Math.max(0,Number(openingCash)||0)},token);await refresh();setNotice("Shift kasir berhasil dibuka.");}
    catch(e){setError(e instanceof Error?e.message:"Shift gagal dibuka.");}
    finally{setBusy(false);}
  };
  const closeShift=async(e:FormEvent)=>{
    e.preventDefault();if(!activeShift||!token)return;
    setBusy(true);setError("");
    try{await kasirApi("close_shift",{shift_id:activeShift.id,counted_cash:Math.max(0,Number(countedCash)||0),close_note:"Penutupan shift melalui KasirKita"},token);await refresh();setNotice("Shift berhasil ditutup.");}
    catch(e){setError(e instanceof Error?e.message:"Shift gagal ditutup.");}
    finally{setBusy(false);}
  };
  const saveProduct=async(e:FormEvent)=>{
    e.preventDefault();if(!business||!outlet||!token)return;
    setBusy(true);setError("");
    try{
      await kasirApi("save_product",{business_id:business.id,outlet_id:outlet.id,name:productForm.name,price_retail:Math.round(Number(productForm.price)),unit:productForm.unit||"pcs",category_id:productForm.categoryId||null,track_stock:productForm.trackStock,initial_stock:productForm.trackStock?Number(productForm.initialStock)||0:0,cost_price:Math.round(Number(productForm.costPrice)||0)},token);
      setProductForm({name:"",price:"",unit:"pcs",categoryId:"",trackStock:false,initialStock:"0",costPrice:"0"});
      setShowProductForm(false);await refresh();setNotice("Produk tersimpan di database.");
    }catch(e){setError(e instanceof Error?e.message:"Produk gagal disimpan.");}
    finally{setBusy(false);}
  };
  const checkout=async()=>{
    if(!business||!outlet||!activeShift||!token||!cart.length)return;
    if(isService&&cart.some(x=>!x.employeeId)){setError("Pilih karyawan untuk setiap layanan.");return;}
    const tendered=paymentMethod==="cash"?(Number(cashReceived)||total):total;
    if(paymentMethod==="cash"&&tendered<total){setError("Uang yang diterima kurang dari total transaksi.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      const result=await kasirApi<{order_number:string;total:number;change_amount:number;payment_status:string}>("checkout",{
        business_id:business.id,outlet_id:outlet.id,shift_id:activeShift.id,order_type:isService?"service":orderType,
        order_discount:0,notes:null,table_label:null,idempotency_key:crypto.randomUUID(),
        lines:cart.map(line=>({product_id:line.product.id,quantity:line.quantity,discount:0,employee_id:isService?line.employeeId||null:null,notes:null})),
        payments:[{method:paymentMethod,amount:total,tendered_amount:tendered}],
      },token);
      setCart([]);setCashReceived("");await refresh();
      setNotice("Transaksi "+result.order_number+" tersimpan. Total "+formatIDR(result.total)+". Kembalian "+formatIDR(result.change_amount||0)+".");
      setTab("Transaksi");
    }catch(e){setError(e instanceof Error?e.message:"Transaksi gagal disimpan.");}
    finally{setBusy(false);}
  };
  const addCustomer=async(e:FormEvent)=>{
    e.preventDefault();if(!business||!token)return;
    setBusy(true);setError("");
    try{await kasirApi("add_customer",{business_id:business.id,name:customerName,phone:customerPhone,credit_limit:0},token);setCustomerName("");setCustomerPhone("");await refresh();setNotice("Pelanggan berhasil disimpan.");}
    catch(e){setError(e instanceof Error?e.message:"Pelanggan gagal disimpan.");}
    finally{setBusy(false);}
  };
  const addEmployee=async(e:FormEvent)=>{
    e.preventDefault();if(!business||!token)return;
    setBusy(true);setError("");
    try{await kasirApi("add_employee",{business_id:business.id,name:employeeName,role_title:employeeRole,commission_rate:0,commission_type:"percentage",commission_fixed_amount:0},token);setEmployeeName("");setEmployeeRole("");await refresh();setNotice("Karyawan berhasil ditambahkan.");}
    catch(e){setError(e instanceof Error?e.message:"Karyawan gagal ditambahkan.");}
    finally{setBusy(false);}
  };
  const saveSettings=async(e:FormEvent)=>{
    e.preventDefault();if(!business||!outlet||!token)return;
    setBusy(true);setError("");
    try{await kasirApi("save_settings",{business_id:business.id,outlet_id:outlet.id,name:settings.name,outlet_name:settings.outletName,address:settings.address,tax_rate:Number(settings.taxRate)||0,receipt_footer:settings.receiptFooter},token);await refresh();setNotice("Pengaturan usaha berhasil disimpan.");}
    catch(e){setError(e instanceof Error?e.message:"Pengaturan gagal disimpan.");}
    finally{setBusy(false);}
  };
  const signOut=async()=>{await supabase?.auth.signOut();router.replace("/login?mode="+mode);};

  if(loading)return <main className="placeholder"><h2>Memuat data usaha...</h2><p>Mengambil katalog, shift, transaksi, dan data akun dari server.</p></main>;
  if(!workspace)return <main className="placeholder"><h2>Data usaha belum tersedia</h2><p>{error||"Hubungkan akun TCS Account untuk melanjutkan."}</p><button className="auth-primary" onClick={()=>router.replace("/login?mode="+mode)}>Kembali ke login</button></main>;

  if(!business)return <main className="auth-shell"><div className="auth-brand"><span className="welcome-brand"><span className="brandmark">K</span><b>KasirKita</b></span></div><section className="auth-card"><span className="eyebrow">PENYIAPAN USAHA</span><div className="selected-mode">{MODE_LABELS[mode]}</div><h1>Daftarkan usaha pertamamu.</h1><p>Data usaha disimpan langsung ke server dan terhubung dengan akun TCS Account.</p><form className="auth-form" onSubmit={createBusiness}><label>Nama usaha<input required value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Contoh: Warung Sederhana"/></label><label>Nama outlet<input required value={outletName} onChange={e=>setOutletName(e.target.value)} placeholder="Outlet utama"/></label><label>Alamat outlet<input value={businessAddress} onChange={e=>setBusinessAddress(e.target.value)} placeholder="Alamat usaha"/></label>{error&&<div className="auth-error">{error}</div>}<button className="auth-primary" disabled={busy}>{busy?"Menyimpan...":"Simpan usaha"}</button></form></section></main>;

  const nav=["Kasir","Transaksi","Produk & Stok","Pelanggan","Karyawan","Shift & Kas","Laporan","Pengaturan"];
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brandmark">K</span><div><b>KasirKita</b><small>Point of Sale</small></div></div>
      <div className="business-switch"><small>USAHA AKTIF</small>{workspace.businesses.length>1?<select className="payment" value={business.id} onChange={e=>void refresh(e.target.value,null)}>{workspace.businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>:<b>{business.name}</b>}{workspace.outlets.length>1?<select className="payment" value={outlet?.id||""} onChange={e=>void refresh(business.id,e.target.value)}>{workspace.outlets.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>:<span>{outlet?.name||"Outlet"}</span>}</div>
      <nav>{nav.map(x=><button key={x} className={tab===x?"nav active":"nav"} onClick={()=>setTab(x)}>{x}</button>)}</nav>
      <div className="profile"><div className="avatar">{(business.name||"K").slice(0,1).toUpperCase()}</div><div><b>{workspace.role||"Anggota"}</b><small>{MODE_LABELS[mode]}</small></div><button className="clear" onClick={signOut}>Keluar</button></div>
    </aside>
    <section className="content">
      <header className="topbar"><div><small>{business.name} · {outlet?.name}</small><h1>{tab}</h1></div><div className="top-actions"><span className={activeShift?"online":"offline"}><i/> {activeShift?"Shift terbuka":"Shift tertutup"}</span><button className="iconbtn" onClick={()=>void refresh()}>↻</button></div></header>
      {error&&<div className="auth-error" style={{marginBottom:14}}>{error}</div>}
      {notice&&<div className="auth-success" style={{marginBottom:14}}>{notice}</div>}
      {!activeShift&&<section className="notice-panel"><div><b>Shift kasir belum dibuka</b><p>Buka shift sebelum menerima transaksi.</p></div><form onSubmit={openShift} className="inline-form"><label>Kas awal<input type="number" min="0" value={openingCash} onChange={e=>setOpeningCash(e.target.value)}/></label><button className="auth-primary" disabled={busy}>Buka shift</button></form></section>}

      {tab==="Kasir"&&<div className="workspace">
        <section className="catalog">
          <div className="catalog-head"><div><h2>Katalog produk</h2><p>{products.length} produk aktif dari database usaha</p></div>{canManage&&<button className="outline" onClick={()=>setShowProductForm(v=>!v)}>＋ Produk</button>}</div>
          <input className="search" placeholder="Cari nama produk atau barcode..." value={query} onChange={e=>setQuery(e.target.value)}/>
          <div className="chips"><button className={categoryFilter==="all"?"chip selected":"chip"} onClick={()=>setCategoryFilter("all")}>Semua</button>{categories.map(c=><button key={c.id} className={categoryFilter===c.id?"chip selected":"chip"} onClick={()=>setCategoryFilter(c.id)}>{c.name}</button>)}</div>
          {products.length===0?<div className="empty"><b>Belum ada produk</b><small>Tambahkan produk pertama agar katalog kasir dapat digunakan.</small></div>:<div className="product-grid">{visibleProducts.map(p=><button className="product" key={p.id} onClick={()=>addToCart(p)}><span className="product-icon">{categoryName(p.category_id)}</span><b>{p.name}</b><small>{p.unit} · {p.track_stock?"Stok "+(stockByProduct.get(p.id)||0):"Tanpa pelacakan stok"}</small><strong>{formatIDR(Number(p.price_retail))}</strong></button>)}</div>}
          {showProductForm&&<form className="data-form" onSubmit={saveProduct}><h3>Tambah produk</h3><div className="form-grid"><label>Nama produk<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})}/></label><label>Harga jual<input required type="number" min="1" value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})}/></label><label>Satuan<input value={productForm.unit} onChange={e=>setProductForm({...productForm,unit:e.target.value})}/></label><label>Kategori<select value={productForm.categoryId} onChange={e=>setProductForm({...productForm,categoryId:e.target.value})}><option value="">Tanpa kategori</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Harga modal<input type="number" min="0" value={productForm.costPrice} onChange={e=>setProductForm({...productForm,costPrice:e.target.value})}/></label><label className="check-field"><input type="checkbox" checked={productForm.trackStock} onChange={e=>setProductForm({...productForm,trackStock:e.target.checked})}/> Lacak stok</label>{productForm.trackStock&&<label>Stok awal<input type="number" min="0" value={productForm.initialStock} onChange={e=>setProductForm({...productForm,initialStock:e.target.value})}/></label>}</div><div className="form-actions"><button type="button" className="outline" onClick={()=>setShowProductForm(false)}>Batal</button><button className="auth-primary" disabled={busy}>Simpan produk</button></div></form>}
        </section>
        <aside className="order">
          <div className="order-title"><div><h2>Pesanan baru</h2><p>{activeShift?"Tersimpan ke database saat checkout":"Buka shift untuk mulai"}</p></div><button className="clear" onClick={()=>setCart([])}>Kosongkan</button></div>
          {!isService&&<><label className="field-label">Tipe pesanan</label><div className="segmented">{[["walk_in","Langsung"],["dine_in","Makan di tempat"],["takeaway","Bungkus"]].map(([value,label])=><button key={value} className={orderType===value?"selected":""} onClick={()=>setOrderType(value)}>{label}</button>)}</div></>}
          {isService&&<div className="service-note">Mode layanan · pilih karyawan pada setiap item.</div>}
          <div className="cart-list">{cart.length===0?<div className="empty"><span>🛒</span><b>Belum ada item</b><small>Pilih produk dari katalog server</small></div>:cart.map(line=><div className="cart-row" key={line.product.id}><div><b>{line.product.name}</b><small>{formatIDR((line.product.price_wholesale!=null&&line.product.wholesale_min_qty!=null&&line.quantity>=Number(line.product.wholesale_min_qty)?Number(line.product.price_wholesale):Number(line.product.price_retail)))} × {line.quantity}</small>{isService&&<select className="payment" value={line.employeeId} onChange={e=>setCart(old=>old.map(x=>x.product.id===line.product.id?{...x,employeeId:e.target.value}:x))}><option value="">Pilih karyawan</option>{employees.map(emp=><option key={emp.id} value={emp.id}>{emp.name}</option>)}</select>}</div><div className="qty"><button onClick={()=>changeQty(line.product.id,-1)}>−</button><b>{line.quantity}</b><button onClick={()=>changeQty(line.product.id,1)}>＋</button></div></div>)}</div>
          <div className="summary"><div><span>Subtotal</span><b>{formatIDR(subtotal)}</b></div>{tax>0&&<div><span>Pajak</span><b>{formatIDR(tax)}</b></div>}<div className="grand"><span>Total</span><strong>{formatIDR(total)}</strong></div></div>
          <label className="field-label">Metode pembayaran</label><select className="payment" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="cash">Tunai</option><option value="bank_transfer">Transfer bank</option><option value="qris">QRIS</option><option value="debit_card">Kartu debit</option><option value="credit_card">Kartu kredit</option><option value="other">Lainnya</option></select>
          {paymentMethod==="cash"&&<label className="field-label">Uang diterima<input className="payment" type="number" min={total} value={cashReceived} onChange={e=>setCashReceived(e.target.value)} placeholder={String(total)}/></label>}
          <button className="checkout" disabled={!cart.length||!activeShift||busy} onClick={()=>void checkout()}>{busy?"Menyimpan transaksi...":"Selesaikan transaksi"} <span>{formatIDR(total)}</span></button>
        </aside>
      </div>}

      {tab==="Transaksi"&&<section className="data-panel"><div className="catalog-head"><div><h2>Transaksi terbaru</h2><p>{workspace.orders.length} transaksi terakhir dari database</p></div><button className="outline" onClick={()=>void refresh()}>Muat ulang</button></div>{workspace.orders.length===0?<div className="empty"><b>Belum ada transaksi</b><small>Transaksi yang berhasil disimpan akan muncul di sini.</small></div>:<div className="table-wrap"><table><thead><tr><th>Nomor</th><th>Waktu</th><th>Tipe</th><th>Total</th><th>Dibayar</th><th>Status</th></tr></thead><tbody>{workspace.orders.map(o=><tr key={o.id}><td>{o.order_number}</td><td>{new Date(o.created_at).toLocaleString("id-ID")}</td><td>{o.order_type}</td><td>{formatIDR(Number(o.total))}</td><td>{formatIDR(Number(o.paid_amount))}</td><td>{o.payment_status}</td></tr>)}</tbody></table></div>}</section>}

      {tab==="Produk & Stok"&&<section className="data-panel"><div className="catalog-head"><div><h2>Produk dan stok</h2><p>Data produk langsung dari database usaha.</p></div>{canManage&&<button className="outline" onClick={()=>{setTab("Kasir");setShowProductForm(true);}}>＋ Tambah produk</button>}</div><div className="table-wrap"><table><thead><tr><th>Produk</th><th>Kategori</th><th>Harga jual</th><th>Satuan</th><th>Stok</th><th>Status</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.name}</td><td>{categoryName(p.category_id)}</td><td>{formatIDR(Number(p.price_retail))}</td><td>{p.unit}</td><td>{p.track_stock?stockByProduct.get(p.id)||0:"Tidak dilacak"}</td><td>{p.is_active?"Aktif":"Arsip"}</td></tr>)}</tbody></table></div></section>}

      {tab==="Pelanggan"&&<section className="data-panel"><h2>Pelanggan</h2><form className="inline-form" onSubmit={addCustomer}><label>Nama pelanggan<input required value={customerName} onChange={e=>setCustomerName(e.target.value)}/></label><label>Nomor telepon<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)}/></label><button className="auth-primary" disabled={busy}>Tambah pelanggan</button></form><div className="table-wrap"><table><thead><tr><th>Nama</th><th>Telepon</th><th>Batas kredit</th></tr></thead><tbody>{workspace.customers.map(c=><tr key={c.id}><td>{c.name}</td><td>{c.phone||"—"}</td><td>{formatIDR(Number(c.credit_limit||0))}</td></tr>)}</tbody></table></div></section>}

      {tab==="Karyawan"&&<section className="data-panel"><h2>Karyawan</h2>{canManage&&<form className="inline-form" onSubmit={addEmployee}><label>Nama karyawan<input required value={employeeName} onChange={e=>setEmployeeName(e.target.value)}/></label><label>Jabatan<input value={employeeRole} onChange={e=>setEmployeeRole(e.target.value)}/></label><button className="auth-primary" disabled={busy}>Tambah karyawan</button></form>}<div className="table-wrap"><table><thead><tr><th>Nama</th><th>Jabatan</th><th>Komisi</th><th>Status</th></tr></thead><tbody>{workspace.employees.map(e=><tr key={e.id}><td>{e.name}</td><td>{e.role_title||"—"}</td><td>{Number(e.commission_rate||0)}%</td><td>{e.is_active?"Aktif":"Nonaktif"}</td></tr>)}</tbody></table></div></section>}

      {tab==="Shift & Kas"&&<section className="data-panel"><h2>Shift dan kas</h2>{activeShift?<><p>Shift dibuka {new Date(activeShift.opened_at).toLocaleString("id-ID")} · Kas awal {formatIDR(Number(activeShift.opening_cash))}</p><form className="inline-form" onSubmit={closeShift}><label>Kas fisik saat tutup<input type="number" min="0" value={countedCash} onChange={e=>setCountedCash(e.target.value)}/></label><button className="auth-primary" disabled={busy}>Tutup shift</button></form></>:<p>Tidak ada shift yang sedang terbuka.</p>}<h3>Riwayat shift</h3><div className="table-wrap"><table><thead><tr><th>Dibuka</th><th>Status</th><th>Kas awal</th><th>Ditutup</th></tr></thead><tbody>{workspace.shifts.map(s=><tr key={s.id}><td>{new Date(s.opened_at).toLocaleString("id-ID")}</td><td>{s.status}</td><td>{formatIDR(Number(s.opening_cash))}</td><td>{s.closed_at?new Date(s.closed_at).toLocaleString("id-ID"):"—"}</td></tr>)}</tbody></table></div></section>}

      {tab==="Laporan"&&<section className="data-panel"><h2>Ringkasan penjualan</h2><div className="stats-grid"><div><small>Transaksi hari ini</small><b>{todayOrders.length}</b></div><div><small>Omzet hari ini</small><b>{formatIDR(todayRevenue)}</b></div><div><small>Produk aktif</small><b>{products.length}</b></div><div><small>Pelanggan</small><b>{workspace.customers.length}</b></div></div><h3>Transaksi terbaru</h3><div className="table-wrap"><table><thead><tr><th>Nomor</th><th>Waktu</th><th>Total</th><th>Status</th></tr></thead><tbody>{workspace.orders.slice(0,10).map(o=><tr key={o.id}><td>{o.order_number}</td><td>{new Date(o.created_at).toLocaleString("id-ID")}</td><td>{formatIDR(Number(o.total))}</td><td>{o.payment_status}</td></tr>)}</tbody></table></div></section>}

      {tab==="Pengaturan"&&<section className="data-panel"><h2>Pengaturan usaha</h2>{workspace.role==="owner"?<form className="data-form" onSubmit={saveSettings}><div className="form-grid"><label>Nama usaha<input required value={settings.name} onChange={e=>setSettings({...settings,name:e.target.value})}/></label><label>Nama outlet<input required value={settings.outletName} onChange={e=>setSettings({...settings,outletName:e.target.value})}/></label><label>Alamat outlet<input value={settings.address} onChange={e=>setSettings({...settings,address:e.target.value})}/></label><label>Pajak (%)<input type="number" min="0" max="100" value={settings.taxRate} onChange={e=>setSettings({...settings,taxRate:e.target.value})}/></label><label>Catatan struk<input value={settings.receiptFooter} onChange={e=>setSettings({...settings,receiptFooter:e.target.value})}/></label></div><button className="auth-primary" disabled={busy}>Simpan pengaturan</button></form>:<p>Pengaturan usaha hanya dapat diubah oleh pemilik usaha.</p>}</section>}
      <footer>KasirKita <span>•</span> Data usaha dan transaksi tersimpan langsung ke server</footer>
    </section>
  </main>;
}
