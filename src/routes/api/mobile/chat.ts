import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("listeners") }),
  z.object({ action: z.literal("start"), listenerId: z.string().uuid() }),
  z.object({
    action: z.literal("messages"),
    sessionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("send"),
    sessionId: z.string().uuid(),
    body: z.string().trim().min(1).max(2000),
  }),
  z.object({ action: z.literal("aiReply"), sessionId: z.string().uuid() }),
  z.object({ action: z.literal("heartbeat"), sessionId: z.string().uuid() }),
  z.object({ action: z.literal("end"), sessionId: z.string().uuid() }),
]);

type AuthenticatedUser = {
  supabase: ReturnType<typeof createClient<Database>>;
  userId: string;
};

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

async function authenticate(request: Request): Promise<AuthenticatedUser | Response> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!url || !key) {
    console.error("[mobile-chat] Supabase environment is not configured");
    return Response.json({ error: "Chat is temporarily unavailable." }, { status: 503 });
  }
  if (!token || token.split(".").length !== 3) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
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
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  return { supabase, userId };
}

function isResponse(value: AuthenticatedUser | Response): value is Response {
  return value instanceof Response;
}

async function handleChat(request: Request): Promise<Response> {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const input = parsed.data;

  if (input.action === "listeners") {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) {
      console.error("[mobile-chat] Supabase environment is not configured");
      return Response.json({ error: "Chat is temporarily unavailable." }, { status: 503 });
    }
    const client = createClient<Database>(url, key, {
      global: { fetch: createSupabaseFetch(key) },
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client
      .from("listeners")
      .select("id, display_name, avatar_key, bio_en, bio_nl, languages, topics_en, topics_nl, status")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (error) {
      console.error("[mobile-chat] Could not load chat partners", error);
      return Response.json({ error: "Chat partners could not be loaded." }, { status: 502 });
    }
    return Response.json({ listeners: data ?? [] });
  }

  const auth = await authenticate(request);
  if (isResponse(auth)) return auth;
  const { userId, supabase } = auth;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  try {
    switch (input.action) {
      case "start": {
        await supabaseAdmin.rpc("expire_stale_chats");
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("is_blocked")
          .eq("id", userId)
          .maybeSingle();
        if (!profile || profile.is_blocked) {
          return Response.json({ ok: false, reason: profile ? "blocked" : "busy" });
        }
        const { data: listener } = await supabaseAdmin
          .from("listeners")
          .select("id")
          .eq("id", input.listenerId)
          .eq("is_active", true)
          .maybeSingle();
        if (!listener) return Response.json({ ok: false, reason: "busy" });

        const { data: agentId, error: assignmentError } = await supabaseAdmin.rpc(
          "assign_chat_agent",
          { _listener_id: input.listenerId, _client_id: userId },
        );
        if (assignmentError) throw assignmentError;
        const { data: session, error } = await supabaseAdmin
          .from("chat_sessions")
          .insert({
            client_id: userId,
            listener_id: input.listenerId,
            agent_user_id: agentId ?? null,
            mode: "free",
            status: agentId ? "ringing" : "queued",
          })
          .select("id")
          .single();
        if (error) throw error;
        if (agentId) {
          const { error: routeError } = await supabaseAdmin
            .from("client_agent_routes")
            .upsert(
              { client_id: userId, listener_id: input.listenerId, agent_user_id: agentId },
              { onConflict: "client_id,listener_id" },
            );
          if (routeError) throw routeError;
        }
        const { logChatEvent } = await import("@/lib/chat.server");
        await logChatEvent(session.id, "request_received", "client", "New request received");
        return Response.json({ ok: true, sessionId: session.id });
      }

      case "messages": {
        const { data: rows, error } = await supabase
          .from("chat_messages")
          .select("id, sender_role, body, created_at, is_ai")
          .eq("session_id", input.sessionId)
          .order("created_at", { ascending: true })
          .limit(500);
        if (error) throw error;
        return Response.json({ messages: rows ?? [] });
      }

      case "send": {
        const { data: session } = await supabaseAdmin
          .from("chat_sessions")
          .select("id, client_id, status, ended_at")
          .eq("id", input.sessionId)
          .maybeSingle();
        if (
          !session ||
          session.client_id !== userId ||
          session.ended_at ||
          !["ringing", "queued", "active"].includes(session.status ?? "")
        ) {
          return Response.json({ ok: false, reason: "closed" });
        }
        const { data: outcome, error } = await supabaseAdmin.rpc("send_metered_chat_message", {
          _user_id: userId,
          _session_id: input.sessionId,
          _body: input.body,
        });
        if (error) throw error;
        const result = z.object({ ok: z.boolean(), reason: z.string().nullable() }).parse(outcome);
        if (result.ok) {
          const { markUserReplied } = await import("@/lib/ai-learning.server");
          await markUserReplied(input.sessionId, userId);
        }
        return Response.json(result);
      }

      case "aiReply": {
        const { generateAiReply } = await import("@/lib/ai-fallback.server");
        return Response.json(await generateAiReply(input.sessionId, userId));
      }

      case "heartbeat": {
        const { data: session } = await supabaseAdmin
          .from("chat_sessions")
          .select("id, client_id, status, answered_at, ended_at")
          .eq("id", input.sessionId)
          .eq("client_id", userId)
          .maybeSingle();
        if (!session) return Response.json({ answered: false, status: "missing" });
        if (session.ended_at) return Response.json({ answered: false, status: session.status });
        const { error } = await supabaseAdmin
          .from("chat_sessions")
          .update({ last_heartbeat_at: new Date().toISOString() })
          .eq("id", session.id);
        if (error) throw error;
        return Response.json({
          answered: !!session.answered_at,
          status: session.status ?? "ringing",
        });
      }

      case "end": {
        const { data: session } = await supabaseAdmin
          .from("chat_sessions")
          .select("id, client_id, listener_id, ended_at")
          .eq("id", input.sessionId)
          .eq("client_id", userId)
          .maybeSingle();
        if (!session || session.ended_at) return Response.json({ ended: false });
        const { error } = await supabaseAdmin
          .from("chat_sessions")
          .update({ status: "ended", ended_at: new Date().toISOString() })
          .eq("id", input.sessionId)
          .is("ended_at", null);
        if (error) throw error;
        const { logChatEvent } = await import("@/lib/chat.server");
        await logChatEvent(input.sessionId, "ended", "client", "Conversation ended by client");
        await supabaseAdmin.rpc("sync_listener_status", { _listener_id: session.listener_id ?? "" });
        return Response.json({ ended: true });
      }
      default:
        return Response.json({ error: "Unsupported request." }, { status: 400 });
    }
  } catch (error) {
    console.error("[mobile-chat] Request failed", error);
    return Response.json({ error: "The chat request could not be completed." }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/mobile/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const response = await handleChat(request);
        response.headers.set("Cache-Control", "no-store");
        return response;
      },
    },
  },
});
