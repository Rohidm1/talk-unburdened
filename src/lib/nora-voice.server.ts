import { GatewayError, generateSpeech, transcribeAudio } from "@lovable.dev/ai-gateway";
import { NORA_VOICE, speechPrompt } from "@/lib/nora-voice";

/** Maps a voice service failure to a short, safe response for the browser. */
export function voiceFailure(error: unknown, scope: string): Response {
  if (error instanceof GatewayError) {
    console.error(`[${scope}] voice service failed`, error.code, error.httpStatus, error.ids);
    const status = error.httpStatus === 402 ? 402 : error.httpStatus === 429 ? 429 : 503;
    return Response.json({ error: "voice_unavailable" }, { status });
  }
  console.error(`[${scope}] unexpected failure`, error);
  return Response.json({ error: "voice_unavailable" }, { status: 500 });
}

/** Speaks one stored Nora message in her chosen voice. */
export async function speakAsNora(text: string) {
  return generateSpeech({
    model: "google/gemini-3.8-flash-tts",
    contents: [{ role: "user", parts: [{ text: speechPrompt(text) }] }],
    generationConfig: { speechConfig: { voiceConfig: { voice: NORA_VOICE } } },
  });
}

/** Turns a short recording into text, in whatever language was spoken. */
export async function transcribeRecording(file: Blob): Promise<string> {
  const result = await transcribeAudio({
    model: "openai/gpt-transcribe",
    file,
    response_format: "json",
  });
  return (typeof result === "string" ? result : result.text).trim();
}
