"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { tcsAccountSupabase } from "@/lib/tcs-account";
import { supabase } from "@/lib/supabase";
import { formatIDR } from "@/lib/money";
import { BUSINESS_MODE_LABELS, isFoodBusinessMode, normalizeBusinessMode, type BusinessMode } from "@/lib/business-modes";

type Row = Record<string, any>;
type CartLine = { product: Row; quantity: number; discount: number; employeeId: string; notes: string; vehicleType: string; vehiclePlate: string };
const PAYMENT_METHODS = [{id:"cash",label:"Tunai"},{id:"bank_transfer",label:"Transfer bank"},{id:"qris",label:"QRIS"},{id:"debit_card",label:"Kartu debit"},{id:"credit_card",label:"Kartu kredit"},{id:"other",label:"Lainnya"},{id:"credit",label:"Piutang"}];
const money = (value: string | number) => Math.max(0, Math.round(Number(value) || 0));
const today = () => new Date().toLocaleDateString("en-CA");
const errText = (error: any) => error?.message || "Permintaan gagal. Periksa koneksi dan hak akses akun.";

export default function Kasir() {
  const router = useRouter();
  const [mode,setMode] = useState<BusinessMode>("warteg");
  const [authorized,setAuthorized] = useState(false);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [accountName,setAccountName] = useState("TCS Account");
  const [accountUsername,setAccountUsername] = useState("");
  const [role,setRole] = useState("cashier");
  const [tab,setTab] = useState("Kasir");
  const [businesses,setBusinesses] = useState<Row[]>([]);
  const [showBusinessSetup,setShowBusinessSetup] = useState(false);
  const [business,setBusiness] = useState<Row|null>(null);
  const [outlets,setOutlets] = useState<Row[]>([]);
  const [outlet,setOutlet] = useState<Row|null>(null);
  const [products,setProducts] = useState<Row[]>([]);
  const [categories,setCategories] = useState<Row[]>([]);
  const [customers,setCustomers] = useState<Row[]>([]);
  const [employees,setEmployees] = useState<Row[]>([]);
  const [orders,setOrders] = useState<Row[]>([]);
  const [orderItems,setOrderItems] = useState<Row[]>([]);
  const [payments,setPayments] = useState<Row[]>([]);
  const [refunds,setRefunds] = useState<Row[]>([]);
  const [receivables,setReceivables] = useState<Row[]>([]);
  const [shifts,setShifts] = useState<Row[]>([]);
  const [cashMovements,setCashMovements] = useState<Row[]>([]);
  const [expenses,setExpenses] = useState<Row[]>([]);
  const [stockMovements,setStockMovements] = useState<Row[]>([]);
  const [tickets,setTickets] = useState<Row[]>([]);
  const [ticketItems,setTicketItems] = useState<Row[]>([]);
  const [serviceQueue,setServiceQueue] = useState<Row[]>([]);
  const [query,setQuery] = useState("");
  const [categoryFilter,setCategoryFilter] = useState("all");
  const [cart,setCart] = useState<CartLine[]>([]);
  const [orderType,setOrderType] = useState("walk_in");
  const [customerId,setCustomerId] = useState("");
  const [paymentMethod,setPaymentMethod] = useState("cash");
  const [paymentAmount,setPaymentAmount] = useState("");
  const [cashTendered,setCashTendered] = useState("");
  const [orderDiscount,setOrderDiscount] = useState("0");
  const [orderNotes,setOrderNotes] = useState("");
  const [tableLabel,setTableLabel] = useState("");
  const [dueAt,setDueAt] = useState("");
  const [lastReceipt,setLastReceipt] = useState<Row|null>(null);
  const [selectedOrder,setSelectedOrder] = useState<Row|null>(null);
  const [refundAmount,setRefundAmount] = useState("");
  const [refundMethod,setRefundMethod] = useState("cash");
  const [refundReason,setRefundReason] = useState("");
  const [refundRestock,setRefundRestock] = useState(false);
  const [businessForm,setBusinessForm] = useState({name:"",outlet:"Outlet utama",address:"",tax:"0"});
  const [outletForm,setOutletForm] = useState({name:"Outlet utama",address:""});
  const [productForm,setProductForm] = useState({id:"",name:"",category_id:"",sku:"",barcode:"",unit:"pcs",price_retail:"",price_wholesale:"",wholesale_min_qty:"",cost_price:"0",track_stock:true,allow_fractional:false,quantity_precision:"0",service_duration_minutes:"",initial_stock:"0",low_stock_threshold:"0"});
  const [categoryForm,setCategoryForm] = useState({name:"",kind:"product"});
  const [customerForm,setCustomerForm] = useState({name:"",phone:"",credit_limit:"0"});
  const [employeeForm,setEmployeeForm] = useState({name:"",role_title:"",commission_rate:"0",commission_type:"percentage",commission_fixed_amount:"0"});
  const [stockForm,setStockForm] = useState({product_id:"",quantity_delta:"",reason:"Penyesuaian stok"});
  const [cashForm,setCashForm] = useState({movement_type:"cash_in",amount:"",reason:""});
  const [expenseForm,setExpenseForm] = useState({category:"Operasional",description:"",amount:"",payment_method:"cash"});
  const [closeCash,setCloseCash] = useState("");
  const [closeNote,setCloseNote] = useState("");
  const [receivableForm,setReceivableForm] = useState({id:"",amount:"",method:"cash",notes:""});
  const [settingsForm,setSettingsForm] = useState({name:"",tax_rate:"0",receipt_footer:"",outlet_name:"",address:""});
  const activeShift = shifts.find((item)=>item.status==="open") || null;
  const foodMode = isFoodBusinessMode(mode);
  const serviceMode = ["barber","salon","steam_cuci_mobil_motor","petshop","agen"].includes(mode);
  const canManage = ["owner","admin","manager"].includes(role);
  const modeLabel = BUSINESS_MODE_LABELS[mode];

  const loadWorkspace = useCallback(async (businessId?:string,outletId?:string) => {
    if (!supabase) { setError("Koneksi database KasirKita belum dikonfigurasi."); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const businessResult = await supabase!.from("kk_businesses").select("*").eq("business_mode",mode).order("created_at",{ascending:true});
      if (businessResult.error) throw businessResult.error;
      const businessRows = businessResult.data || [];
      setBusinesses(businessRows);
      const selectedBusiness = businessRows.find((item:any)=>item.id===businessId) || businessRows[0] || null;
      if (!selectedBusiness) { setBusiness(null); setOutlet(null); setOutlets([]); setShowBusinessSetup(true); setLoading(false); return; }
      setShowBusinessSetup(false);
      setBusiness(selectedBusiness);
      const outletResult = await supabase!.from("kk_outlets").select("*").eq("business_id",selectedBusiness.id).eq("is_active",true).order("created_at",{ascending:true});
      if (outletResult.error) throw outletResult.error;
      const outletRows = outletResult.data || [];
      setOutlets(outletRows);
      const selectedOutlet = outletRows.find((item:any)=>item.id===outletId) || outletRows[0] || null;
      if (!selectedOutlet) { setOutlet(null); setLoading(false); return; }
      setOutlet(selectedOutlet);
      const user = await tcsAccountSupabase?.auth.getUser();
      const userId = user?.data.user?.id;
      if (userId) {
        const member = await supabase!.from("kk_memberships").select("role").eq("business_id",selectedBusiness.id).eq("user_id",userId).maybeSingle();
        if (member.error) throw member.error;
        setRole(member.data?.role || "cashier");
      }
      const results = await Promise.all([
        supabase!.from("kk_products").select("*").eq("business_id",selectedBusiness.id).order("name"),
        supabase!.from("kk_categories").select("*").eq("business_id",selectedBusiness.id).order("name"),
        supabase!.from("kk_customers").select("*").eq("business_id",selectedBusiness.id).order("name"),
        supabase!.from("kk_employees").select("*").eq("business_id",selectedBusiness.id).order("name"),
        supabase!.from("kk_orders").select("*").eq("business_id",selectedBusiness.id).order("created_at",{ascending:false}).limit(150),
        supabase!.from("kk_order_items").select("*").eq("business_id",selectedBusiness.id).limit(5000),
        supabase!.from("kk_payments").select("*").eq("business_id",selectedBusiness.id).order("created_at",{ascending:false}).limit(2000),
        supabase!.from("kk_refunds").select("*").eq("business_id",selectedBusiness.id).order("created_at",{ascending:false}).limit(500),
        supabase!.from("kk_receivables").select("*").eq("business_id",selectedBusiness.id).order("created_at",{ascending:false}).limit(500),
        supabase!.from("kk_shifts").select("*").eq("business_id",selectedBusiness.id).eq("outlet_id",selectedOutlet.id).order("opened_at",{ascending:false}).limit(30),
        supabase!.from("kk_cash_movements").select("*").eq("business_id",selectedBusiness.id).order("created_at",{ascending:false}).limit(500),
        supabase!.from("kk_expenses").select("*").eq("business_id",selectedBusiness.id).order("created_at",{ascending:false}).limit(500),
        supabase!.from("kk_stock_movements").select("product_id,quantity_delta,outlet_id").eq("business_id",selectedBusiness.id).eq("outlet_id",selectedOutlet.id).limit(5000),
        supabase!.from("kk_kitchen_tickets").select("*").eq("business_id",selectedBusiness.id).in("status",["queued","preparing","ready"]).order("created_at"),
        supabase!.from("kk_service_queue").select("*").eq("business_id",selectedBusiness.id).eq("outlet_id",selectedOutlet.id).in("status",["waiting","in_progress"]).order("created_at"),
      ]);
      const failed = results.find((result:any)=>result.error);
      if (failed?.error) throw failed.error;
      setProducts(results[0].data||[]); setCategories(results[1].data||[]); setCustomers(results[2].data||[]);
      setEmployees(results[3].data||[]); setOrders(results[4].data||[]); setOrderItems(results[5].data||[]);
      setPayments(results[6].data||[]); setRefunds(results[7].data||[]); setReceivables(results[8].data||[]);
      setShifts(results[9].data||[]); setCashMovements(results[10].data||[]); setExpenses(results[11].data||[]);
      setStockMovements(results[12].data||[]); setTickets(results[13].data||[]); setServiceQueue(results[14].data||[]);
      const ticketIds=(results[13].data||[]).map((item:any)=>item.id);
      if(ticketIds.length){
        const ticketLineResult=await supabase!.from("kk_kitchen_ticket_items").select("*").eq("business_id",selectedBusiness.id).in("ticket_id",ticketIds);
        if(ticketLineResult.error) throw ticketLineResult.error;
        setTicketItems(ticketLineResult.data||[]);
      } else setTicketItems([]);
      setSettingsForm({name:selectedBusiness.name,tax_rate:String(selectedBusiness.tax_rate||0),receipt_footer:selectedBusiness.receipt_footer||"",outlet_name:selectedOutlet.name,address:selectedOutlet.address||""});
      setLoading(false);
    } catch (e) { setError(errText(e)); setLoading(false); }
  },[mode]);

  useEffect(()=>{
    let alive=true;
    const init=async()=>{
      const selectedMode=normalizeBusinessMode(new URLSearchParams(window.location.search).get("mode"));
      setMode(selectedMode);
      if(!tcsAccountSupabase){router.replace("/login?mode="+selectedMode);return;}
      const {data,error:sessionError}=await tcsAccountSupabase.auth.getSession();
      if(sessionError||!data.session){router.replace("/login?mode="+selectedMode);return;}
      const profile=await tcsAccountSupabase.from("tcs_profiles").select("display_name,username").eq("user_id",data.session.user.id).maybeSingle();
      if(profile.data){setAccountName(profile.data.display_name||profile.data.username||"TCS Account");setAccountUsername(profile.data.username||"");}
      const sync=await fetch("/api/tcs-account/sync",{method:"POST"});
      if(!sync.ok) throw new Error("Sinkronisasi identitas TCS Account gagal. Silakan masuk ulang.");
      if(alive) setAuthorized(true);
    };
    void init().catch((e)=>{if(alive){setError(errText(e));setLoading(false);}});
    const subscription=tcsAccountSupabase?.auth.onAuthStateChange((_event,session)=>{
      if(!session) router.replace("/login?mode="+mode);
    }).data.subscription;
    return ()=>{alive=false;subscription?.unsubscribe();};
  },[router]);
  useEffect(()=>{if(authorized) void loadWorkspace();},[authorized,mode,loadWorkspace]);

  const stockByProduct=useMemo(()=>{
    const map:Record<string,number>={};
    stockMovements.forEach((item)=>{map[item.product_id]=(map[item.product_id]||0)+Number(item.quantity_delta||0);});
    return map;
  },[stockMovements]);
  const filteredProducts=products.filter((product)=>product.is_active&&(product.name+" "+(product.sku||"")+" "+(product.barcode||"")).toLowerCase().includes(query.toLowerCase())&&(categoryFilter==="all"||product.category_id===categoryFilter));
  const categoryMap=useMemo(()=>Object.fromEntries(categories.map((item)=>[item.id,item])),[categories]);
  const subtotal=cart.reduce((sum,line)=>sum+Math.round((Number(line.product.price_wholesale)&&Number(line.product.wholesale_min_qty)&&line.quantity>=Number(line.product.wholesale_min_qty)?Number(line.product.price_wholesale):Number(line.product.price_retail))*line.quantity),0);
  const lineDiscount=cart.reduce((sum,line)=>sum+line.discount,0);
  const discount=money(orderDiscount);
  const taxable=Math.max(0,subtotal-lineDiscount-discount);
  const tax=Math.round(taxable*Number(business?.tax_rate||0)/100);
  const total=taxable+tax;
  const amountPaid=paymentMethod==="credit"?0:paymentAmount.trim()===""?total:Math.min(total,money(paymentAmount));
  const todayOrders=orders.filter((item)=>new Date(item.created_at).toLocaleDateString("en-CA")===today()&&item.status==="completed");
  const todaySales=todayOrders.reduce((sum,item)=>sum+Number(item.total||0)-Number(item.refund_total||0),0);
  const todayLines=orderItems.filter((line)=>todayOrders.some((order)=>order.id===line.order_id));
  const todayCost=todayLines.reduce((sum,line)=>sum+Number(line.cost_price_snapshot||0)*Number(line.quantity||0),0);
  const todayCommission=todayLines.reduce((sum,line)=>sum+Number(line.commission_amount||0),0);
  const todayProfit=todaySales-todayCost-todayCommission;
  const outstanding=receivables.filter((item)=>["open","partial"].includes(item.status)).reduce((sum,item)=>sum+Number(item.original_amount)-Number(item.paid_amount),0);

  async function runAction(action:()=>Promise<void>){setBusy(true);setError("");setNotice("");try{await action();}catch(e){setError(errText(e));}finally{setBusy(false);}}
  async function createBusiness(e:FormEvent){e.preventDefault();if(!supabase)return;await runAction(async()=>{
    const {data,error}=await supabase!.rpc("kk_create_business",{p_name:businessForm.name,p_business_mode:mode,p_outlet_name:businessForm.outlet,p_address:businessForm.address||null,p_tax_rate:Number(businessForm.tax)||0,p_owner_display_name:accountName});
    if(error)throw error;setNotice("Usaha berhasil dibuat.");await loadWorkspace(data.business_id,data.outlet_id);
  });}
  async function createOutlet(e:FormEvent){e.preventDefault();if(!supabase||!business)return;await runAction(async()=>{
    const {data,error}=await supabase!.from("kk_outlets").insert({business_id:business!.id,name:outletForm.name,address:outletForm.address||null,is_active:true}).select().single();
    if(error)throw error;await loadWorkspace(business!.id,data.id);
  });}
  function addToCart(product:Row){setCart((old)=>{const found=old.find((line)=>line.product.id===product.id);return found?old.map((line)=>line.product.id===product.id?{...line,quantity:line.quantity+1}:line):[...old,{product,quantity:1,discount:0,employeeId:"",notes:"",vehicleType:"motor",vehiclePlate:""}];});}
  function changeCart(index:number,patch:Partial<CartLine>){setCart((old)=>old.map((line,i)=>i===index?{...line,...patch}:line));}
  async function checkout(){if(!supabase||!business||!outlet||!activeShift||!cart.length)return;await runAction(async()=>{
    if(paymentMethod!=="credit"&&total>0&&amountPaid<=0)throw new Error("Gunakan metode Piutang jika tidak ada pembayaran yang diterima.");
    if(amountPaid<total&&!customerId)throw new Error("Pilih pelanggan untuk transaksi yang belum dibayar penuh.");
    if(serviceMode&&cart.some(line=>categoryMap[line.product.category_id]?.kind==="service"&&!line.employeeId))throw new Error("Pilih karyawan untuk setiap layanan.");
    const tendered=paymentMethod==="cash"?(cashTendered.trim()===""?amountPaid:money(cashTendered)):amountPaid;
    if(tendered<amountPaid)throw new Error("Uang tunai diterima tidak boleh kurang dari jumlah pembayaran.");
    const paymentsPayload=amountPaid>0?[{method:paymentMethod,amount:amountPaid,tendered_amount:tendered}]:[];
    const {data,error}=await supabase!.rpc("kk_checkout",{
      p_business_id:business!.id,p_outlet_id:outlet!.id,p_shift_id:activeShift!.id,p_customer_id:customerId||null,
      p_order_type:orderType,p_order_discount:discount,p_notes:orderNotes||null,p_table_label:tableLabel||null,
      p_due_at:dueAt||null,p_idempotency_key:crypto.randomUUID(),
      p_lines:cart.map((line)=>({product_id:line.product.id,quantity:line.quantity,discount:line.discount,employee_id:line.employeeId||null,notes:line.notes||null,vehicle_type:line.vehicleType||null,vehicle_plate:line.vehiclePlate||null})),
      p_payments:paymentsPayload
    });
    if(error)throw error;
    setLastReceipt(data);setCart([]);setCustomerId("");setPaymentAmount("");setCashTendered("");setOrderDiscount("0");setOrderNotes("");setTableLabel("");setNotice("Transaksi "+data.order_number+" berhasil disimpan.");
    await loadWorkspace(business!.id,outlet!.id);
  });}
  async function saveProduct(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{
    const payload={business_id:business!.id,name:productForm.name.trim(),category_id:productForm.category_id||null,sku:productForm.sku||null,barcode:productForm.barcode||null,unit:productForm.unit,price_retail:money(productForm.price_retail),price_wholesale:productForm.price_wholesale?money(productForm.price_wholesale):null,wholesale_min_qty:productForm.wholesale_min_qty?Number(productForm.wholesale_min_qty):null,cost_price:money(productForm.cost_price),low_stock_threshold:Number(productForm.low_stock_threshold)||0,track_stock:productForm.track_stock,allow_fractional:productForm.allow_fractional,quantity_precision:Number(productForm.quantity_precision),service_duration_minutes:productForm.service_duration_minutes?Number(productForm.service_duration_minutes):null,is_active:true};
    if(!payload.name||payload.price_retail<=0)throw new Error("Nama dan harga jual wajib diisi.");
    if(serviceMode&&(!payload.category_id||categoryMap[payload.category_id]?.kind!=="service"))throw new Error("Pilih kategori layanan untuk usaha jasa.");
    let saved:any;
    if(productForm.id){const r=await supabase!.from("kk_products").update(payload).eq("id",productForm.id).select().single();if(r.error)throw r.error;saved=r.data;}
    else{const r=await supabase!.from("kk_products").insert(payload).select().single();if(r.error)throw r.error;saved=r.data;
      if(payload.track_stock&&money(productForm.initial_stock)>0){const stock=await supabase!.rpc("kk_record_stock_adjustment",{p_business_id:business!.id,p_outlet_id:outlet!.id,p_product_id:saved.id,p_quantity_delta:Number(productForm.initial_stock),p_reason:"Stok awal produk"});if(stock.error)throw stock.error;}
    }
    setProductForm({id:"",name:"",category_id:"",sku:"",barcode:"",unit:"pcs",price_retail:"",price_wholesale:"",wholesale_min_qty:"",cost_price:"0",track_stock:true,allow_fractional:false,quantity_precision:"0",service_duration_minutes:"",initial_stock:"0",low_stock_threshold:"0"});
    setNotice("Data produk tersimpan.");await loadWorkspace(business!.id,outlet!.id);
  });}
  async function archiveProduct(id:string){if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.from("kk_products").update({is_active:false}).eq("id",id);if(error)throw error;await loadWorkspace(business!.id,outlet!.id);});}
  async function addCategory(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.from("kk_categories").insert({business_id:business!.id,name:categoryForm.name.trim(),kind:categoryForm.kind});if(error)throw error;setCategoryForm({name:"",kind:"product"});await loadWorkspace(business!.id,outlet!.id);});}
  async function adjustStock(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_record_stock_adjustment",{p_business_id:business!.id,p_outlet_id:outlet!.id,p_product_id:stockForm.product_id,p_quantity_delta:Number(stockForm.quantity_delta),p_reason:stockForm.reason});if(error)throw error;setStockForm({product_id:"",quantity_delta:"",reason:"Penyesuaian stok"});await loadWorkspace(business!.id,outlet!.id);});}
  async function addCustomer(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.from("kk_customers").insert({business_id:business!.id,name:customerForm.name.trim(),phone:customerForm.phone||null,credit_limit:money(customerForm.credit_limit)});if(error)throw error;setCustomerForm({name:"",phone:"",credit_limit:"0"});await loadWorkspace(business!.id,outlet!.id);});}
  async function addEmployee(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.from("kk_employees").insert({business_id:business!.id,name:employeeForm.name.trim(),role_title:employeeForm.role_title||null,commission_rate:Number(employeeForm.commission_rate)||0,commission_type:employeeForm.commission_type,commission_fixed_amount:money(employeeForm.commission_fixed_amount),is_active:true});if(error)throw error;setEmployeeForm({name:"",role_title:"",commission_rate:"0",commission_type:"percentage",commission_fixed_amount:"0"});await loadWorkspace(business!.id,outlet!.id);});}
  async function openShift(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_open_shift",{p_business_id:business!.id,p_outlet_id:outlet!.id,p_opening_cash:money(closeCash)});if(error)throw error;setCloseCash("");await loadWorkspace(business!.id,outlet!.id);});}
  async function closeShift(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet||!activeShift)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_close_shift",{p_shift_id:activeShift!.id,p_counted_cash:money(closeCash),p_close_note:closeNote||null});if(error)throw error;setCloseCash("");setCloseNote("");await loadWorkspace(business!.id,outlet!.id);});}
  async function addCashMovement(e:FormEvent){e.preventDefault();if(!supabase||!activeShift||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_add_cash_movement",{p_shift_id:activeShift!.id,p_movement_type:cashForm.movement_type,p_amount:money(cashForm.amount),p_reason:cashForm.reason});if(error)throw error;setCashForm({movement_type:"cash_in",amount:"",reason:""});await loadWorkspace(business!.id,outlet!.id);});}
  async function addExpense(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_add_expense",{p_business_id:business!.id,p_outlet_id:outlet!.id,p_shift_id:activeShift?.id||null,p_category:expenseForm.category,p_description:expenseForm.description,p_amount:money(expenseForm.amount),p_payment_method:expenseForm.payment_method});if(error)throw error;setExpenseForm({category:"Operasional",description:"",amount:"",payment_method:"cash"});await loadWorkspace(business!.id,outlet!.id);});}
  async function collectReceivable(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet||!activeShift||!receivableForm.id)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_receive_receivable_payment",{p_receivable_id:receivableForm.id,p_shift_id:activeShift!.id,p_amount:money(receivableForm.amount),p_payment_method:receivableForm.method,p_notes:receivableForm.notes||null});if(error)throw error;setReceivableForm({id:"",amount:"",method:"cash",notes:""});await loadWorkspace(business!.id,outlet!.id);});}
  async function refundOrder(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet||!activeShift||!selectedOrder)return;await runAction(async()=>{if(refundRestock&&(money(refundAmount)!==Number(selectedOrder!.total)||Number(selectedOrder!.refund_total)>0))throw new Error("Pengembalian stok hanya tersedia untuk refund penuh pertama.");const {error}=await supabase!.rpc("kk_refund_order",{p_order_id:selectedOrder!.id,p_shift_id:activeShift!.id,p_amount:money(refundAmount),p_refund_method:refundMethod,p_reason:refundReason,p_restock:refundRestock});if(error)throw error;setRefundAmount("");setRefundReason("");setRefundRestock(false);setNotice("Pengembalian dana tercatat.");await loadWorkspace(business!.id,outlet!.id);});}
  async function updateKitchen(ticketId:string,status:string){if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_update_kitchen_ticket",{p_ticket_id:ticketId,p_status:status});if(error)throw error;await loadWorkspace(business!.id,outlet!.id);});}
  async function updateServiceQueue(queueId:string,status:string){if(!supabase||!business||!outlet)return;await runAction(async()=>{const {error}=await supabase!.rpc("kk_update_service_queue",{p_queue_id:queueId,p_status:status});if(error)throw error;await loadWorkspace(business!.id,outlet!.id);});}
  async function saveSettings(e:FormEvent){e.preventDefault();if(!supabase||!business||!outlet)return;await runAction(async()=>{const b=await supabase!.from("kk_businesses").update({name:settingsForm.name.trim(),tax_rate:Number(settingsForm.tax_rate),receipt_footer:settingsForm.receipt_footer||null}).eq("id",business!.id);if(b.error)throw b.error;const o=await supabase!.from("kk_outlets").update({name:settingsForm.outlet_name.trim(),address:settingsForm.address||null}).eq("id",outlet!.id);if(o.error)throw o.error;await loadWorkspace(business!.id,outlet!.id);setNotice("Pengaturan tersimpan.");});}
  async function signOut(){await tcsAccountSupabase?.auth.signOut();router.replace("/");}

  if(!authorized)return <main className="placeholder"><h2>Memeriksa TCS Account</h2><p>{error||"Memvalidasi sesi dan sinkronisasi identitas perusahaan."}</p></main>;
  if(loading)return <main className="placeholder"><h2>Memuat data usaha</h2><p>Mengambil data langsung dari TCS Backend.</p></main>;
  if(!business||showBusinessSetup)return <main className="auth-shell"><section className="auth-card"><span className="eyebrow">PENYIAPAN USAHA</span><div className="selected-mode">{modeLabel}</div><h1>Daftarkan usaha pertamamu.</h1><p>Data usaha dan outlet disimpan ke database perusahaan. Tidak ada produk contoh atau transaksi demo.</p><form className="auth-form" onSubmit={createBusiness}><label>Nama usaha<input required maxLength={120} value={businessForm.name} onChange={e=>setBusinessForm({...businessForm,name:e.target.value})} placeholder="Nama usaha"/></label><label>Nama outlet pertama<input required maxLength={120} value={businessForm.outlet} onChange={e=>setBusinessForm({...businessForm,outlet:e.target.value})}/></label><label>Alamat outlet<input value={businessForm.address} onChange={e=>setBusinessForm({...businessForm,address:e.target.value})}/></label><label>Pajak penjualan (%)<input type="number" min="0" max="100" step="0.01" value={businessForm.tax} onChange={e=>setBusinessForm({...businessForm,tax:e.target.value})}/></label><button className="auth-primary" disabled={busy}>{busy?"Menyimpan...":"Buat usaha"}</button></form>{error&&<p className="auth-error">{error}</p>}{business&&<button className="auth-back" onClick={()=>setShowBusinessSetup(false)}>Kembali ke usaha aktif</button>}<button className="auth-back" onClick={()=>router.push("/")}>Ganti jenis usaha</button></section></main>;
  if(!outlet)return <main className="auth-shell"><section className="auth-card"><h1>Tambahkan outlet</h1><p>Usaha ini belum memiliki outlet aktif.</p><form className="auth-form" onSubmit={createOutlet}><label>Nama outlet<input required value={outletForm.name} onChange={e=>setOutletForm({...outletForm,name:e.target.value})}/></label><label>Alamat<input value={outletForm.address} onChange={e=>setOutletForm({...outletForm,address:e.target.value})}/></label><button className="auth-primary" disabled={busy}>Simpan outlet</button></form>{error&&<p className="auth-error">{error}</p>}</section></main>;

  const nav=["Kasir","Transaksi","Produk & Stok","Pelanggan","Karyawan","Shift & Kas","Laporan","Pengaturan",...(foodMode?["Dapur"]:[]),...(serviceMode||products.some(x=>categoryMap[x.category_id]?.kind==="service")?["Antrian layanan"]:[])];
  return <main className="shell">
    <aside className="sidebar"><div className="brand"><span className="brandmark">K</span><div><b>KasirKita</b><small>Point of Sale</small></div></div>
      <div className="business-switch"><small>USAHA AKTIF</small><select value={business!.id} onChange={e=>void loadWorkspace(e.target.value)}>{businesses.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select><select value={outlet!.id} onChange={e=>void loadWorkspace(business!.id,e.target.value)}>{outlets.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select><small>{modeLabel}</small><button className="outline" onClick={()=>setShowBusinessSetup(true)}>Tambah usaha</button></div>
      <nav>{nav.map((item)=><button key={item} className={tab===item?"nav active":"nav"} onClick={()=>setTab(item)}>{item}</button>)}</nav>
      <div className="profile"><div className="avatar">{accountName.trim().charAt(0).toUpperCase()||"T"}</div><div><b>{accountName}</b><small>{accountUsername?"@"+accountUsername:role}</small></div><button className="profile-out" onClick={signOut}>Keluar</button></div>
    </aside>
    <section className="content"><header className="topbar"><div><small>{modeLabel.toUpperCase()} · {outlet!.name}</small><h1>{tab}</h1></div><div className="top-actions"><span className="online"><i/>{activeShift?"Shift aktif":"Shift belum dibuka"}</span><button className="iconbtn" onClick={()=>void loadWorkspace(business!.id,outlet!.id)}>Muat ulang</button></div></header>
      {error&&<div className="pos-alert error">{error}</div>}{notice&&<div className="pos-alert success">{notice}</div>}
      {tab==="Kasir"&&<div className="workspace"><section className="catalog"><div className="catalog-head"><div><h2>Katalog usaha</h2><p>Harga, stok, dan kategori berasal dari database.</p></div><button className="outline" onClick={()=>setTab("Produk & Stok")}>Kelola produk</button></div>
        <input className="search" placeholder="Cari nama, SKU, atau barcode..." value={query} onChange={e=>setQuery(e.target.value)}/><div className="chips"><button className="chip" onClick={()=>setCategoryFilter("all")}>Semua</button>{categories.map((item)=><button className="chip" key={item.id} onClick={()=>setCategoryFilter(item.id)}>{item.name}</button>)}</div>
        <div className="product-grid">{filteredProducts.map((item)=><button className="product" key={item.id} onClick={()=>addToCart(item)} disabled={item.track_stock&&(stockByProduct[item.id]||0)<=0}><span className="product-icon">{categoryMap[item.category_id]?.kind==="service"?"◷":"▦"}</span><b>{item.name}</b><small>{categoryMap[item.category_id]?.name||"Tanpa kategori"}{item.track_stock?" · Stok "+(stockByProduct[item.id]||0):""}</small><strong>{formatIDR(item.price_retail)}</strong></button>)}</div>
        {!filteredProducts.length&&<div className="pos-empty">Belum ada produk aktif. Tambahkan produk melalui menu Produk & Stok.</div>}
      </section><aside className="order"><div className="order-title"><div><h2>Transaksi baru</h2><p>{activeShift?"Shift "+new Date(activeShift.opened_at).toLocaleString("id-ID"):"Buka shift untuk mulai menerima pembayaran."}</p></div><button className="clear" onClick={()=>setCart([])}>Kosongkan</button></div>
        {!activeShift?<form className="pos-form" onSubmit={openShift}><label>Modal awal kas<input required type="number" min="0" value={closeCash} onChange={e=>setCloseCash(e.target.value)} placeholder="100000"/></label><button className="checkout">Buka shift</button></form>:<>
        <label className="field-label">Jenis pesanan</label><select className="payment" value={orderType} onChange={e=>setOrderType(e.target.value)}>{(foodMode?[["walk_in","Langsung"],["dine_in","Makan di tempat"],["takeaway","Bungkus"],["delivery","Pengantaran"]]:serviceMode?[["service","Layanan"],["walk_in","Langsung"]]:[["walk_in","Penjualan langsung"]]).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
        {orderType==="dine_in"&&<input className="search" placeholder="Nomor meja" value={tableLabel} onChange={e=>setTableLabel(e.target.value)}/>}
        <label className="field-label">Pelanggan</label><select className="payment" value={customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">Pelanggan umum</option>{customers.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <div className="cart-list">{cart.length===0?<div className="empty"><b>Keranjang kosong</b><small>Pilih produk dari katalog.</small></div>:cart.map((line,index)=><div className="cart-row" key={line.product.id}><div><b>{line.product.name}</b><small>{formatIDR(line.product.price_retail)} · {line.product.unit}</small>{categoryMap[line.product.category_id]?.kind==="service"&&<select className="payment" value={line.employeeId} onChange={e=>changeCart(index,{employeeId:e.target.value})}><option value="">Pilih karyawan</option>{employees.filter((emp)=>emp.is_active).map((emp)=><option key={emp.id} value={emp.id}>{emp.name}</option>)}</select>}{mode==="steam_cuci_mobil_motor"&&categoryMap[line.product.category_id]?.kind==="service"&&<><input className="search" placeholder="Jenis kendaraan" value={line.vehicleType} onChange={e=>changeCart(index,{vehicleType:e.target.value})}/><input className="search" placeholder="Nomor polisi" value={line.vehiclePlate} onChange={e=>changeCart(index,{vehiclePlate:e.target.value.toUpperCase()})}/></>}</div><div className="qty"><button onClick={()=>changeCart(index,{quantity:Math.max(line.product.allow_fractional?0.01:1,line.quantity-(line.product.allow_fractional?0.1:1))})}>−</button><b>{line.quantity}</b><button onClick={()=>changeCart(index,{quantity:line.quantity+(line.product.allow_fractional?0.1:1)})}>＋</button><button onClick={()=>setCart((old)=>old.filter((_,i)=>i!==index))}>×</button></div></div>)}</div>
        <div className="summary"><div><span>Subtotal</span><b>{formatIDR(subtotal)}</b></div><div><span>Diskon item</span><b>{formatIDR(lineDiscount)}</b></div><label className="pos-inline">Diskon transaksi<input type="number" min="0" value={orderDiscount} onChange={e=>setOrderDiscount(e.target.value)}/></label><div><span>Pajak ({business!.tax_rate}%)</span><b>{formatIDR(tax)}</b></div><div className="grand"><span>Total</span><strong>{formatIDR(total)}</strong></div></div>
        <label className="field-label">Pembayaran</label><select className="payment" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{PAYMENT_METHODS.map((item)=><option key={item.id} value={item.id}>{item.label}</option>)}</select>
        {paymentMethod!=="credit"&&<label className="pos-field">Jumlah dibayar<input type="number" min="0" max={total} value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)} placeholder={String(total)}/></label>}
        {paymentMethod==="cash"&&<label className="pos-field">Uang diterima<input type="number" min={amountPaid} value={cashTendered} onChange={e=>setCashTendered(e.target.value)} placeholder={String(amountPaid)}/></label>}
        {amountPaid<total&&<label className="pos-field">Jatuh tempo piutang<input type="date" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label>}
        <label className="pos-field">Catatan<input value={orderNotes} onChange={e=>setOrderNotes(e.target.value)} placeholder="Catatan pesanan"/></label>
        <button className="checkout" disabled={!cart.length||busy} onClick={()=>void checkout()}>{busy?"Menyimpan...":"Simpan transaksi"}<span>{formatIDR(total)}</span></button>
        </>}
        {lastReceipt&&<div className="pos-receipt"><b>Transaksi tersimpan</b><strong>{lastReceipt.order_number}</strong><span>{formatIDR(lastReceipt.total)}</span><button className="outline" onClick={()=>window.print()}>Cetak struk</button></div>}
      </aside></div>}

      {tab==="Transaksi"&&<section className="pos-panel"><h2>Riwayat transaksi</h2><div className="pos-table-wrap"><table className="pos-table"><thead><tr><th>Nomor</th><th>Waktu</th><th>Status</th><th>Pembayaran</th><th>Total</th><th></th></tr></thead><tbody>{orders.map((item)=><tr key={item.id}><td>{item.order_number}</td><td>{new Date(item.created_at).toLocaleString("id-ID")}</td><td>{item.status}</td><td>{item.payment_status}</td><td>{formatIDR(item.total)}</td><td><button className="outline" onClick={()=>setSelectedOrder(item)}>Detail</button></td></tr>)}</tbody></table></div>
        {selectedOrder&&<div className="pos-detail"><h3>{selectedOrder!.order_number}</h3><p>{new Date(selectedOrder!.created_at).toLocaleString("id-ID")} · {selectedOrder!.order_type} · {selectedOrder!.payment_status}</p>{orderItems.filter((line)=>line.order_id===selectedOrder!.id).map((line)=><div className="pos-list-row" key={line.id}><span>{line.item_name_snapshot} × {line.quantity}</span><b>{formatIDR(line.line_total)}</b></div>)}<div className="pos-list-row"><b>Total</b><b>{formatIDR(selectedOrder!.total)}</b></div><div className="pos-list-row"><span>Dibayar</span><b>{formatIDR(selectedOrder!.paid_amount)}</b></div><div className="pos-list-row"><span>Pengembalian</span><b>{formatIDR(selectedOrder!.refund_total)}</b></div>
          {canManage&&selectedOrder!.payment_status==="paid"&&selectedOrder!.status==="completed"&&<form className="pos-form" onSubmit={refundOrder}><h3>Pengembalian dana</h3><label>Jumlah<input required type="number" min="1" max={selectedOrder!.paid_amount-selectedOrder!.refund_total} value={refundAmount} onChange={e=>setRefundAmount(e.target.value)}/></label><label>Metode<select value={refundMethod} onChange={e=>setRefundMethod(e.target.value)}>{PAYMENT_METHODS.filter(x=>x.id!=="credit").map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label><label>Alasan<input required value={refundReason} onChange={e=>setRefundReason(e.target.value)}/></label><label className="pos-check"><input type="checkbox" checked={refundRestock} onChange={e=>setRefundRestock(e.target.checked)}/>Kembalikan seluruh stok (hanya refund penuh pertama)</label><button className="checkout" disabled={busy||!activeShift}>Proses refund</button></form>}
        </div>}
      </section>}

      {tab==="Produk & Stok"&&<div className="pos-grid"><section className="pos-panel"><h2>{productForm.id?"Ubah produk":"Tambah produk atau layanan"}</h2><form className="pos-form" onSubmit={saveProduct}><label>Nama<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})}/></label><label>Kategori<select value={productForm.category_id} onChange={e=>setProductForm({...productForm,category_id:e.target.value})}><option value="">Tanpa kategori</option>{categories.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>SKU<input value={productForm.sku} onChange={e=>setProductForm({...productForm,sku:e.target.value})}/></label><label>Barcode<input value={productForm.barcode} onChange={e=>setProductForm({...productForm,barcode:e.target.value})}/></label><label>Satuan<input required value={productForm.unit} onChange={e=>setProductForm({...productForm,unit:e.target.value})}/></label><label>Harga jual<input required type="number" min="1" value={productForm.price_retail} onChange={e=>setProductForm({...productForm,price_retail:e.target.value})}/></label><label>Harga grosir<input type="number" min="0" value={productForm.price_wholesale} onChange={e=>setProductForm({...productForm,price_wholesale:e.target.value})}/></label><label>Minimal grosir<input type="number" min="0" step="0.001" value={productForm.wholesale_min_qty} onChange={e=>setProductForm({...productForm,wholesale_min_qty:e.target.value})}/></label><label>Harga modal<input type="number" min="0" value={productForm.cost_price} onChange={e=>setProductForm({...productForm,cost_price:e.target.value})}/></label><label>Durasi layanan (menit)<input type="number" min="1" max="1440" value={productForm.service_duration_minutes} onChange={e=>setProductForm({...productForm,service_duration_minutes:e.target.value})}/></label><label>Stok awal<input type="number" min="0" step="0.001" value={productForm.initial_stock} onChange={e=>setProductForm({...productForm,initial_stock:e.target.value})}/></label><label>Ambang stok minimum<input type="number" min="0" step="0.001" value={productForm.low_stock_threshold} onChange={e=>setProductForm({...productForm,low_stock_threshold:e.target.value})}/></label><label>Presisi kuantitas<select value={productForm.quantity_precision} onChange={e=>setProductForm({...productForm,quantity_precision:e.target.value})}><option value="0">Bilangan utuh</option><option value="1">1 desimal</option><option value="2">2 desimal</option><option value="3">3 desimal</option></select></label><label className="pos-check"><input type="checkbox" checked={productForm.track_stock} onChange={e=>setProductForm({...productForm,track_stock:e.target.checked})}/>Lacak stok</label><label className="pos-check"><input type="checkbox" checked={productForm.allow_fractional} onChange={e=>setProductForm({...productForm,allow_fractional:e.target.checked})}/>Boleh kuantitas pecahan</label><button className="checkout" disabled={busy}>Simpan produk</button><button type="button" className="outline" onClick={()=>setProductForm({id:"",name:"",category_id:"",sku:"",barcode:"",unit:"pcs",price_retail:"",price_wholesale:"",wholesale_min_qty:"",cost_price:"0",track_stock:true,allow_fractional:false,quantity_precision:"0",service_duration_minutes:"",initial_stock:"0",low_stock_threshold:"0"})}>Reset formulir</button></form>
        <hr/><h3>Kategori baru</h3><form className="pos-form" onSubmit={addCategory}><label>Nama kategori<input required value={categoryForm.name} onChange={e=>setCategoryForm({...categoryForm,name:e.target.value})}/></label><label>Jenis<select value={categoryForm.kind} onChange={e=>setCategoryForm({...categoryForm,kind:e.target.value})}><option value="product">Produk</option><option value="service">Layanan</option><option value="addon">Tambahan</option></select></label><button className="outline">Tambah kategori</button></form></section>
        <section className="pos-panel"><h2>Daftar produk dan stok</h2><div className="pos-table-wrap"><table className="pos-table"><thead><tr><th>Produk</th><th>Harga</th><th>Stok</th><th></th></tr></thead><tbody>{products.map((item)=><tr key={item.id}><td><b>{item.name}</b><small>{categoryMap[item.category_id]?.name||"Tanpa kategori"}</small></td><td>{formatIDR(item.price_retail)}</td><td>{item.track_stock?<>{(stockByProduct[item.id]||0)+" "+item.unit}{(stockByProduct[item.id]||0)<=Number(item.low_stock_threshold||0)&&<small className="low-stock">Stok menipis</small>}</>:"Tidak dilacak"}</td><td><button className="outline" onClick={()=>setProductForm({...productForm,...item,id:item.id,price_retail:String(item.price_retail),price_wholesale:item.price_wholesale?String(item.price_wholesale):"",wholesale_min_qty:item.wholesale_min_qty?String(item.wholesale_min_qty):"",cost_price:String(item.cost_price),quantity_precision:String(item.quantity_precision),initial_stock:"0",low_stock_threshold:String(item.low_stock_threshold||0)})}>Ubah</button>{item.is_active&&<button className="clear" onClick={()=>void archiveProduct(item.id)}>Arsipkan</button>}</td></tr>)}</tbody></table></div>
          <h3>Penyesuaian stok</h3><form className="pos-form" onSubmit={adjustStock}><label>Produk<select required value={stockForm.product_id} onChange={e=>setStockForm({...stockForm,product_id:e.target.value})}><option value="">Pilih produk</option>{products.filter(x=>x.track_stock&&x.is_active).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Perubahan kuantitas<input required type="number" step="0.001" value={stockForm.quantity_delta} onChange={e=>setStockForm({...stockForm,quantity_delta:e.target.value})}/></label><label>Alasan<input required value={stockForm.reason} onChange={e=>setStockForm({...stockForm,reason:e.target.value})}/></label><button className="outline" disabled={!canManage}>Simpan penyesuaian</button></form>
        </section></div>}

      {tab==="Pelanggan"&&<div className="pos-grid"><section className="pos-panel"><h2>Tambah pelanggan</h2><form className="pos-form" onSubmit={addCustomer}><label>Nama<input required value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})}/></label><label>Nomor telepon<input value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})}/></label><label>Batas piutang<input type="number" min="0" value={customerForm.credit_limit} onChange={e=>setCustomerForm({...customerForm,credit_limit:e.target.value})}/></label><button className="checkout">Simpan pelanggan</button></form></section><section className="pos-panel"><h2>Daftar pelanggan</h2>{customers.map((item)=><div className="pos-list-row" key={item.id}><div><b>{item.name}</b><small>{item.phone||"Tanpa nomor"} · Batas piutang {formatIDR(item.credit_limit)}</small></div></div>)}</section><section className="pos-panel"><h2>Piutang berjalan</h2>{receivables.filter(x=>["open","partial"].includes(x.status)).map((item)=><div className="pos-list-row" key={item.id}><div><b>{customers.find(c=>c.id===item.customer_id)?.name||"Pelanggan"}</b><small>Jatuh tempo {item.due_at||"Belum ditentukan"}</small></div><b>{formatIDR(item.original_amount-item.paid_amount)}</b><button className="outline" onClick={()=>setReceivableForm({id:item.id,amount:String(item.original_amount-item.paid_amount),method:"cash",notes:""})}>Terima pembayaran</button></div>)}
          {receivableForm.id&&<form className="pos-form" onSubmit={collectReceivable}><label>Jumlah diterima<input required type="number" min="1" value={receivableForm.amount} onChange={e=>setReceivableForm({...receivableForm,amount:e.target.value})}/></label><label>Metode<select value={receivableForm.method} onChange={e=>setReceivableForm({...receivableForm,method:e.target.value})}>{PAYMENT_METHODS.filter(x=>x.id!=="credit").map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label><label>Catatan<input value={receivableForm.notes} onChange={e=>setReceivableForm({...receivableForm,notes:e.target.value})}/></label><button className="checkout" disabled={!activeShift}>Catat pembayaran</button></form>}
        </section></div>}

      {tab==="Karyawan"&&<div className="pos-grid"><section className="pos-panel"><h2>Tambah karyawan</h2><form className="pos-form" onSubmit={addEmployee}><label>Nama<input required value={employeeForm.name} onChange={e=>setEmployeeForm({...employeeForm,name:e.target.value})}/></label><label>Jabatan<input value={employeeForm.role_title} onChange={e=>setEmployeeForm({...employeeForm,role_title:e.target.value})}/></label><label>Skema komisi<select value={employeeForm.commission_type} onChange={e=>setEmployeeForm({...employeeForm,commission_type:e.target.value})}><option value="percentage">Persentase</option><option value="fixed">Nominal per layanan</option></select></label><label>{employeeForm.commission_type==="percentage"?"Komisi (%)":"Komisi per item (Rp)"}<input type="number" min="0" value={employeeForm.commission_type==="percentage"?employeeForm.commission_rate:employeeForm.commission_fixed_amount} onChange={e=>setEmployeeForm(employeeForm.commission_type==="percentage"?{...employeeForm,commission_rate:e.target.value}:{...employeeForm,commission_fixed_amount:e.target.value})}/></label><button className="checkout">Simpan karyawan</button></form></section><section className="pos-panel"><h2>Tim usaha</h2>{employees.map((item)=><div className="pos-list-row" key={item.id}><div><b>{item.name}</b><small>{item.role_title||"Karyawan"} · {item.commission_type==="percentage"?item.commission_rate+"%":formatIDR(item.commission_fixed_amount)} · {item.is_active?"Aktif":"Nonaktif"}</small></div><button className="outline" onClick={()=>void runAction(async()=>{const {error}=await supabase!.from("kk_employees").update({is_active:!item.is_active}).eq("id",item.id);if(error)throw error;await loadWorkspace(business!.id,outlet!.id);})}>{item.is_active?"Nonaktifkan":"Aktifkan"}</button></div>)}</section></div>}

      {tab==="Shift & Kas"&&<div className="pos-grid"><section className="pos-panel"><h2>{activeShift?"Shift sedang berjalan":"Buka shift"}</h2>{activeShift?<><p>Mulai {new Date(activeShift.opened_at).toLocaleString("id-ID")} · Modal awal {formatIDR(activeShift.opening_cash)}</p><form className="pos-form" onSubmit={closeShift}><label>Uang fisik saat tutup<input required type="number" min="0" value={closeCash} onChange={e=>setCloseCash(e.target.value)}/></label><label>Catatan tutup shift<input value={closeNote} onChange={e=>setCloseNote(e.target.value)}/></label><button className="checkout">Tutup shift dan hitung selisih</button></form></>:<form className="pos-form" onSubmit={openShift}><label>Modal awal<input required type="number" min="0" value={closeCash} onChange={e=>setCloseCash(e.target.value)}/></label><button className="checkout">Buka shift</button></form>}</section><section className="pos-panel"><h2>Kas masuk dan keluar</h2><form className="pos-form" onSubmit={addCashMovement}><label>Jenis<select value={cashForm.movement_type} onChange={e=>setCashForm({...cashForm,movement_type:e.target.value})}><option value="cash_in">Kas masuk</option><option value="cash_out">Kas keluar</option></select></label><label>Jumlah<input required type="number" min="1" value={cashForm.amount} onChange={e=>setCashForm({...cashForm,amount:e.target.value})}/></label><label>Alasan<input required value={cashForm.reason} onChange={e=>setCashForm({...cashForm,reason:e.target.value})}/></label><button className="outline" disabled={!activeShift}>Catat kas</button></form><h3>Pengeluaran usaha</h3><form className="pos-form" onSubmit={addExpense}><label>Kategori<input value={expenseForm.category} onChange={e=>setExpenseForm({...expenseForm,category:e.target.value})}/></label><label>Deskripsi<input required value={expenseForm.description} onChange={e=>setExpenseForm({...expenseForm,description:e.target.value})}/></label><label>Jumlah<input required type="number" min="1" value={expenseForm.amount} onChange={e=>setExpenseForm({...expenseForm,amount:e.target.value})}/></label><label>Metode<select value={expenseForm.payment_method} onChange={e=>setExpenseForm({...expenseForm,payment_method:e.target.value})}>{PAYMENT_METHODS.filter(x=>x.id!=="credit").map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label><button className="outline">Simpan pengeluaran</button></form></section><section className="pos-panel"><h2>Riwayat shift</h2>{shifts.map((item)=><div className="pos-list-row" key={item.id}><div><b>{item.status==="open"?"Berjalan":"Ditutup"} · {new Date(item.opened_at).toLocaleString("id-ID")}</b><small>Modal {formatIDR(item.opening_cash)} · Ekspektasi {formatIDR(item.expected_cash||0)} · Selisih {formatIDR(item.cash_variance||0)}</small></div></div>)}<h3>Mutasi kas</h3>{cashMovements.slice(0,30).map((item)=><div className="pos-list-row" key={item.id}><div><b>{item.movement_type==="cash_in"?"Kas masuk":"Kas keluar"}</b><small>{item.reason} · {new Date(item.created_at).toLocaleString("id-ID")}</small></div><b>{formatIDR(item.amount)}</b></div>)}<h3>Pengeluaran usaha</h3>{expenses.slice(0,30).map((item)=><div className="pos-list-row" key={item.id}><div><b>{item.description}</b><small>{item.category} · {item.payment_method} · {new Date(item.created_at).toLocaleString("id-ID")}</small></div><b>{formatIDR(item.amount)}</b></div>)}</section></div>}

      {tab==="Laporan"&&<div className="pos-grid"><section className="pos-kpis"><div><small>Penjualan hari ini</small><strong>{formatIDR(todaySales)}</strong></div><div><small>Transaksi hari ini</small><strong>{todayOrders.length}</strong></div><div><small>Estimasi laba kotor</small><strong>{formatIDR(todayProfit)}</strong><small>Setelah modal produk dan komisi, sebelum biaya operasional.</small></div><div><small>Piutang berjalan</small><strong>{formatIDR(outstanding)}</strong></div><div><small>Pengeluaran tercatat</small><strong>{formatIDR(expenses.filter(x=>new Date(x.created_at).toLocaleDateString("en-CA")===today()).reduce((s,x)=>s+Number(x.amount),0))}</strong></div></section><section className="pos-panel"><h2>Penerimaan berdasarkan metode</h2>{PAYMENT_METHODS.filter(x=>x.id!=="credit").map((method)=><div className="pos-list-row" key={method.id}><span>{method.label}</span><b>{formatIDR(payments.filter(x=>x.payment_method===method.id&&new Date(x.created_at).toLocaleDateString("en-CA")===today()).reduce((s,x)=>s+Number(x.amount),0))}</b></div>)}</section><section className="pos-panel"><h2>Produk terlaris hari ini</h2>{orderItems.filter(x=>todayOrders.some(o=>o.id===x.order_id)).reduce((acc:any,item)=>{const key=item.item_name_snapshot;acc[key]=(acc[key]||0)+Number(item.quantity);return acc;},{} as Record<string,number>)&&Object.entries(orderItems.filter(x=>todayOrders.some(o=>o.id===x.order_id)).reduce((acc:any,item)=>{acc[item.item_name_snapshot]=(acc[item.item_name_snapshot]||0)+Number(item.quantity);return acc;},{} as Record<string,number>)).sort((a:any,b:any)=>b[1]-a[1]).slice(0,10).map(([name,qty]:any)=><div className="pos-list-row" key={name}><span>{name}</span><b>{qty}</b></div>)}</section></div>}

      {tab==="Pengaturan"&&<section className="pos-panel"><h2>Pengaturan usaha dan outlet</h2><form className="pos-form" onSubmit={saveSettings}><label>Nama usaha<input required value={settingsForm.name} onChange={e=>setSettingsForm({...settingsForm,name:e.target.value})}/></label><label>Pajak penjualan (%)<input type="number" min="0" max="100" step="0.01" value={settingsForm.tax_rate} onChange={e=>setSettingsForm({...settingsForm,tax_rate:e.target.value})}/></label><label>Catatan kaki struk<input value={settingsForm.receipt_footer} onChange={e=>setSettingsForm({...settingsForm,receipt_footer:e.target.value})}/></label><label>Nama outlet<input required value={settingsForm.outlet_name} onChange={e=>setSettingsForm({...settingsForm,outlet_name:e.target.value})}/></label><label>Alamat outlet<input value={settingsForm.address} onChange={e=>setSettingsForm({...settingsForm,address:e.target.value})}/></label><button className="checkout" disabled={role!=="owner"}>Simpan pengaturan</button></form><hr/><h3>Tambah outlet</h3><form className="pos-form" onSubmit={createOutlet}><label>Nama outlet<input required value={outletForm.name} onChange={e=>setOutletForm({...outletForm,name:e.target.value})}/></label><label>Alamat outlet<input value={outletForm.address} onChange={e=>setOutletForm({...outletForm,address:e.target.value})}/></label><button className="outline" disabled={!canManage}>Buat outlet dan pindah ke outlet baru</button></form></section>}

      {tab==="Dapur"&&<section className="pos-panel"><h2>Antrian dapur</h2>{tickets.length===0?<div className="pos-empty">Tidak ada pesanan yang menunggu dapur.</div>:tickets.map((ticket)=><div className="pos-ticket" key={ticket.id}><div><b>{orders.find(o=>o.id===ticket.order_id)?.order_number||"Pesanan"}</b><small>{new Date(ticket.created_at).toLocaleString("id-ID")} · {ticket.status}</small>{ticketItems.filter(line=>line.ticket_id===ticket.id).map(line=><div className="pos-list-row" key={line.id}><span>{orderItems.find(item=>item.id===line.order_item_id)?.item_name_snapshot||"Item"}</span><small>{orderItems.find(item=>item.id===line.order_item_id)?.quantity||1}</small></div>)}</div><div className="pos-actions">{ticket.status==="queued"&&<button className="outline" onClick={()=>void updateKitchen(ticket.id,"preparing")}>Mulai</button>}{ticket.status==="preparing"&&<button className="outline" onClick={()=>void updateKitchen(ticket.id,"ready")}>Siap</button>}{ticket.status==="ready"&&<button className="outline" onClick={()=>void updateKitchen(ticket.id,"served")}>Diserahkan</button>}</div></div>)}</section>}

      {tab==="Antrian layanan"&&<section className="pos-panel"><h2>Antrian layanan</h2>{serviceQueue.length===0?<div className="pos-empty">Tidak ada layanan yang sedang menunggu atau dikerjakan.</div>:serviceQueue.map((item)=><div className="pos-ticket" key={item.id}><div><b>{item.queue_code} · {item.service_name_snapshot}</b><small>{orders.find(o=>o.id===item.order_id)?.order_number||"Transaksi"} · {employees.find(emp=>emp.id===item.employee_id)?.name||"Karyawan"} · {item.quantity} layanan</small>{item.vehicle_type&&<small>{item.vehicle_type} · {item.vehicle_plate||"Nomor polisi belum diisi"}</small>}{item.notes&&<small>{item.notes}</small>}<small>{new Date(item.created_at).toLocaleString("id-ID")} · {item.status==="waiting"?"Menunggu":"Sedang dikerjakan"}</small></div><div className="pos-actions">{item.status==="waiting"&&<button className="outline" onClick={()=>void updateServiceQueue(item.id,"in_progress")}>Mulai</button>}{item.status==="in_progress"&&<button className="outline" onClick={()=>void updateServiceQueue(item.id,"completed")}>Selesai</button>}<button className="clear" onClick={()=>void updateServiceQueue(item.id,"cancelled")}>Batalkan</button></div></div>)}</section>}
      <footer>KasirKita · {business!.name} · Data tersimpan di TCS Backend</footer>
    </section>
  </main>;
}
