"use client";

import { useEffect } from "react";
import { tcsAccountSupabase } from "@/lib/tcs-account";

export default function TcsAccountSync() {
  useEffect(() => {
    const accountClient = tcsAccountSupabase;
    if (!accountClient) return;

    let active = true;
    let running = false;
    let lastSyncedToken = "";
    let lastSyncedAt = 0;

    const synchronize = async (token: string | undefined) => {
      if (!active || !token || running) return;
      const now = Date.now();
      if (token === lastSyncedToken && now - lastSyncedAt < 4 * 60 * 1000) return;
      running = true;
      try {
        const response = await fetch("/api/tcs-account/sync", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
          body: "{}",
        });
        if (!active) return;
        if (response.ok) {
          lastSyncedToken = token;
          lastSyncedAt = Date.now();
        } else if (response.status === 401 || response.status === 403) {
          await accountClient.auth.signOut({ scope: "local" });
        }
      } catch {
        // A temporary sync failure is retried on the next auth event or interval.
      } finally {
        running = false;
      }
    };

    const { data: authListener } = accountClient.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        void synchronize(session?.access_token);
      }
    });

    const interval = window.setInterval(async () => {
      const { data } = await accountClient.auth.getSession();
      await synchronize(data.session?.access_token);
    }, 4 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(interval);
      authListener.subscription.unsubscribe();
    };
  }, []);

  return null;
}
