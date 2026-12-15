import { createClient } from "@supabase/supabase-js";
import { tcsAccountSupabase } from "@/lib/tcs-account";

const url = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_PUBLISHABLE_KEY
  || process.env.NEXT_PUBLIC_KASIRKITA_SUPABASE_ANON_KEY;

export const supabase = url && key
  ? createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      accessToken: async () => {
        if (!tcsAccountSupabase) return null;
        const { data, error } = await tcsAccountSupabase.auth.getSession();
        if (error) return null;
        return data.session?.access_token ?? null;
      },
    })
  : null;
