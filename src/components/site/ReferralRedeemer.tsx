import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Celebration } from "@/components/site/Celebration";

export const REF_KEY = "at.ref";

/** After an invited friend signs in, record their invite once. */
export function ReferralRedeemer() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const code = window.localStorage.getItem(REF_KEY);
    if (!code) return;
    void supabase.rpc("redeem_referral", { _code: code }).then(({ data, error }) => {
      if (error) return;
      if (data === "unverified") return; // try again once the email is confirmed
      window.localStorage.removeItem(REF_KEY);
      if (data === "ok") {
        setMsg("Welcome! Your friend's invite brought you here 💛");
      }
    });
  }, [user, qc]);

  return msg ? <Celebration message={msg} onDone={() => setMsg(null)} /> : null;
}
