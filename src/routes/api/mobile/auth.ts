import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("login"),
    email: z.string().trim().email(),
    password: z.string().min(1).max(256),
  }),
  z.object({
    action: z.literal("signup"),
    email: z.string().trim().email(),
    password: z.string().min(8).max(256),
    alias: z.string().trim().min(2).max(24),
  }),
  z.object({
    action: z.literal("refresh"),
    refreshToken: z.string().min(1).max(4096),
  }),
  z.object({
    action: z.literal("deleteAccount"),
    confirm: z.literal("DELETE"),
  }),
]);

const grantTypes = {
  login: "password",
  refresh: "refresh_token",
} as const;

function createSupabaseFetch(key: string): typeof fetch {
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

async function handleDeleteAccount(request: Request, url: string, key: string): Promise<Response> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token || token.split(".").length !== 3) {
    return Response.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }

  const supabase = createClient<Database>(url, key, {
    global: {
      fetch: createSupabaseFetch(key),
      headers: { Authorization: `Bearer ${token}` },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") {
    return Response.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }

  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if ((roles ?? []).some((r) => r.role === "staff" || r.role === "admin")) {
    return Response.json(
      { ok: false, error: "Team accounts can only be removed by an admin." },
      { status: 403 },
    );
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: contentError } = await supabaseAdmin.rpc("delete_user_content", {
      _user_id: userId,
    });
    if (contentError) {
      console.error("[mobile-auth] content deletion failed", contentError);
      return Response.json(
        { ok: false, error: "Your data could not be deleted. Please try again." },
        { status: 500 },
      );
    }
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authError) {
      console.error("[mobile-auth] account deletion failed", authError);
      return Response.json(
        { ok: false, error: "Your account could not be deleted. Please try again." },
        { status: 500 },
      );
    }
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[mobile-auth] deleteAccount failed", err);
    return Response.json(
      { ok: false, error: "Account deletion is temporarily unavailable." },
      { status: 500 },
    );
  }
}

export const Route = createFileRoute("/api/mobile/auth")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = requestSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) {
          console.error("[mobile-auth] Supabase environment is not configured");
          return Response.json(
            { error: "Authentication is temporarily unavailable." },
            { status: 503 },
          );
        }

        const input = parsed.data;
        if (input.action === "deleteAccount") {
          const response = await handleDeleteAccount(request, url, key);
          response.headers.set("Cache-Control", "no-store");
          return response;
        }

        const path =
          input.action === "signup"
            ? "/auth/v1/signup"
            : `/auth/v1/token?grant_type=${grantTypes[input.action]}`;
        const payload =
          input.action === "signup"
            ? { email: input.email, password: input.password, data: { alias: input.alias } }
            : input.action === "login"
              ? { email: input.email, password: input.password }
              : { refresh_token: input.refreshToken };

        try {
          const response = await fetch(new URL(path, url), {
            method: "POST",
            headers: { apikey: key, "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const body = await response.json().catch(() => ({}));
          if (!response.ok) {
            const message =
              typeof body?.msg === "string"
                ? body.msg
                : typeof body?.message === "string"
                  ? body.message
                  : "Authentication failed.";
            return Response.json({ error: message }, { status: response.status });
          }
          return Response.json(body, {
            status: response.status,
            headers: { "Cache-Control": "no-store" },
          });
        } catch (error) {
          console.error("[mobile-auth] Supabase request failed", error);
          return Response.json(
            { error: "Authentication service is unavailable." },
            { status: 502 },
          );
        }
      },
    },
  },
});
