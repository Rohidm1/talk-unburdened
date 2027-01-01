import { Link } from "@tanstack/react-router";
import { directAnswer, homeAnswers, homeTopics } from "@/data/home-answers";

export function DirectAnswer() {
  return (
    <section aria-labelledby="about-anontalk" className="border-y border-border bg-secondary/20">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 md:py-16">
        <h2 id="about-anontalk" className="font-display text-2xl font-semibold md:text-3xl">Where can I vent for free and anonymously?</h2>
        <p className="mt-4 max-w-3xl leading-relaxed text-muted-foreground">{directAnswer}</p>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {homeTopics.map(({ question, answer }) => (
            <article key={question}>
              <h3 className="font-display text-lg font-semibold">{question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{answer}</p>
            </article>
          ))}
        </div>
        <nav aria-label="Explore Anontalk" className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-primary">
          <Link to="/vent-anonymously" className="underline underline-offset-4">Vent anonymously</Link>
          <Link to="/bottles" className="underline underline-offset-4">Message bottles</Link>
          <Link to="/dilemma" className="underline underline-offset-4">Dilemmas</Link>
          <Link to="/blog" className="underline underline-offset-4">Blogs</Link>
        </nav>
      </div>
    </section>
  );
}

export function HomeFaq() {
  return (
    <section id="faq" aria-labelledby="home-faq-title" className="mx-auto w-full max-w-3xl px-5 py-16">
      <h2 id="home-faq-title" className="font-display text-2xl font-semibold md:text-3xl">Frequently asked questions about Anontalk</h2>
      <div className="mt-6">
        {homeAnswers.map(({ question, answer }) => (
          <details key={question} className="group border-b border-border py-4">
            <summary className="cursor-pointer font-display text-base font-semibold focus-visible:outline-2 focus-visible:outline-primary">
              <h3 className="inline">{question}</h3>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}