import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BadgeCheck,
  Check,
  EyeOff,
  Heart,
  LogOut,
  MessageCircle,
  MessageSquareHeart,
  Quote,
  Gift,
  Infinity as InfinityIcon,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CoffeeDonation } from "@/components/site/CoffeeDonation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { submitContactMessage } from "@/lib/contact.functions";
import { Link } from "@tanstack/react-router";
import { Reveal } from "@/components/site/Reveal";

export function TrustStrip() {
  const { t } = useTranslation();
  const items = [
    { icon: EyeOff, title: t("trust.p1t"), body: t("trust.p1d") },
    { icon: Gift, title: t("trust.p2t"), body: t("trust.p2d") },
    { icon: Heart, title: t("trust.p3t"), body: t("trust.p3d") },
    { icon: LogOut, title: t("trust.p4t"), body: t("trust.p4d") },
  ];

  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-16">
      <Reveal>
        <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
          {t("trust.title")}
        </h2>
      </Reveal>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, i) => (
          <Reveal key={item.title} delay={0.05 * i}>
            <div className="card-lift h-full rounded-3xl border border-border bg-card p-6">
              <item.icon className="size-5 text-primary" />
              <h3 className="mt-4 font-display text-base font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function HowItWorks() {
  const { t } = useTranslation();
  const steps = [
    { icon: UserRound, title: t("how.s1t"), body: t("how.s1d") },
    { icon: MessageSquareHeart, title: t("how.s2t"), body: t("how.s2d") },
    { icon: MessageCircle, title: t("how.s3t"), body: t("how.s3d") },
  ];

  return (
    <section id="how" className="mx-auto w-full max-w-6xl px-5 py-20">
      <Reveal>
        <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
          {t("how.title")}
        </h2>
        <p className="mt-3 max-w-xl text-muted-foreground">{t("how.subtitle")}</p>
      </Reveal>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.title} delay={0.07 * i}>
            <div className="card-lift h-full rounded-3xl border border-border bg-card p-6">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <s.icon className="size-5" />
              </div>
              <p className="mt-5 text-xs font-semibold tracking-widest text-muted-foreground">
                0{i + 1}
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function ChatIntro() {
  const { t } = useTranslation();
  const points = [t("chatIntro.point1"), t("chatIntro.point2"), t("chatIntro.point3")];

  return (
    <section className="mx-auto w-full max-w-6xl px-5 pb-4">
      <div className="rounded-3xl border border-border bg-card p-6 md:p-8">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <MessageCircle className="size-5" />
          </div>
          <h2 className="font-display text-xl font-semibold">{t("chatIntro.title")}</h2>
        </div>
        <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FreeForever() {
  const { t } = useTranslation();
  const points = [
    { icon: InfinityIcon, title: t("free.point1t"), body: t("free.point1d") },
    { icon: Gift, title: t("free.point2t"), body: t("free.point2d") },
    { icon: BadgeCheck, title: t("free.point3t"), body: t("free.point3d") },
  ];

  return (
    <section id="free" className="mx-auto w-full max-w-6xl px-5 py-20">
      <Reveal>
        <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
          {t("free.title")}
        </h2>
        <p className="mt-3 max-w-xl text-muted-foreground">{t("free.subtitle")}</p>
      </Reveal>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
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
      <Button asChild className="glow-cta mt-8">
        <a href="/#nora">{t("free.cta")}</a>
      </Button>
    </section>
  );
}

export function Faq() {
  const { t } = useTranslation();
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  return (
    <section id="faq" className="mx-auto w-full max-w-3xl px-5 py-20">
      <Reveal>
        <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
          {t("faq.title")}
        </h2>
        <p className="mt-3 text-muted-foreground">{t("faq.subtitle")}</p>
      </Reveal>
      <Accordion type="single" collapsible className="mt-8">
        {items.map((i) => (
          <AccordionItem key={i} value={`q${i}`} className="border-border">
            <AccordionTrigger className="text-left font-display text-base">
              {t(`faq.q${i}`)}
            </AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
              {t(`faq.a${i}`)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export function ContactSection() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ email: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const sendMessage = useServerFn(submitContactMessage);

  return (
    <section id="contact" className="mx-auto w-full max-w-3xl px-5 py-20">
      <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
        {t("contact.title")}
      </h2>
      <p className="mt-3 text-muted-foreground">{t("contact.subtitle")}</p>
      <form
        className="mt-8 grid gap-4 rounded-3xl border border-border bg-card p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          if (sending) return;
          setSending(true);
          try {
            await sendMessage({ data: form });
            toast.success(t("contact.sent"));
            setForm({ email: "", subject: "", message: "" });
          } catch {
            toast.error(t("contact.error"));
          } finally {
            setSending(false);
          }
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="email">{t("contact.email")}</Label>
          <Input
            id="email"
            type="email"
            required
            maxLength={255}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="subject">{t("contact.subject")}</Label>
          <Input
            id="subject"
            required
            maxLength={120}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="message">{t("contact.message")}</Label>
          <Textarea
            id="message"
            required
            maxLength={2000}
            rows={5}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
        </div>
        <Button type="submit" className="justify-self-start" disabled={sending}>
          {sending ? t("contact.sending") : t("contact.send")}
        </Button>
      </form>
    </section>
  );
}

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-border py-12">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 text-sm text-muted-foreground md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-display text-base font-semibold text-foreground">
            {t("footer.brand")}
          </p>
          <p className="mt-2 max-w-md">{t("footer.disclaimer")}</p>
          <p className="mt-3 max-w-md text-xs leading-relaxed">{t("onboarding.footerNotice")}</p>
          <CoffeeDonation />
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 md:justify-end">
          <a href="/#nora" className="transition-colors hover:text-foreground">
            {t("nav.profiles")}
          </a>
          <a href="/#free" className="transition-colors hover:text-foreground">
            {t("nav.pricing")}
          </a>
          <Link to="/blog" className="transition-colors hover:text-foreground">
            {t("nav.blog")}
          </Link>
          <a href="/#faq" className="transition-colors hover:text-foreground">
            {t("nav.faq")}
          </a>
          <a href="/#contact" className="transition-colors hover:text-foreground">
            {t("nav.contact")}
          </a>
        </nav>
      </div>
      <nav aria-label="Legal" className="mx-auto mt-8 w-full max-w-6xl px-5 text-sm text-muted-foreground">
        <h2 className="font-semibold text-foreground">Legal</h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
          {[
            { href: "/privacy", label: "Privacy Policy" },
            { href: "/terms", label: "Terms of Service" },
            { href: "/cookies", label: "Cookie & Data Statement" },
            { href: "/guidelines", label: "Community Guidelines" },
            { href: "/delete-account", label: "Delete account & data" },
          ].map(({ href, label }) => (
            <li key={href}>
              <a href={href} className="inline-flex min-h-12 items-center transition-colors hover:text-foreground">{label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mx-auto mt-8 w-full max-w-6xl px-5 text-xs text-muted-foreground">
        © {new Date().getUTCFullYear()} Anontalk · operated by Open Ear Collective. {t("footer.rights")}
      </div>
    </footer>
  );
}
