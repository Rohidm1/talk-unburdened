<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Customer chat sends use the service-only atomic message RPC, coupling the hold check, usage counting and message insertion so they cannot be bypassed.
- Account verification wraps server functions after the managed token attacher; keep the generated authentication files untouched.

- Public content metadata uses route head() and shared SEO/schema helpers; never add a competing head manager or root-level social images.
- Public dilemma detail pages and the sitemap read only prompt columns through a publishable server client; exclude future prompts and paginate sitemap queries without exposing participant data.
- Sitemap origins use an explicit published-origin match with the customer-domain fallback, preserving custom-domain coverage and excluding preview hosts.

- The platform is free: no action spends credit and the app has no paywall or balance UI. The only payment is the voluntary footer donation (`src/lib/donation.ts`, fixed amount set on the server, anonymous, unlocks nothing), so nothing may depend on having donated. The shared database spend function only enforces account holds and counts usage, so keep new actions calling it rather than adding charges.
- Optional analytics, engagement logging and ads run only after cookie consent; essential storage is always allowed.
- Google Ads tag and conversions live only in `src/lib/google-ads.ts` (loaded by one root component): one tag, consent-gated, events never replayed after a later accept — so ad measurement stays single-sourced and compliant.
- Cookie choices retain versioned, timestamped browser-local history; settings never clear the active choice, and the root Google Ads listener broadcasts cross-tab changes to all consent consumers to make withdrawal immediate.
- The phone bottom bar sets a `--nav-offset` CSS variable; any new fixed-bottom element must offset by it.
- UI text lives in per-language dictionaries under src/locales (English is the source type); new languages are added there, not inline.
- Pre-send safety uses the free on-device word filter (`confirmSafeToSend`) on every user-composed message; the database triggers remain the enforcement layer (masking, slur blocking, per-account limits). No AI moderation.
- Rewards (daily fortune, SOS streaks, referrals) are recorded only inside security-definer database functions that are idempotent per day/person; the UI never promises credits for them.
- Reports and blocks go through one `report_content` function feeding the admin Reports tab; matching, bottles and community views must respect `user_blocks`.
- Global overlays (SOS, safety prompt, report sheet, welcome, offline, holiday theme) mount once in the root inside `SafeBoundary` and are opened via window events.
- Nora (`src/data/nora.ts`, one `listeners` row) is the only chat counterpart: every chat starts unassigned and Nora replies, with no matching or agent queue. She is always presented as an AI companion, never as a person; a team member who steps in from the portal is labelled as such. Service-only reserve/deliver RPCs guard each turn against duplicates, human takeover and the durable admin switch. Never accept client-supplied AI reply text or retrieve other customers' conversations.

- Nora's voice mode is turn-based: speech is transcribed (`/api/nora-listen`) and sent through the normal chat send, and `/api/nora-voice` speaks only a stored Nora message looked up by id with the caller's own access, never client-supplied text, so voice cannot bypass chat safeguards or act as an open speech service. Recordings and audio are not stored. Nora replies in the visitor's language; the site UI stays in the locale dictionaries.

- The team/admin workspace lives only at `/crm` (Open Ear portal, components in `src/components/portal`); chat routing rules live in `src/lib/portal-rules.ts` and the `assign_chat_agent`/`claim_next_chat` database functions, so keep both in sync.
- The Open Ear portal has its own address, separate from the customer site (`PORTAL_HOSTS` in `src/lib/portal-host.ts`): that host renders only portal pages, never customer content, tracking or customer branding; keep portal copy free of customer-site names.
