import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Delivery is controlled durably by the admin setting and guarded database RPCs. */
export const AI_REPLIES_ENABLED = true;

export const requestAiReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid(), kind: z.enum(["reply", "opener"]).default("reply") }).parse(input))
  .handler(async ({ data, context }) => {
    const skip = (reason: string) => ({ ok: false as const, reason, chunks: [] as string[] });
    // No unsolicited openers: only reply to a persisted customer message.
    if (data.kind === "opener") return skip("not_needed");
    const { generateAiReply } = await import("@/lib/ai-fallback.server");
    return generateAiReply(data.sessionId, context.userId);
  });
