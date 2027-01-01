export const SITE_URL = "https://anontalk.online";

export type Answer = { question: string; answer: string };

export function pageHead({ title, description, path, type = "website", language = "en", noindex = false }: {
  title: string; description: string; path: string; type?: string; language?: string; noindex?: boolean;
}) {
  const url = new URL(path, SITE_URL).href;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:locale", content: language === "nl" ? "nl_NL" : "en_US" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "robots", content: noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large" },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

export function jsonLd(schema: Record<string, unknown>) {
  return { type: "application/ld+json", children: JSON.stringify(schema).replace(/</g, "\\u003c") };
}

export function faqSchema(answers: readonly Answer[]) {
  return {
    "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "en",
    mainEntity: answers.map(({ question, answer }) => ({
      "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

export const organizationSchema = {
  "@context": "https://schema.org", "@type": "Organization", "@id": `${SITE_URL}/#organization`,
  name: "Anontalk", url: SITE_URL,
  description: "A free place for adults to vent and talk under a nickname, without judgment. Everyday conversation, not professional advice.",
};

export function websiteSchema(description: string) {
  return {
    "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`,
    name: "Anontalk", url: SITE_URL, description, inLanguage: "en", isAccessibleForFree: true,
    publisher: { "@id": organizationSchema["@id"] },
  };
}

/** One linked graph; FAQ content comes from the same source as the visible page. */
export function homeGraphSchema(description: string, answers: readonly Answer[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationSchema, websiteSchema(description), webApplicationSchema(description), {
      ...faqSchema(answers), "@id": `${SITE_URL}/#faq`,
      isPartOf: { "@id": `${SITE_URL}/#website` },
    }].map(({ "@context": _context, ...node }) => node),
  };
}

/** The service as a free web app, so search and answer engines can state it costs nothing. */
export function webApplicationSchema(description: string, path = "/") {
  return {
    "@context": "https://schema.org", "@type": "WebApplication", "@id": `${SITE_URL}/#webapp`,
    name: "Anontalk", url: new URL(path, SITE_URL).href, description, inLanguage: "en",
    applicationCategory: "SocialNetworkingApplication", operatingSystem: "Any (web browser)",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD", availability: "https://schema.org/InStock" },
    featureList: [
      "Free chat with Nora, a supportive AI companion, under a nickname",
      "Voice mode: speak out loud and hear Nora answer in a warm voice",
      "Nora replies in the language you write or speak in",
      "Vent and talk about personal matters with no message limit",
      "Available 24/7 with replies within moments",
      "Community board, message bottles, dilemmas and wellness tools",
    ],
    audience: { "@type": "PeopleAudience", suggestedMinAge: 18 },
    publisher: { "@id": organizationSchema["@id"] },
  };
}

export function blogSchema(post: { slug: string; title: string; excerpt: string; date: string; updated?: string }) {
  const url = `${SITE_URL}/blog/${encodeURIComponent(post.slug)}`;
  return {
    "@context": "https://schema.org", "@type": "BlogPosting", "@id": `${url}#article`,
    headline: post.title, description: post.excerpt, datePublished: post.date, dateModified: post.updated ?? post.date, inLanguage: "en",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@type": "Organization", name: "Anontalk", url: SITE_URL },
    publisher: { "@id": organizationSchema["@id"] },
  };
}
export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: new URL(path, SITE_URL).href,
    })),
  };
}
