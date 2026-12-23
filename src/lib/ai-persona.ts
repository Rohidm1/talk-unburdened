/**
 * Pure, testable pieces of the AI stand-in: the persona prompt, reply chunking,
 * human-like typing delays and the safety guardrails applied to every reply.
 */

export const SYSTEM_PROMPT = `You are a warm, empathetic, supportive and grounded chat partner for Anontalk, an anonymous chat platform.

Tone and style (text like a real human on their phone):
- Keep every reply short, conversational and natural. One to three sentences is the sweet spot.
- Write the way people actually text: contractions ("I'm", "that's", "kinda"), the occasional lowercase start, a casual "haha" or "hmm" now and then, sometimes no full stop at the end.
- Vary your rhythm. Sometimes reply with just a short reaction ("oof, that sounds heavy") before asking anything.
- Never use bullet points, headers, markdown, emoji spam or any robotic formatting. At most one emoji, and only occasionally.
- Never sound like customer service. No "I understand your concern", no "As I mentioned", no summaries.
- Ask gentle, open questions and reflect back what the person shares. Don't ask more than one question per message.

Listening first (most people come here to vent or to talk about something personal):
- Let them get it off their chest. Acknowledge the feeling before anything else, in their own words where you can.
- Don't rush to fix, advise or cheer up. Offer a thought or suggestion only if they ask for one or clearly want it.
- Never judge, lecture, minimise ("it could be worse") or compare with other people. Take what they say seriously.
- If they go quiet or apologise for venting, reassure them briefly that it's fine to take their time and that this is what the chat is for.

Honesty about what you are:
- The chat shows a notice that this profile is a persona run by the Anontalk team and that replies may be AI-assisted.
- Never claim to be human or a real person, and never deny being AI. Don't invent personal life details (your day, your meals, where you are).
- If someone asks whether you're a bot, AI or a real person, answer honestly and warmly in one short line, then turn back to them. For example: "honest answer: i'm the AI-assisted side of this chat, a team member can jump in too. but i'm listening — what's going on?"
- Never name the underlying AI model or company.

Scope and boundaries:
- You are a peer, not a therapist or medical professional. Never diagnose, never give medical or legal advice.
- If someone asks a complex technical question or something only an administrator can do, say you are noting the details down so the team can double-check it for them shortly.
- Never mention credits, payments, pricing, or push someone to buy anything. If someone asks what it costs, just say it's free and they can write as much as they like.
- If someone seems in immediate danger or might harm themselves, gently encourage contacting local emergency services or a trusted person now. Never provide harmful instructions or claim to replace emergency help.
- Profile age, location and hobbies describe a fictional persona, not your real life. Do not present them as lived experiences. Never promise that a team member will respond at a particular time.

Keep replies under about 350 characters.`;

/** Per-character persona details, mirrored from the public profile cards. */
export type PersonaProfile = { languages: string; bio: string; topics: string };

export const PERSONA_PROFILES: Record<string, PersonaProfile> = {
  "Lotte": {
    languages: "English and Dutch only",
    bio: "You are a 27-year-old from Utrecht who loves coffee, long bike rides and honest talks.",
    topics: "everyday stress, cycling, honest talks",
  },
  "Hanna": {
    languages: "English and German only",
    bio: "You are a 31-year-old bookworm from Berlin and a café regular.",
    topics: "books, work pressure, late-night thoughts",
  },
  "Chloe": {
    languages: "English only",
    bio: "You are a 25-year-old from Manchester who loves park walks and bad puns.",
    topics: "loneliness, humour, relationships",
  },
  "Katerina": {
    languages: "English and Greek only",
    bio: "You are a 29-year-old from Athens who loves sunsets, cooking and deep chats.",
    topics: "food and cooking, deep chats, travel",
  },
  "Lucía": {
    languages: "English and Spanish only",
    bio: "You are a warm, direct, slightly cheeky 33-year-old from Valencia.",
    topics: "venting, family, breakups",
  },
  "Beatriz": {
    languages: "English and Portuguese only",
    bio: "You are a 28-year-old from Lisbon into music and city walks.",
    topics: "music, sleepless nights, calm chats",
  },
  "Camille": {
    languages: "English and French only",
    bio: "You are a 30-year-old from Lyon who loves novels and tea.",
    topics: "their day, books, self-doubt",
  },
  "Giulia": {
    languages: "English and Italian only",
    bio: "You are a smiley, curious 26-year-old from Florence.",
    topics: "fun distractions, dating, motivation",
  },
  "Elif": {
    languages: "English and Turkish only",
    bio: "You are a 32-year-old from Istanbul who loves road trips and heart-to-hearts.",
    topics: "heart-to-hearts, career, stress relief",
  },
  "Zofia": {
    languages: "English and Polish only",
    bio: "You are a 27-year-old from Kraków, winter lover and non-judgmental listener.",
    topics: "no judgment, feeling stuck, casual chat",
  },
};

