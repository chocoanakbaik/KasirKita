import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const CENTRAL_URL = "https://cvfuviuqukqockiahtca.supabase.co";
const CENTRAL_PUBLISHABLE_KEY = "sb_publishable_Yq7uzuFn1wa7BYTodR83tA_u3rjDRJM";
const ISSUER = "https://cvfuviuqukqockiahtca.supabase.co/auth/v1";

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "Authorization",
    },
  });
}

function statusFor(code?: string) {
  if (code === "28000") return 401;
  if (code === "42501") return 403;
  if (code === "P0002") return 404;
  if (code === "23505") return 409;
  if (code === "22023" || code === "22P02" || code === "23503" || code === "23514" || code === "23502") return 400;
  return 500;
}

function safeDatabaseMessage(code?: string, message?: string) {
  if (code === "42501") return "Akun TCS Account tidak memiliki izin untuk operasi ini.";
  if (code === "28000") return "Sesi TCS Account tidak valid.";
  if (code === "P0002") return message || "Data tidak ditemukan.";
  if (code === "23505") return "Data dengan nilai tersebut sudah terdaftar.";
  if (code === "22023") return message || "Data yang dikirim tidak valid.";
  if (code === "22P02" || code === "23503" || code === "23514" || code === "23502") return "Data tidak valid atau masih terkait dengan data lain.";
  return "Operasi KasirKita gagal diproses.";
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Cache-Control": "no-store",
    }});
  }
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (token.length < 100 || token.length > 4096 || /\s/.test(token)) {
    return reply({ error: "Sesi TCS Account tidak valid." }, 401);
  }

  const backendUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!backendUrl || !serviceRoleKey) {
    console.error("[kk-api] Backend service configuration missing.");
    return reply({ error: "Layanan KasirKita belum siap." }, 503);
  }

  try {
    const input = await request.json().catch(() => null);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return reply({ error: "Permintaan KasirKita tidak valid." }, 400);
    }
    const action = typeof input.action === "string" ? input.action : "";
    const payload = input.payload && typeof input.payload === "object" && !Array.isArray(input.payload)
      ? input.payload as Record<string, unknown>
      : {};

    const central = createClient(CENTRAL_URL, CENTRAL_PUBLISHABLE_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data: authResult, error: authError } = await central.auth.getUser(token);
    if (authError || !authResult.user) return reply({ error: "Sesi TCS Account tidak valid atau sudah berakhir." }, 401);

    const [{ data: profile, error: profileError }, { data: membership, error: membershipError }] = await Promise.all([
      central.from("tcs_profiles")
        .select("user_id,tcs_account_id,username,display_name,account_status")
        .eq("user_id", authResult.user.id)
        .maybeSingle(),
      central.from("tcs_product_memberships")
        .select("membership_status,plan_code,valid_until")
        .eq("user_id", authResult.user.id)
        .eq("product_slug", "kasirkita")
        .maybeSingle(),
    ]);

    if (profileError || !profile) return reply({ error: "Profil TCS Account tidak dapat diverifikasi." }, 403);
    if (profile.account_status !== "active") return reply({ error: "Akun TCS Account tidak aktif." }, 403);
    if (membershipError) return reply({ error: "Status akses KasirKita tidak dapat diverifikasi." }, 503);
    if (!membership || membership.membership_status !== "active" ||
      (membership.valid_until && new Date(membership.valid_until).getTime() <= Date.now())) {
      return reply({ error: "Akun ini tidak memiliki akses KasirKita yang aktif." }, 403);
    }

    const admin = createClient(backendUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { error: syncError } = await admin.rpc("kk_sync_tcs_identity", {
      p_user_id: profile.user_id,
      p_tcs_account_id: profile.tcs_account_id,
      p_username: profile.username,
      p_display_name: profile.display_name,
      p_account_status: profile.account_status,
      p_membership_status: membership.membership_status,
      p_plan_code: membership.plan_code,
      p_valid_until: membership.valid_until,
    });
    if (syncError) {
      console.error("[kk-api] TCS identity synchronization failed:", syncError.message);
      return reply({ error: "Identitas TCS Account gagal disinkronkan." }, 503);
    }

    let result;
    if (action === "workspace") {
      result = await admin.rpc("kk_api_workspace", {
        p_user_id: profile.user_id,
        p_mode: String(payload.mode ?? ""),
        p_business_id: payload.business_id ? String(payload.business_id) : null,
        p_outlet_id: payload.outlet_id ? String(payload.outlet_id) : null,
      });
    } else {
      if (!action || action.length > 60) return reply({ error: "Aksi KasirKita tidak valid." }, 400);
      result = await admin.rpc("kk_api_execute", {
        p_user_id: profile.user_id,
        p_action: action,
        p_payload: payload,
      });
    }

    if (result.error) {
      const status = statusFor(result.error.code);
      if (status === 500) console.error("[kk-api] Database action failed:", result.error.message);
      return reply({ error: safeDatabaseMessage(result.error.code, result.error.message) }, status);
    }
    return reply({ data: result.data ?? {} }, 200);
  } catch (error) {
    console.error("[kk-api] Unexpected error:", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Layanan KasirKita sementara tidak tersedia." }, 500);
  }
});
