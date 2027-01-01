import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { NORA } from "@/data/nora";
import { en } from "@/locales/en";
import { rememberChatDraft, clearChatDraft } from "@/lib/chat-draft";

export function FirstMessageDialog({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const [invited, setInvited] = useState(false);
  const copy = en.onboarding;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) { clearChatDraft(); onClose(); } }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-3xl border-border bg-card sm:max-w-md">
        <DialogHeader>
          <img src={NORA.avatar} alt="" width={56} height={56} className="mb-2 size-14 rounded-full" />
          <DialogTitle className="font-display text-2xl">{invited ? copy.continueTitle : copy.title}</DialogTitle>
          <DialogDescription>{invited ? copy.continueDescription : copy.description}</DialogDescription>
        </DialogHeader>
        {!invited ? (
          <form onSubmit={(event) => { event.preventDefault(); if (draft.trim()) setInvited(true); }} className="space-y-4">
            <label htmlFor="first-message" className="block text-sm font-medium">{copy.label}</label>
            <Textarea id="first-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} required className="min-h-32" placeholder={copy.placeholder} />
            <p className="text-xs text-muted-foreground">{copy.unsent}</p>
            <Button type="submit" disabled={!draft.trim()} className="w-full">{copy.next}</Button>
          </form>
        ) : (
          <>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>{copy.free}</li><li>{copy.nickname}</li><li>{copy.history}</li>
            </ul>
            <p className="text-xs text-muted-foreground">{copy.draftPrivacy}</p>
            <Button asChild className="w-full">
              <Link to="/auth" search={{ chat: 1 }} onClick={() => { rememberChatDraft(NORA.id, draft.trim()); onClose(); }}>{copy.create}</Link>
            </Button>
            <Button variant="ghost" onClick={() => setInvited(false)}>{copy.edit}</Button>
          </>
        )}
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">{copy.disclosure}</p>
      </DialogContent>
    </Dialog>
  );
}