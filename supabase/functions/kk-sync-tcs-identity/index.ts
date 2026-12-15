import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const centralUrl = "https://cvfuviuqukqockiahtca.supabase.co";
const centralPublishableKey = "sb_publishable_Yq7uzuFn1wa7BYTodR83tA_u3rjDRJM";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "Authorization",
    },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (token.length < 100 || token.length > 4096 || /\s/.test(token)) {
      return json({ error: "TCS Account session is invalid." }, 401);
    }

    const backendUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!backendUrl || !serviceRoleKey) {
      console.error("[kk-sync-tcs-identity] Backend runtime configuration missing.");
      return json({ error: "Identity synchronization is temporarily unavailable." }, 503);
    }

    const central = createClient(centralUrl, centralPublishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data: authResult, error: authError } = await central.auth.getUser(token);
    if (authError || !authResult.user) {
      return json({ error: "TCS Account session is invalid or expired." }, 401);
    }

    const { data: profile, error: profileError } = await central
      .from("tcs_profiles")
      .select("user_id,tcs_account_id,username,display_name,account_status")
      .eq("user_id", authResult.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      console.error("[kk-sync-tcs-identity] Central profile lookup failed.");
      return json({ error: "TCS Account profile could not be verified." }, 403);
    }

    const { data: membership, error: membershipError } = await central
      .from("tcs_product_memberships")
      .select("membership_status,plan_code,valid_until")
      .eq("user_id", authResult.user.id)
      .eq("product_slug", "kasirkita")
      .maybeSingle();

    if (membershipError) {
      console.error("[kk-sync-tcs-identity] Central membership lookup failed.");
      return json({ error: "KasirKita product access could not be verified." }, 503);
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
      p_membership_status: membership?.membership_status ?? "inactive",
      p_plan_code: membership?.plan_code ?? null,
      p_valid_until: membership?.valid_until ?? null,
    });

    if (syncError) {
      console.error("[kk-sync-tcs-identity] Identity sync failed:", syncError.message);
      return json({ error: "TCS Account could not be synchronized with KasirKita." }, 503);
    }

    if (profile.account_status !== "active") {
      return json({ error: "TCS Account is not active." }, 403);
    }
    if (
      !membership ||
      membership.membership_status !== "active" ||
      (membership.valid_until && new Date(membership.valid_until).getTime() <= Date.now())
    ) {
      return json({ error: "TCS Account does not have active KasirKita access." }, 403);
    }

    return json({
      ok: true,
      identity: {
        tcs_account_id: profile.tcs_account_id,
        username: profile.username,
        display_name: profile.display_name,
        account_status: profile.account_status,
      },
      synced_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[kk-sync-tcs-identity] Unexpected error:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Identity synchronization is temporarily unavailable." }, 500);
  }
});
