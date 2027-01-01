import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import "@/lib/i18n";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { ChatDialog } from "@/components/site/ChatDialog";
import { FirstMessageDialog } from "@/components/site/FirstMessageDialog";
import {
  ChatIntro,
  ContactSection,
  Footer,
  HowItWorks,
  FreeForever,
  TrustStrip,
} from "@/components/site/Sections";
import { FloatingChat } from "@/components/site/FloatingChat";
import { DailyCheckIn, SessionMilestones } from "@/components/site/Retention";
import { ParticleField } from "@/components/site/ParticleField";
import { XpLayer } from "@/components/site/XpLayer";
import { ProgressWidget } from "@/components/site/ProgressWidget";
import { FirstMatchBonus } from "@/components/site/Engagement";
import { logEngagement } from "@/lib/engagement";
import { playSfx } from "@/lib/sfx";
import { awardXp } from "@/lib/gamification";
import { NORA } from "@/data/nora";
import { NoraIntro } from "@/components/site/NoraIntro";
import { endChat, startChat } from "@/lib/chat.functions";
import { useAuth } from "@/hooks/useAuth";
import { AdSenseSlot } from "@/components/site/AdSenseSlot";

import { DirectAnswer, HomeFaq } from "@/components/site/HomeAnswers";
import { TrustBadges } from "@/components/site/TrustBadges";
import { DailyFortune } from "@/components/site/Rewards";
import { SosCard } from "@/components/site/SosCard";
import { homeTitle, homeDescription, homeAnswers } from "@/data/home-answers";
import { pageHead, jsonLd, homeGraphSchema } from "@/lib/seo";


export const Route = createFileRoute("/")({
  // `partner` is accepted only so links shared before Nora still open the chat.
  validateSearch: (search: Record<string, unknown>): { chat?: 1 } => ({
    ...(search["chat"] === 1 || search["chat"] === "1" || typeof search["partner"] === "string" ? { chat: 1 as const } : {}),
  }),
  head: () => ({
    ...pageHead({ title: homeTitle, description: homeDescription, path: "/" }),
    scripts: [jsonLd(homeGraphSchema(homeDescription, homeAnswers))],
  }),
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();
  const { chat: autoChat } = Route.useSearch();
  const { user, loading: authLoading } = useAuth();
  const start = useServerFn(startChat);
  const stop = useServerFn(endChat);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [guestOpen, setGuestOpen] = useState(false);

  /** Opens the conversation with Nora; visitors first write a draft. */
  async function talkToNora() {
    if (starting || sessionId) return;
    if (!user) {
      setGuestOpen(true);
      return;
    }
    playSfx("click");
    setStarting(true);
    try {
      const result = await start();
      if (!result.ok) {
        toast.error(
          result.reason === "blocked"
            ? "Your account is on hold."
            : "Nora can't be reached right now. Please try again in a moment.",
        );
        return;
      }
      awardXp(15, "+15 XP · new conversation");
      logEngagement("match_started", { sessionId: result.sessionId });
      setSessionId(result.sessionId);
    } catch {
      toast.error("The chat could not be started. Please refresh and try again.");
    } finally {
      setStarting(false);
    }
  }

  // `/?chat=1` (the chat button on other pages, or right after sign-up) opens Nora directly.
  const [autoStarted, setAutoStarted] = useState(false);
  useEffect(() => {
    if (autoStarted || authLoading) return;
    const pending = window.sessionStorage.getItem("at.pendingChat") === "1";
    if (!autoChat && !(pending && user)) return;
    setAutoStarted(true);
    window.sessionStorage.removeItem("at.pendingChat");
    if (autoChat) void navigate({ to: "/", search: {}, replace: true });
    void talkToNora();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoChat, autoStarted, authLoading, user]);

  async function handleChatEnd(_reason: "user" | "closed") {
    if (sessionId) {
      try {
        await stop({ data: { sessionId } });
      } catch {
        /* ignore */
      }
    }
    setSessionId(null);
  }

  return (
    <div className="relative min-h-screen font-body text-foreground">
      <ParticleField />
      <XpLayer />
      <SessionMilestones />
      <Header />
      <main>
        <Hero onStart={() => void talkToNora()} />

        <DirectAnswer />
        <TrustBadges />
        <div className="mx-auto grid w-full max-w-6xl gap-5 px-5 md:grid-cols-2">
          <DailyFortune compact />
          <SosCard />
        </div>

        <NoraIntro onStart={() => void talkToNora()} busy={starting} />

        <ChatIntro />
        <ProgressWidget />
        <HowItWorks />

        <section className="mx-auto max-w-4xl px-5 py-10">
          <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Sponsored
          </p>
          <AdSenseSlot
            client="ca-pub-5982787822958728"
            adSlot="8988406560"
            format="auto"
          />
        </section>

        <TrustStrip />
        <section className="mx-auto w-full max-w-6xl px-5 pb-6">
          <div className="grid gap-5 md:grid-cols-[1fr_1.4fr] md:items-stretch">
            <DailyCheckIn />
            <div className="glass flex flex-col justify-center rounded-3xl p-6 md:p-8">
              <h2 className="font-display text-2xl font-semibold">Ready when you are</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Nora is here whenever something is on your mind. No waiting, nothing to fill in,
                and it is completely free.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => void talkToNora()}
                  className="glow-cta inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02]"
                >
                  Talk to Nora now
                </button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Feel like you have no one to talk to?{" "}
                <Link
                  to="/blog/$slug"
                  params={{ slug: "no-one-to-talk-to" }}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Read what helps when you have no one to talk to
                </Link>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Just need to get something off your chest?{" "}
                <Link
                  to="/blog/$slug"
                  params={{ slug: "where-can-i-vent-anonymously" }}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Where to vent anonymously, honestly ranked
                </Link>
              </p>
            </div>
          </div>
        </section>
        <FreeForever />
        <HomeFaq />
        <ContactSection />
      </main>
      <Footer />

      {guestOpen ? <FirstMessageDialog onClose={() => setGuestOpen(false)} /> : null}

      <ChatDialog sessionId={sessionId} onEnd={handleChatEnd} />

      <FirstMatchBonus onStart={() => void talkToNora()} />

      {!sessionId ? <FloatingChat onStart={() => void talkToNora()} /> : null}
    </div>
  );
}
