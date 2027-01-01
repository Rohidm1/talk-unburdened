import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { spokenText } from "@/lib/nora-voice";

const input = z.object({ messageId: z.string().uuid() });

/**
 * Returns Nora's spoken version of one of her own stored messages. The caller
 * never supplies text: the message is read with the caller's own access, so
 * only a reply in their own chat can be voiced.
 */
export const Route = createFileRoute("/api/nora-voice")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateRequest } = await import("@/lib/request-auth.server");
        const user = await authenticateRequest(request);
        if (user instanceof Response) return user;
        const parsed = input.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
        const { data: message } = await user.supabase
          .from("chat_messages")
          .select("body, is_ai, sender_role")
          .eq("id", parsed.data.messageId)
          .maybeSingle();
        if (!message || !message.is_ai || message.sender_role === "client") {
          return Response.json({ error: "not_found" }, { status: 404 });
        }
        if (!spokenText(message.body)) return Response.json({ error: "empty" }, { status: 422 });
        const { speakAsNora, voiceFailure } = await import("@/lib/nora-voice.server");
        try {
          const audio = await speakAsNora(message.body);
          return audio.toResponse({ headers: { "Cache-Control": "private, no-store" } });
        } catch (error) {
          return voiceFailure(error, "nora-voice");
        }
      },
    },
  },
});