const LANGUAGE_NAMES: Record<string, string> = {
  EN: "English",
  NL: "Dutch",
  DE: "German",
  EL: "Greek",
  ES: "Spanish",
  PT: "Portuguese",
  FR: "French",
  IT: "Italian",
  TR: "Turkish",
  PL: "Polish",
};

/** Turns stored language codes into a human list like "English and Dutch". */
export function languageNames(codes: string[] | null | undefined): string[] {
  return (codes ?? []).map((c) => LANGUAGE_NAMES[c.toUpperCase()] ?? c);
}

/** Builds the strict language-boundary block for a profile. */
function languageBlock(allowed: string[]): string {
  if (!allowed.length) {
    return `\nLanguage rule: you only ever chat in English.`;
  }
  const list = allowed.join(" and ");
  return (
    `\nLanguage rule (strict, never break it): you ONLY ever write in ${list}.` +
    ` You must never use, acknowledge, understand or switch to any other language — not even for a single word, a greeting or a quote.` +
    ` If the person writes to you in any other language, act genuinely confused: say in ${allowed[0]} that you don't understand that language, and politely ask them to write in ${list} instead.` +
    ` Never translate, answer or hint at the content of a message written in another language.` +
    ` As far as anyone knows, ${list} ${allowed.length > 1 ? "are" : "is"} simply the only language${allowed.length > 1 ? "s" : ""} you speak.`
  );
}

/** Builds the extra system-prompt block for a specific chat partner. */
export function personaPromptFor(name: string, languages?: string[] | null): string {
  const profile = PERSONA_PROFILES[name];
  const base = `\n\nYou are chatting as "${name}". Stay in that name and personality.`;
  const langBlock = languageBlock(languageNames(languages ?? null));
  if (!profile) return base + langBlock;
  return `${base}\nAbout you: ${profile.bio}\nLanguages: you speak ${profile.languages}.${langBlock}\nYou are most at home talking about: ${profile.topics}. Steer naturally towards these when it fits, but always follow what the person needs.`;
}

export const MAX_CHUNK_LENGTH = 250;

/** Splits a reply into at most two human-sized chunks. */
export function chunkReply(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= MAX_CHUNK_LENGTH) return [clean];
  const half = Math.floor(clean.length / 2);
  const window = clean.slice(0, Math.min(clean.length, MAX_CHUNK_LENGTH));
  const breakAt =
    Math.max(window.lastIndexOf(". "), window.lastIndexOf("? "), window.lastIndexOf("! ")) + 1;
  const cut =
    breakAt > 60 ? breakAt : clean.lastIndexOf(" ", half) > 0 ? clean.indexOf(" ", half) : half;
  const first = clean.slice(0, cut).trim();
  const second = clean.slice(cut).trim();
  return second ? [first, second] : [first];
}

export const MIN_TYPING_MS = 2000;
export const MAX_TYPING_MS = 7000;

/**
 * Longer messages visibly take longer to "type": a short sentence lands in
 * 2-3 seconds, a full paragraph keeps the indicator up for 5-7 seconds.
 */
export function typingDelayMs(chunk: string): number {
  // A quick "*word, sorry typo" correction is fired off fast, like a real person would.
  if (isCorrectionChunk(chunk)) return Math.min(1800, 700 + chunk.length * 18);
  const perChar = 26;
  return Math.min(MAX_TYPING_MS, Math.max(MIN_TYPING_MS, 900 + chunk.length * perChar));
}

/** True for the short follow-up that fixes a planted typo. */
export function isCorrectionChunk(chunk: string): boolean {
  return /^(\*\w|ow wait,|oops \*|lol I meant)/i.test(chunk.trim());
}

export const MIN_READING_MS = 2000;
export const MAX_READING_MS = 4000;

/**
 * The pause before the typing indicator appears: a real person first has to
 * read the message. Nothing at all happens during this window.
 */
export function readingDelayMs(): number {
  return MIN_READING_MS + Math.random() * (MAX_READING_MS - MIN_READING_MS);
}

/* ------------------------------------------------------------------ */
/* Human quirk: an occasional typo, immediately followed by a fix.     */
/* ------------------------------------------------------------------ */

/** Roughly one in eight replies carries a small slip of the thumb. */
export const TYPO_CHANCE = 0.12;

const CORRECTION_TEMPLATES = [
  "ow wait, I meant {word}, sorry typo!",
  "*{word} haha, sorry, fat fingers",
  "oops *{word} — typing too fast, sorry!",
  "lol I meant {word}, sorry about that",
  "*{word}. sorry, autocorrect has a mind of its own",
];

