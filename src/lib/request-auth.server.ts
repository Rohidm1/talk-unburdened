import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type RequestUser = {
  supabase: ReturnType<typeof createClient<Database>>;
  userId: string;
};

function keyedFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (
      (key.startsWith("sb_publishable_") || key.startsWith("sb_secret_")) &&
      headers.get("Authorization") === `Bearer ${key}`
    ) {
      headers.delete("Authorization");
    }
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

/**
 * Verifies the signed-in customer behind a raw server route request and
 * returns a client that reads with that customer's own access only.
 */
export async function authenticateRequest(request: Request): Promise<RequestUser | Response> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!url || !key) return Response.json({ error: "unavailable" }, { status: 503 });
  if (!token || token.split(".").length !== 3) {
    return Response.json({ error: "sign_in_required" }, { status: 401 });
  }
  const supabase = createClient<Database>(url, key, {
    global: { fetch: keyedFetch(key), headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") {
    return Response.json({ error: "sign_in_required" }, { status: 401 });
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_blocked")
    .eq("id", userId)
    .maybeSingle();
  if (!profile || profile.is_blocked) return Response.json({ error: "on_hold" }, { status: 403 });
  return { supabase, userId };
}
