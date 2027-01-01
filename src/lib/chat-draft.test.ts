import { beforeEach, describe, expect, it } from "vitest";
import { clearChatDraft, rememberChatDraft, takeChatDraft } from "./chat-draft";

describe("first-message draft", () => {
  beforeEach(clearChatDraft);
  it("restores a draft only to its selected partner and only once", () => {
    rememberChatDraft("sam", "I need to talk about work.");
    expect(takeChatDraft("alex")).toBe("");
    expect(takeChatDraft("sam")).toBe("I need to talk about work.");
    expect(takeChatDraft("sam")).toBe("");
  });
  it("keeps the existing 2000-character message boundary", () => {
    rememberChatDraft("sam", "a".repeat(2001));
    expect(takeChatDraft("sam")).toHaveLength(2000);
  });
  it("can discard an unsent draft", () => {
    rememberChatDraft("sam", "Private thought");
    clearChatDraft();
    expect(takeChatDraft("sam")).toBe("");
  });
});