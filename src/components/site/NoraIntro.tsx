import { ArrowRight, Clock, HeartHandshake, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/Reveal";
import { NORA } from "@/data/nora";
import { en } from "@/locales/en";

/** The home page introduction to Nora, Anontalk's one AI companion. */
export function NoraIntro({ onStart, busy }: { onStart: () => void; busy: boolean }) {
  const copy = en.nora;
  const points = [
    { icon: HeartHandshake, title: copy.p1t, body: copy.p1d },
    { icon: Clock, title: copy.p2t, body: copy.p2d },
    { icon: Lock, title: copy.p3t, body: copy.p3d },
  ];
  return (
    <section id="nora" aria-labelledby="nora-title" className="mx-auto w-full max-w-6xl px-5 py-16">
      <Reveal>
        <div className="glass grid gap-8 rounded-3xl p-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:p-10">
          <div className="relative mx-auto size-32 shrink-0 md:size-40">
            <span aria-hidden="true" className="absolute inset-0 animate-pulse rounded-full bg-primary/20 blur-2xl" />
            <img src={NORA.avatar} alt="" width={160} height={160} loading="lazy" className="relative size-full rounded-full" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">{copy.eyebrow}</p>
            <h2 id="nora-title" className="mt-2 font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {copy.title}
            </h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">{copy.body}</p>
            <Button size="lg" onClick={onStart} disabled={busy} className="glow-cta group mt-6">
              {copy.cta}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">{copy.note}</p>
          </div>
        </div>
      </Reveal>
      <div className="mt-5 grid gap-5 md:grid-cols-3">
        {points.map((point, i) => (
          <Reveal key={point.title} delay={0.05 * i}>
            <div className="card-lift h-full rounded-3xl border border-border bg-card p-6">
              <point.icon className="size-5 text-primary" />
              <h3 className="mt-4 font-display text-lg font-semibold">{point.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{point.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
