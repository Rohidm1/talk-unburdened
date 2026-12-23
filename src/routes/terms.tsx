import { createFileRoute } from "@tanstack/react-router";
import "@/lib/i18n";
import { en } from "@/locales/en";
import { LegalPage } from "@/components/site/LegalPage";
import { breadcrumbSchema, jsonLd, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/terms")({
  head: () => ({
    ...pageHead({
      title: "Terms of Service | Anontalk",
      description: "Anontalk terms: who can join, accounts, free use of the service, acceptable use and your consumer rights.",
      path: "/terms",
    }),
    scripts: [jsonLd(breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Terms of Service", path: "/terms" }]))],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="Anontalk is an 18+ peer conversation service run by Open Ear Collective, not professional advice or an emergency service. Anontalk is free to use: there is nothing to buy and no limit on messages. Be respectful, and know that chat partners use profile personas run by our team."
      sections={[
        {
          id: "service",
          title: "Who can use Anontalk",
          content: (
            <>
              <p>These terms govern your use of Anontalk, operated by Open Ear Collective. You must be at least 18. By using the service you agree to these terms and our <a href="/guidelines">Community Guidelines</a>.</p>
              <p>Conversations are with peers and are not professional advice. Anontalk is not an emergency service. In a crisis or immediate danger, call 112 or your local emergency number.</p>
            </>
          ),
        },
        {
          id: "accounts",
          title: "Accounts and who you talk to",
          content: (
            <>
              <p>Use a verified email address and keep one account per person. A nickname is enough; no real name is needed. Keep your sign-in details safe.</p>
              <p>{en.chat.aiTerms}</p>
            </>
          ),
        },
        {
          id: "free",
          title: "Anontalk is free",
          content: (
            <>
              <p>Anontalk is free to use. There are no credits, subscriptions or purchases, and there is no limit on the number of chat messages you send. This covers 1-on-1 chat, Speed Chat, the community, bottles, dilemmas and the wellness tools.</p>
              <p>To keep the community friendly, a few features have daily or per-minute posting limits. We may change or end features, and we will not charge you for the service without telling you first and asking for your agreement.</p>
              <p>Credits bought before the service became free are no longer needed. If you have a question about an earlier purchase, use the contact form. Nothing in these terms limits your statutory consumer rights.</p>
            </>
          ),
        },
        {
          id: "conduct",
          title: "Acceptable use",
          content: <p>Follow our <a href="/guidelines">Community Guidelines</a>. Do not harass, threaten, dox, spam, advertise, share contact details, post unlawful content or try to get around safety measures.</p>,
        },
        {
          id: "termination",
          title: "Suspension and ending your account",
          content: (
            <>
              <p>We may warn you, remove content, or suspend or close accounts for serious or repeated breaches, abuse, fraud or legal reasons.</p>
              <p>You can stop at any time and <a href="/delete-account">delete your account and data</a>.</p>
            </>
          ),
        },
        {
          id: "liability",
          title: "Availability and liability",
          content: <p>We aim for a reliable service but cannot guarantee uninterrupted availability or the accuracy of peer or team replies. To the extent the law allows, we are not liable for indirect losses. Nothing here excludes liability that cannot lawfully be excluded.</p>,
        },
        {
          id: "law",
          title: "Governing law and changes",
          content: (
            <>
              <p>Dutch law applies. If you are a consumer, the mandatory protections of your own country still apply.</p>
              <p>We may update these terms. We will publish the new version and update the date above. Questions? Use our <a href="/#contact">contact form</a>.</p>
            </>
          ),
        },
      ]}
    />
  );
}
