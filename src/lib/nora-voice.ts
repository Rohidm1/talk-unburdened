/**
 * Pure helpers for Nora's speaking voice: what she is asked to say aloud and
 * how the orb should react. Nora only ever speaks text that is already stored
 * as one of her own chat messages.
 */

export const NORA_VOICE = "Sulafat";
export const MAX_SPOKEN_CHARS = 900;
export const MIN_RECORDING_BYTES = 1024;
export const MAX_RECORDING_BYTES = 6 * 1024 * 1024;

const LAUGHTER = /(?:\b(?:ha){2,}h?\b|\bhe(?:he)+\b|\bhi(?:hi)+\b|\b(?:ja){2,}\b|\blol\b|[😄😂🤣😆])/iu;

/** True when the text contains laughter, in any of the common spellings. */
export function hasLaughter(text: string): boolean {
  return LAUGHTER.test(text);
}

/** Removes emoji and formatting marks that a voice would stumble over. */
export function spokenText(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/[*_#`~]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SPOKEN_CHARS);
}

/** Direction for the voice model, followed by the exact words to say. */
export function speechPrompt(text: string): string {
  const laugh = hasLaughter(text)
    ? " Where the words laugh, let out a small, real, warm laugh instead of reading it."
    : "";
  return (
    "Style: a warm, gentle woman talking with someone she cares about on a quiet late-night call. " +
    "Soft, unhurried, with natural pauses and real feeling: tender and comforting when the words are heavy, " +
    "lighter and brighter when the mood lifts." +
    laugh +
    " Speak in the language the transcript is written in, with native pronunciation. Say only the transcript.\n\n" +
    "Transcript:\n" +
    spokenText(text)
  );
}

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "laughing";

/** The orb sparkles when Nora laughs and simply glows while she talks. */
export function speakingState(text: string): OrbState {
  return hasLaughter(text) ? "laughing" : "speaking";
}
