import { useEffect, useRef, useState } from "react";
import { alertUser } from "@/lib/native";
import { confirmSafeToSend } from "@/lib/safety";
import { openReport } from "@/components/site/ReportDialog";
import { markSeen } from "@/hooks/useBadges";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Flag, Dices, Mic, SendHorizonal, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { chatHeartbeat, listChatMessages, sendChatMessage } from "@/lib/chat.functions";
import { rollIcebreaker } from "@/lib/icebreakers";
import { isMuted, playSfx, setMuted } from "@/lib/sfx";
import { addChatSeconds, awardXp, completeQuest } from "@/lib/gamification";
import { logEngagement } from "@/lib/engagement";
import { NORA } from "@/data/nora";
import { requestAiReply } from "@/lib/ai-fallback.functions";
import { en } from "@/locales/en";
import { takeChatDraft } from "@/lib/chat-draft";
import { NoraOrb } from "@/components/site/NoraOrb";
import { VoiceMode } from "@/components/site/VoiceMode";

export function ChatDialog({
  sessionId,
  onEnd,
}: {
  sessionId: string | null;
  onEnd: (reason: "user" | "closed") => void;
}) {
  const beat = useServerFn(chatHeartbeat);
  const send = useServerFn(sendChatMessage);
  const fetchMessages = useServerFn(listChatMessages);
  const reply = useServerFn(requestAiReply);
  const replyBusy = useRef(false);

  const [answered, setAnswered] = useState(false);
  const [connected, setConnected] = useState(false);
  const [userSpoke, setUserSpoke] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [sent, setSent] = useState(0);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const turnRef = useRef(0);
  const draftSession = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const open = !!sessionId;
  const partnerName = NORA.name;

  useEffect(() => {
    setMutedState(isMuted());
  }, []);

  const messages = useQuery({
    queryKey: ["chat-messages", sessionId],
    queryFn: () => sessionId ? fetchMessages({ data: { sessionId } }) : Promise.resolve([]),
    enabled: open,
    refetchInterval: 2000,
  });

  useEffect(() => {
    if (!open) return;
    setAnswered(false);
    setPartnerTyping(false);
    setNotice(null);
    setConnected(false);
    setUserSpoke(false);
    setVoiceOpen(false);
    if (draftSession.current !== sessionId) {
      draftSession.current = sessionId;
      const saved = takeChatDraft(NORA.id);
      setDraft(saved);
    }
    turnRef.current += 1;
  }, [sessionId, open]);

  // Phase 1 → Phase 2: a short, natural connecting beat before the chat opens up.
  useEffect(() => {
    if (!open) return;
    const delay = 1500 + Math.random() * 1500;
    const id = window.setTimeout(() => setConnected(true), delay);
    return () => window.clearTimeout(id);
  }, [open, sessionId]);

  useEffect(() => {
    if (!open || !sessionId) return;
    let stop = false;
    const tick = async () => {
      try {
        const status = await beat({ data: { sessionId } });
        if (stop) return;
        setAnswered(status.answered);
        if (status.status === "missing" || status.status === "ended") onEnd("closed");
      } catch {
        /* a dropped beat is retried on the next interval */
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 10000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [open, sessionId, beat, onEnd]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.data?.length, partnerTyping]);

  // Time spent chatting today feeds the mystery box progress.
  useEffect(() => {
    if (open) markSeen("chat");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => addChatSeconds(15), 15000);
    return () => window.clearInterval(id);
  }, [open]);

  // A soft chime whenever a reply lands.
  const lastCount = useRef(0);
  useEffect(() => {
    const list = messages.data ?? [];
    if (list.length > lastCount.current && lastCount.current > 0) {
      const last = list[list.length - 1];
      if (last && last.sender_role !== "client") {
        setNotice(null);
        alertUser({ title: "New message", body: "Nora replied.", url: "/?chat=1", tag: "chat", kind: "chat" });
        markSeen("chat");
      }
    }
    lastCount.current = list.length;
  }, [messages.data]);

  // Poll only unresolved customer turns. The server reserves each turn once and
  // rechecks human priority at delivery; no client-supplied AI text is persisted.
  useEffect(() => {
    if (!open || !sessionId || answered) return;
    const last = messages.data?.at(-1);
    if (!last || last.sender_role !== "client") return;
    let stopped = false;
    const tick = async () => {
      if (replyBusy.current) return;
      replyBusy.current = true;
      setPartnerTyping(true);
      try {
        const result = await reply({ data: { sessionId } });
        if (!stopped) {
          if (result.ok) { setNotice(null); await messages.refetch(); }
          else if (result.reason !== "not_needed") setNotice(en.chat.aiError);
        }
      } catch { if (!stopped) setNotice(en.chat.aiError); }
      finally { replyBusy.current = false; if (!stopped) setPartnerTyping(false); }
    };
    void tick();
    const interval = window.setInterval(() => void tick(), 5000);
    return () => { stopped = true; window.clearInterval(interval); setPartnerTyping(false); };
  }, [open, sessionId, answered, messages.data?.at(-1)?.id, reply]);

  // A human takeover immediately clears the automatic-reply hint.
  useEffect(() => {
    if (answered) {
      turnRef.current += 1;
      setPartnerTyping(false);
    }
  }, [answered]);

  /** Sends one customer message, typed or spoken, through the same checks. */
  const sendBody = async (body: string, restoreDraft: boolean): Promise<boolean> => {
    if (!body || !sessionId || sending) return false;
    if (!(await confirmSafeToSend(body))) return false;
    setSending(true);
    if (restoreDraft) setDraft("");
    setUserSpoke(true);
    playSfx("send");
    try {
      const result = await send({ data: { sessionId, body } });
      if (!result.ok) {
        if (restoreDraft) setDraft(body);
        if (result.reason === "closed") {
          toast.error("This chat has ended.");
          onEnd("closed");
        } else {
          toast.error("Your message could not be sent. Please try again.");
        }
        return false;
      }
      await messages.refetch();
      setNotice(null);
      setSent((n) => {
        const next = n + 1;
        if (next === 5) {
          completeQuest("chat5");
          awardXp(25, "+25 XP · quest complete");
        } else {
          awardXp(5, "+5 XP");
        }
        return next;
      });
      if (!answered) setNotice(en.chat.aiWaiting);
      return true;
    } catch {
      if (restoreDraft) setDraft(body);
      toast.error("Your message could not be sent. Please try again.");
      return false;
    } finally {
      setSending(false);
    }
  };

  const submit = () => sendBody(draft.trim(), true);
  const speakBody = (body: string) => sendBody(body.trim().slice(0, 2000), false);

  return (
    <>
    <Dialog open={open} onOpenChange={(v) => !v && onEnd("user")}>
      <DialogContent className="fixed inset-0 left-0 top-0 z-50 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-background p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:max-w-none [&>button.absolute]:hidden">
        <DialogHeader className="sticky top-0 z-10 border-b border-border bg-background/90 px-2 py-2 backdrop-blur">
          <DialogTitle className="flex items-center justify-between gap-2 font-display">
            <span className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Close chat"
                onClick={() => onEnd("user")}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition active:scale-90 hover:bg-secondary"
              >
                <ArrowLeft className="size-5" />
              </button>
              <span className="relative shrink-0">
                <NoraOrb state={partnerTyping ? "thinking" : draft.trim() ? "listening" : "idle"} className="size-10" />
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-background ${connected ? "bg-success" : "animate-pulse bg-primary"}`}
                />
              </span>
              <span className="flex min-w-0 flex-col text-left">
                <span className="truncate text-base">{partnerName}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {answered ? en.chat.humanStatus : en.chat.aiStatus}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-2">
              {sessionId ? (
                <button
                  type="button"
                  aria-label="Report this conversation"
                  onClick={() => openReport({ type: "chat", id: sessionId, canBlock: false })}
                  className="rounded-full border border-border p-1.5 text-muted-foreground hover:text-destructive"
                >
                  <Flag className="size-4" />
                </button>
              ) : null}
              <button
                type="button"
                aria-label={muted ? "Unmute sounds" : "Mute sounds"}
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  setMutedState(next);
                  if (!next) playSfx("click");
                }}
                className="rounded-full border border-border p-1.5 text-muted-foreground hover:text-foreground"
              >
                {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
            </span>
          </DialogTitle>
        </DialogHeader>
        <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
          <div className="mx-auto max-w-md rounded-3xl border border-border bg-card/60 p-5 text-center">
            <NoraOrb className="mx-auto block size-16" />
            <p className="mt-3 font-display text-base font-semibold">{en.chat.welcomeTitle}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{en.chat.welcomeBody}</p>
          </div>
          {(messages.data ?? []).map((m) => (
            <div
              key={m.id}
              className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                m.sender_role === "client"
                  ? "ml-auto bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {m.sender_role !== "client" ? <span className="mb-1 block text-[11px] text-muted-foreground">{m.is_ai ? en.chat.aiLabel : en.chat.humanLabel}</span> : null}
              {m.body}
            </div>
          ))}

          {partnerTyping ? (
            <div className="flex w-fit items-center gap-1 rounded-2xl bg-secondary px-4 py-3">
              <span className="size-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.2s]" />
              <span className="size-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.1s]" />
              <span className="size-2 animate-bounce rounded-full bg-muted-foreground" />
              <span className="ml-2 text-xs text-muted-foreground">{partnerName} is typing…</span>
            </div>
          ) : null}

          {notice ? (
            <p className="rounded-2xl bg-secondary/40 px-4 py-2 text-xs text-muted-foreground">
              {notice}
            </p>
          ) : null}
          <div ref={bottomRef} />
        </div>

        <div className="flex items-center gap-2 border-t border-border p-4">
          <Button
            size="icon"
            variant="outline"
            aria-label="Roll an icebreaker"
            title="Roll an icebreaker"
            className="neon-glow shrink-0"
            onClick={() => {
              playSfx("dice");
              setDraft((d) => rollIcebreaker(d));
              completeQuest("icebreaker");
              awardXp(10, "+10 XP · icebreaker");
              logEngagement("icebreaker_dice", { sessionId });
            }}
          >
            <Dices className="size-4" />
          </Button>
          <Input
            value={draft}
            maxLength={2000}
            disabled={sending}
            placeholder="Type your message…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
          />
          <Button
            size="icon"
            variant="outline"
            aria-label={en.voice.open}
            title={en.voice.open}
            className="shrink-0 border-primary/60 text-primary"
            onClick={() => setVoiceOpen(true)}
          >
            <Mic className="size-4" />
          </Button>
          <Button
            size="icon"
            aria-label={en.chat.send}
            className="shrink-0"
            disabled={sending || !draft.trim()}
            onClick={() => void submit()}
          >
            <SendHorizonal className="size-4" />
          </Button>
          <Button variant="outline" className="shrink-0 max-sm:hidden" onClick={() => onEnd("user")}>
            End
          </Button>
        </div>
        {voiceOpen && sessionId ? (
          <VoiceMode
            messages={messages.data ?? []}
            humanJoined={answered}
            sendBody={speakBody}
            onClose={() => setVoiceOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
    </>
  );
}
