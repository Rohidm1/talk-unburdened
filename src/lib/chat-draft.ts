/** Ephemeral draft: never written to browser storage or sent before sign-in. */
let pending: { partnerId: string; body: string } | null = null;

export function rememberChatDraft(partnerId: string, body: string) {
  pending = { partnerId, body: body.slice(0, 2000) };
}

export function takeChatDraft(partnerId: string): string {
  if (pending?.partnerId !== partnerId) return "";
  const body = pending.body;
  pending = null;
  return body;
}

export function clearChatDraft() { pending = null; }