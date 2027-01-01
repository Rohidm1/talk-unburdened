import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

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
]);

const grantTypes = {
  login: "password",
  refresh: "refresh_token",
} as const;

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
          return Response.json({ error: "Authentication is temporarily unavailable." }, { status: 503 });
        }

        const input = parsed.data;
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
          return Response.json({ error: "Authentication service is unavailable." }, { status: 502 });
        }
      },
    },
  },
});
