import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SYSTEM_PROMPT, checkReplyGuardrails, personaPromptFor } from "@/lib/ai-persona";

export async function generateAiReply(sessionId: string, userId: string) {
  const skip = (reason: string) => ({ ok: false as const, reason, chunks: [] as string[] });
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return skip("configuration");
  const { data: jobId, error: reserveError } = await supabaseAdmin.rpc("reserve_ai_reply", {
    _session_id: sessionId,
    _client_id: userId,
  });
  if (reserveError) throw new Error("Could not check reply availability");
  if (!jobId) return skip("not_needed");
  const fail = async (reason: string) => {
    await supabaseAdmin.from("ai_reply_jobs").update({ status: "failed" }).eq("id", jobId);
    return skip(reason);
  };
  const { data: session } = await supabaseAdmin
    .from("chat_sessions")
    .select("listener_id")
    .eq("id", sessionId)
    .single();
  const { data: listener } = session?.listener_id
    ? await supabaseAdmin
        .from("listeners")
        .select("display_name,languages")
        .eq("id", session.listener_id)
        .maybeSingle()
    : { data: null };
  // Only include the requested customer's conversation in the model context.
  const history: { sender_role: string; body: string }[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data: rows, error } = await supabaseAdmin
      .from("chat_messages")
      .select("sender_role,body")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + 499);
    if (error) return fail("unavailable");
    history.push(...(rows ?? []));
    if (!rows || rows.length < 500) break;
  }
  const messages = [
    { role: "system", content: SYSTEM_PROMPT + personaPromptFor(listener?.display_name ?? "your chat partner", listener?.languages) },
    ...history.map((message) => ({
      role: message.sender_role === "client" ? "user" : "assistant",
      content: message.body,
    })),
  ];
  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({ model: "google/gemini-3.8-flash", messages }),
    });
    if (!response.ok) {
      if ([401, 402, 403, 404].includes(response.status)) {
        await supabaseAdmin.from("app_settings").upsert({
          key: "ai_fallback_paused",
          value: `AI service paused (${response.status}). Check service access and credits, then re-enable fallback.`,
          updated_at: new Date().toISOString(),
        });
      }
      return fail(response.status === 429 ? "rate_limited" : "unavailable");
    }
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text || !checkReplyGuardrails(text).ok) return fail("unavailable");
    const { data: delivered, error } = await supabaseAdmin.rpc("deliver_ai_reply", {
      _job_id: jobId,
      _body: text,
    });
    if (error) return fail("unavailable");
    return delivered ? { ok: true as const, reason: null, chunks: [text] } : skip("not_needed");
  } catch {
    return fail("unavailable");
  }
}
