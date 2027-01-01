import { describe, expect, it } from "vitest";
import { hasLaughter, speakingState, speechPrompt, spokenText } from "./nora-voice";

describe("Nora's voice", () => {
  it("recognises laughter in several languages and leaves plain text alone", () => {
    expect(hasLaughter("Haha, that is a good one")).toBe(true);
    expect(hasLaughter("jajaja qué bueno")).toBe(true);
    expect(hasLaughter("hihi, grappig")).toBe(true);
    expect(hasLaughter("That sounds really heavy.")).toBe(false);
    expect(hasLaughter("ja, dat klopt")).toBe(false);
  });

  it("sparkles only when she laughs", () => {
    expect(speakingState("Hehe, fair enough")).toBe("laughing");
    expect(speakingState("I'm here, take your time.")).toBe("speaking");
  });

  it("says only the message, without emoji or formatting", () => {
    expect(spokenText("I'm **here** 💛  for you")).toBe("I'm here for you");
    const prompt = speechPrompt("Haha, okay 😄");
    expect(prompt.endsWith("Transcript:\nHaha, okay")).toBe(true);
    expect(prompt).toContain("warm laugh");
    expect(speechPrompt("That sounds hard.")).not.toContain("warm laugh");
  });
});
