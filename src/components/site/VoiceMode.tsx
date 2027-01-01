import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NoraOrb } from "@/components/site/NoraOrb";
import { useNoraVoice } from "@/hooks/useNoraVoice";
import { speakingState, type OrbState } from "@/lib/nora-voice";
import { en } from "@/locales/en";

type Message = { id: string; sender_role: string; body: string; is_ai: boolean | null };
type Phase = "starting" | "listening" | "hearing" | "waiting" | "speaking" | "paused" | "blocked";

/**
 * A calm, call-like way to talk with Nora: speak, she answers aloud, repeat.
 * What is said is turned into text and sent like any typed message, so every
 * spoken turn is saved in the same conversation and passes the same checks.
 */
export function VoiceMode({
  messages,
  humanJoined,
  sendBody,
  onClose,
}: {
  messages: readonly Message[];
  humanJoined: boolean;
  sendBody: (body: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const copy = en.voice;
  const voice = useNoraVoice();
  const [phase, setPhase] = useState<Phase>("starting");
  const [said, setSaid] = useState("");
  const [heard, setHeard] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [laughing, setLaughing] = useState(false);
  const alive = useRef(true);
  const running = useRef(false);
  const latest = useRef(messages);
  latest.current = messages;

  const waitForReply = useCallback(async (known: Set<string>): Promise<Message | null> => {
    const deadline = Date.now() + 90000;
    while (alive.current && Date.now() < deadline) {
      const reply = latest.current.find((m) => !known.has(m.id) && m.sender_role !== "client");
      if (reply) return reply;
      await new Promise((resolve) => window.setTimeout(resolve, 300));
    }
    return null;
  }, []);

  /** One full turn: listen, send, hear Nora. Repeats until paused or closed. */
  const converse = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      while (alive.current) {
        setNote(null);
        setPhase("listening");
        const audio = await voice.listen();
        if (!alive.current) return;
        if (!audio) {
          setPhase("paused");
          return;
        }
        setPhase("hearing");
        let text = "";
        try {
          text = await voice.transcribe(audio);
        } catch {
          setNote(copy.listenError);
          setPhase("paused");
          return;
        }
        if (!alive.current) return;
        if (!text) continue;
        setSaid(text);
        const known = new Set(latest.current.map((m) => m.id));
        setPhase("waiting");
        if (!(await sendBody(text))) {
          setNote(copy.notSent);
          setPhase("paused");
          return;
        }
        const reply = await waitForReply(known);
        if (!alive.current) return;
        if (!reply) {
          setNote(copy.noReply);
          setPhase("paused");
          return;
        }
        setHeard(reply.body);
        if (!reply.is_ai) {
          // A team member wrote: their words are shown, never spoken in Nora's voice.
          setNote(copy.humanJoined);
          setPhase("paused");
          return;
        }
        setLaughing(speakingState(reply.body) === "laughing");
        const used = await voice.speak(reply.id, reply.body, speakingState(reply.body) === "laughing", () => {
          if (alive.current) setPhase("speaking");
        });
        if (!alive.current) return;
        if (used === "device") setNote(copy.deviceVoice);
      }
    } finally {
      running.current = false;
    }
  }, [voice, sendBody, waitForReply, copy]);

  useEffect(() => {
    alive.current = true;
    void voice.prepare().then((result) => {
      if (!alive.current) return;
      if (result === "ready") void converse();
      else {
        setNote(result === "denied" ? copy.micDenied : copy.unsupported);
        setPhase("blocked");
      }
    });
    return () => {
      alive.current = false;
      voice.release();
    };
    // Voice mode starts once, from the tap that opened it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (humanJoined && phase !== "paused" && phase !== "blocked") setNote(copy.humanJoined);
  }, [humanJoined, phase, copy.humanJoined]);

  const orb: OrbState =
    phase === "listening"
      ? "listening"
      : phase === "hearing" || phase === "waiting" || phase === "starting"
        ? "thinking"
        : phase === "speaking"
          ? laughing
            ? "laughing"
            : "speaking"
          : "idle";
  const status =
    phase === "listening"
      ? copy.listening
      : phase === "hearing"
        ? copy.hearing
        : phase === "waiting"
          ? copy.thinking
          : phase === "speaking"
            ? copy.speaking
            : phase === "starting"
              ? copy.starting
              : phase === "blocked"
                ? copy.blocked
                : copy.paused;

  const tapOrb = () => {
    if (phase === "listening") voice.stopListening(true);
    else if (phase === "speaking") voice.stopSpeaking();
    else if (phase === "paused") void converse();
  };

  return (
    <div
      role="region"
      aria-label={copy.title}
      className="absolute inset-0 z-20 flex flex-col items-center justify-between gap-6 bg-background/95 px-6 pb-[calc(env(safe-area-inset-bottom)_+_1.5rem)] pt-[calc(env(safe-area-inset-top)_+_1.5rem)] backdrop-blur"
    >
      <div className="text-center">
        <p className="font-display text-lg font-semibold">{copy.title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{copy.subtitle}</p>
      </div>

      <div className="flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-center gap-6">
        <button
          type="button"
          onClick={tapOrb}
          disabled={phase === "blocked" || phase === "starting" || phase === "hearing" || phase === "waiting"}
          aria-label={
            phase === "listening" ? copy.tapDone : phase === "speaking" ? copy.tapSkip : copy.tapSpeak
          }
          className="rounded-full outline-hidden transition active:scale-95 focus-visible:ring-3 focus-visible:ring-ring"
        >
          <NoraOrb state={orb} levelRef={voice.levelRef} className="size-44 sm:size-56" />
        </button>
        <p aria-live="polite" className="text-center font-display text-base">
          {status}
        </p>
        <div className="no-scrollbar max-h-40 w-full space-y-2 overflow-y-auto text-center text-sm">
          {said ? (
            <p className="text-muted-foreground">
              <span className="sr-only">{copy.youSaid} </span>“{said}”
            </p>
          ) : null}
          {heard && phase !== "hearing" ? (
            <p className="leading-relaxed text-foreground">
              <span className="sr-only">{copy.noraSaid} </span>
              {heard}
            </p>
          ) : null}
          {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        </div>
      </div>

      <div className="flex w-full max-w-md flex-col items-center gap-3">
        <p className="text-center text-xs text-muted-foreground">
          {phase === "listening" ? copy.hintListening : phase === "paused" ? copy.hintPaused : copy.hint}
        </p>
        <div className="flex w-full items-center justify-center gap-3">
          {phase === "paused" ? (
            <Button onClick={() => void converse()} className="min-w-0 flex-1">
              <Mic className="size-4" />
              {copy.tapSpeak}
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose} className="min-w-0 flex-1">
            <Keyboard className="size-4" />
            {copy.backToText}
          </Button>
        </div>
      </div>
    </div>
  );
}
