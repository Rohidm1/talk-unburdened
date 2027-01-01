import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import "@/lib/i18n";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { ListenerCard } from "@/components/site/ListenerCard";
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
import { Reveal } from "@/components/site/Reveal";
import { ParticleField } from "@/components/site/ParticleField";
import { XpLayer } from "@/components/site/XpLayer";
import { ProgressWidget } from "@/components/site/ProgressWidget";
import { ComplimentDialog } from "@/components/site/ComplimentDialog";
import {
  MatchingRadar,
  MoodDialog,
  type DepthId,
  type MoodId,
} from "@/components/site/MatchFlow";
import { IcebreakerQuiz } from "@/components/site/IcebreakerQuiz";
import { FirstMatchBonus } from "@/components/site/Engagement";
import { logEngagement } from "@/lib/engagement";
import { playSfx } from "@/lib/sfx";
import { awardXp } from "@/lib/gamification";
import { listeners as fallbackListeners, type Listener } from "@/data/listeners";
import { endChat, startChat } from "@/lib/chat.functions";
import { listPublicListeners } from "@/lib/listeners.functions";
import { useAuth } from "@/hooks/useAuth";
import { AdSenseSlot } from "@/components/site/AdSenseSlot";

import { DirectAnswer, HomeFaq } from "@/components/site/HomeAnswers";
import { TrustBadges } from "@/components/site/TrustBadges";
import { DailyFortune } from "@/components/site/Rewards";
import { SosCard } from "@/components/site/SosCard";
import { homeTitle, homeDescription, homeAnswers } from "@/data/home-answers";
import { pageHead, jsonLd, homeGraphSchema } from "@/lib/seo";


export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { chat?: 1; partner?: string } => ({
    ...(search["chat"] === 1 || search["chat"] === "1" ? { chat: 1 as const } : {}),
    ...(typeof search["partner"] === "string" && /^[\w-]{1,40}$/.test(search["partner"]) ? { partner: search["partner"] } : {}),
  }),
  head: () => ({
    ...pageHead({ title: homeTitle, description: homeDescription, path: "/" }),
    scripts: [jsonLd(homeGraphSchema(homeDescription, homeAnswers))],
  }),
  component: HomePage,
});