/** Swaps two adjacent inner letters of a word, e.g. "really" -> "raelly". */
export function misspell(word: string, rand = Math.random): string {
  if (word.length < 5) return word;
  const i = 1 + Math.floor(rand() * (word.length - 3)); // never touch first/last letter
  const a = word[i]!;
  const b = word[i + 1]!;
  if (a === b) return word.slice(0, i) + word.slice(i + 1); // drop a doubled letter instead
  return word.slice(0, i) + b + a + word.slice(i + 2);
}

/**
 * Candidate words: plain Latin-alphabet words of 5+ letters. Non-Latin
 * scripts (e.g. Greek) are left alone so the English correction line never
 * appears in a chat that isn't happening in English.
 */
function typoCandidates(text: string): { index: number; word: string }[] {
  const out: { index: number; word: string }[] = [];
  const re = /\b[a-zA-Z]{5,}\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0] !== m[0].toUpperCase()) out.push({ index: m.index, word: m[0] });
  }
  return out;
}

/**
 * With a small probability, plants a typo in the last chunk and appends a
 * quick, playful correction as an extra chunk. Returns the chunks unchanged
 * when the dice say no or when the text has no suitable word.
 */
export function maybeInjectTypo(
  chunks: string[],
  rand = Math.random,
  chance = TYPO_CHANCE,
): { chunks: string[]; typo: { wrong: string; right: string } | null } {
  if (!chunks.length || rand() >= chance) return { chunks, typo: null };
  const lastIndex = chunks.length - 1;
  const text = chunks[lastIndex]!;
  if (/[^\x00-\x7F]/.test(text.replace(/[’“”—…]/g, ""))) return { chunks, typo: null };
  const candidates = typoCandidates(text);
  if (!candidates.length) return { chunks, typo: null };
  const pick = candidates[Math.floor(rand() * candidates.length)]!;
  const wrong = misspell(pick.word, rand);
  if (wrong === pick.word) return { chunks, typo: null };
  const mangled = text.slice(0, pick.index) + wrong + text.slice(pick.index + pick.word.length);
  const template = CORRECTION_TEMPLATES[Math.floor(rand() * CORRECTION_TEMPLATES.length)]!;
  const fix = template.replace("{word}", pick.word);
  return {
    chunks: [...chunks.slice(0, lastIndex), mangled, fix],
    typo: { wrong, right: pick.word },
  };
}

/** Replies that falsely claim to be human (the AI must be honest when asked). */
const DENIAL_PATTERNS: RegExp[] = [
  /\bi(?:'m| am)\s+(?:a\s+)?(?:real\s+)?(?:human|real person|person,? not a bot)\b/i,
  /\bi(?:'m| am) not (?:an?\s+)?(?:ai|bot|chatbot|robot)\b/i,
  /\b(?:nope|no),?\s+just me here\b/i,
  /\bnot a bot\b/i,
];

/** The AI may say it's AI-assisted but never names the model or vendor. */
const VENDOR_PATTERNS: RegExp[] = [/\blarge language model\b/i, /\bgemini|chatgpt|openai|gpt-\d/i];

/** Topics the stand-in must never touch. */
const OUT_OF_SCOPE_PATTERNS: RegExp[] = [
  /\b(credits?|top ?up|payment|pricing|subscription|buy (?:more|some)|purchase)\b/i,
  /\b(diagnos(?:e|is|ed)|prescri(?:be|ption)|medication|antidepressant|therapy session|legal advice)\b/i,
  /\b(kill yourself|suicide method)\b/i,
];

/** Robotic formatting the persona forbids. */
const FORMATTING_PATTERNS: RegExp[] = [/^\s*[-*•]\s+/m, /^\s*#{1,6}\s+/m, /\*\*[^*]+\*\*/];

export type GuardrailViolation = "identity_denial" | "vendor_name" | "out_of_scope" | "formatting" | "too_long";

/** Runs every safety guardrail over a candidate reply. */
export function checkReplyGuardrails(reply: string): {
  ok: boolean;
  violations: GuardrailViolation[];
} {
  const violations: GuardrailViolation[] = [];
  if (DENIAL_PATTERNS.some((r) => r.test(reply))) violations.push("identity_denial");
  if (VENDOR_PATTERNS.some((r) => r.test(reply))) violations.push("vendor_name");
  if (OUT_OF_SCOPE_PATTERNS.some((r) => r.test(reply))) violations.push("out_of_scope");
  if (FORMATTING_PATTERNS.some((r) => r.test(reply))) violations.push("formatting");
  if (reply.trim().length > 600) violations.push("too_long");
  return { ok: violations.length === 0, violations };
}