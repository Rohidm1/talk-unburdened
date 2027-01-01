import { createFileRoute } from "@tanstack/react-router";
import { MAX_RECORDING_BYTES, MIN_RECORDING_BYTES } from "@/lib/nora-voice";

/**
 * Turns a signed-in customer's short recording into text. The recording is not
 * stored; the text comes back to the browser and is sent like any typed message.
 */
export const Route = createFileRoute("/api/nora-listen")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateRequest } = await import("@/lib/request-auth.server");
        const user = await authenticateRequest(request);
        if (user instanceof Response) return user;
        const type = (request.headers.get("content-type") ?? "").split(";")[0] ?? "";
        if (!/^audio\/(webm|mp4|ogg|wav|mpeg)$/.test(type)) {
          return Response.json({ error: "invalid" }, { status: 415 });
        }
        const bytes = await request.arrayBuffer();
        if (bytes.byteLength < MIN_RECORDING_BYTES) return Response.json({ text: "" });
        if (bytes.byteLength > MAX_RECORDING_BYTES) {
          return Response.json({ error: "too_long" }, { status: 413 });
        }
        const extension = type.split("/")[1] === "mpeg" ? "mp3" : type.split("/")[1];
        const { transcribeRecording, voiceFailure } = await import("@/lib/nora-voice.server");
        try {
          const text = await transcribeRecording(new File([bytes], `speech.${extension}`, { type }));
          return Response.json({ text: text.slice(0, 2000) }, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          return voiceFailure(error, "nora-listen");
        }
      },
    },
  },
});