function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { chat: autoChat, partner: partnerParam } = Route.useSearch();
  const { user, loading: authLoading } = useAuth();
  const fetchListeners = useServerFn(listPublicListeners);
  const start = useServerFn(startChat);
  const stop = useServerFn(endChat);

  const [activeListener, setActiveListener] = useState<Listener | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pending, setPending] = useState<Listener | null>(null);
  const [guestListener, setGuestListener] = useState<Listener | null>(null);
  const [mood, setMood] = useState<MoodId | null>(null);
  const [depth, setDepth] = useState<DepthId | null>(null);
  const [searching, setSearching] = useState(false);
  const [quizFor, setQuizFor] = useState<string | null>(null);
  const [compliment, setCompliment] = useState<string | null>(null);

  const publicListeners = useQuery({
    queryKey: ["public-listeners"],
    queryFn: () => fetchListeners(),
  });

  const listenersOnline = useMemo(() => {
    const rowsByName = new Map((publicListeners.data ?? []).map((row) => [row.display_name, row]));
    return fallbackListeners.flatMap((listener) => {
      const row = rowsByName.get(listener.displayName);
      if (!row) return [];
      // A stand-in always covers the chat when no agent is around, so a
      // profile is never shown as offline.
      return [{ ...listener, id: row.id, status: row.status === "offline" ? "online" : row.status }];
    });
  }, [publicListeners.data]);

  async function handleChat(listener: Listener) {
    if (!user) {
      setGuestListener(listener);
      return;
    }
    playSfx("click");
    setPending(listener);
  }

  /** One-click start: picks whoever is free right now. */
  function quickChat() {
    const pool = listenersOnline.filter((l) => l.status === "online");
    const pick = (pool.length ? pool : listenersOnline)[
      Math.floor(Math.random() * Math.max(1, (pool.length ? pool : listenersOnline).length))
    ];
    if (!pick) {
      document.getElementById("listeners")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    void handleChat(pick);
  }

  // `/?chat=1` (from the floating button on other pages) opens the flow directly.
  const [autoStarted, setAutoStarted] = useState(false);
  useEffect(() => {
    if (!autoChat || autoStarted || authLoading || listenersOnline.length === 0) return;
    setAutoStarted(true);
    void navigate({ to: "/", search: {}, replace: true });
    quickChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoChat, autoStarted, authLoading, listenersOnline.length]);

  // After sign-up, reopen the chat partner the visitor originally tapped.
  const [partnerStarted, setPartnerStarted] = useState(false);
  useEffect(() => {
    if (partnerStarted || authLoading || !user || listenersOnline.length === 0) return;
    const wanted = partnerParam ?? window.sessionStorage.getItem("at.pendingPartner");
    if (!wanted) return;
    setPartnerStarted(true);
    window.sessionStorage.removeItem("at.pendingPartner");
    const match = listenersOnline.find((l) => l.id === wanted);
    if (partnerParam) void navigate({ to: "/", search: {}, replace: true });
    if (match) void handleChat(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerParam, partnerStarted, authLoading, user, listenersOnline.length]);

  async function startMatched(listener: Listener) {
    setSearching(true);
    const minRadar = new Promise((r) => window.setTimeout(r, 2200));
    setActiveListener(listener);
    try {
      const result = await start({ data: { listenerId: listener.id } });
      await minRadar;
      setSearching(false);
      if (!result.ok) {
        setActiveListener(null);
        if (result.reason === "blocked") {
          toast.error("Your account is on hold.");
        } else {
          toast.error("No chat partner is available right now. Please try again in a moment.");
        }
        return;
      }
      playSfx("match");
      awardXp(15, "+15 XP · new match");
      logEngagement("match_started", { mood, depth, sessionId: result.sessionId });
      setQuizFor(listener.displayName);
      setSessionId(result.sessionId);
    } catch {
      setSearching(false);
      setActiveListener(null);
      toast.error("The chat could not be started. Please refresh and try again.");
    }
  }

  async function handleChatEnd(_reason: "user" | "closed") {
    const partner = activeListener?.displayName ?? null;
    if (sessionId) {
      try {
        await stop({ data: { sessionId } });
      } catch {
        /* ignore */
      }
      if (partner) setCompliment(partner);
    }
    setActiveListener(null);
    setSessionId(null);
  }

  return (
    <div className="relative min-h-screen font-body text-foreground">
      <ParticleField />
      <XpLayer />
      <SessionMilestones />
      <Header />
      <main>
        <Hero
          onStart={() =>
            document.getElementById("listeners")?.scrollIntoView({ behavior: "smooth" })
          }
        />

        <DirectAnswer />
        <TrustBadges />
        <div className="mx-auto grid w-full max-w-6xl gap-5 px-5 md:grid-cols-2">
          <DailyFortune compact />
          <SosCard />
        </div>

        <section id="listeners" className="mx-auto max-w-6xl px-5 py-16">
          <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold sm:text-3xl">
                {t("listeners.title")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("listeners.subtitle")}</p>
            </div>
            <span className="shrink-0 rounded-full border border-border bg-card px-3 py-1 text-sm">
              100% free
            </span>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listenersOnline.map((l: Listener, i: number) => (
              <Reveal key={l.id} delay={0.05 * (i % 3)}>
                <ListenerCard listener={l} onChat={() => handleChat(l)} />
              </Reveal>
            ))}
          </div>
        </section>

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
                One tap connects you with whoever is free right now. No profile to fill in, no
                queue, and it is completely free.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={quickChat}
                  className="glow-cta inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02]"
                >
                  Chat with someone now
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

      {guestListener ? <FirstMessageDialog key={guestListener.id} listener={guestListener} onClose={() => setGuestListener(null)} /> : null}

      <ChatDialog
        listener={activeListener}
        sessionId={searching || quizFor ? null : sessionId}
        onEnd={handleChatEnd}
      />

      <IcebreakerQuiz
        open={quizFor !== null}
        partnerName={quizFor ?? ""}
        onDone={() => setQuizFor(null)}
      />

      <MoodDialog
        open={pending !== null}
        onCancel={() => setPending(null)}
        onPick={(m, d) => {
          const listener = pending;
          setMood(m);
          setDepth(d);
          setPending(null);
          logEngagement("mood_selected", { mood: m });
          logEngagement("depth_selected", { mood: m, depth: d });
          if (listener) void startMatched(listener);
        }}
      />

      <MatchingRadar
        open={searching}
        mood={mood}
        partnerName={activeListener?.displayName}
        onCancel={() => {
          setSearching(false);
          setActiveListener(null);
          logEngagement("match_skipped", { mood, depth });
        }}
      />

      <ComplimentDialog
        open={compliment !== null}
        partnerName={compliment ?? ""}
        onClose={() => setCompliment(null)}
      />

      <FirstMatchBonus
        onStart={() =>
          document.getElementById("listeners")?.scrollIntoView({ behavior: "smooth" })
        }
      />

      {!activeListener && !searching ? <FloatingChat onStart={quickChat} /> : null}
    </div>
  );
}
