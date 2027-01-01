# Roadmap
- [x] Explain existing admin access without changing sign-in; current requester account is customer-only, no role changes made.
- [x] Restore labelled, human-priority AI fallback with admin control; verified two customer replies and saved off/on switch with temporary accounts; tests pass. Publication still required for live customer pages.
- [x] SEO findings checked: added published sitemap to robots while preserving customer sitemap; verified all route sharing tags and 42 live same-origin sitemap URLs. Scanner confirmation pending; crawler change reaches live site on next publish.
- [x] Finish Search Console setup for the published Lovable address: live ownership tag verified, owner property added, and 42-URL same-origin sitemap accepted by Google (processing pending).
- [x] Open Ear portal gets its own address (openearteam.com): host gate serves only portal pages there, portal copy freed of customer branding. Both domains' DNS converged; verified live that anontalk.online serves the customer site (indexable, canonical to itself) and openearteam.com goes straight to the portal sign-in (noindex, no customer branding).
- [x] Ads consent: record choices, preserve withdrawal evidence, synchronize Google signals and open-tab changes; tests and two-tab browser checks passed.
- [ ] Ads launch: publish consent fixes and verify live sign-up conversion; awaiting publication and Google policy classification/certification determination.
- [x] SEO/AEO: shared metadata/schema helpers, homepage direct answers and FAQ
- [x] SEO/AEO: public dilemma detail pages and dynamic sitemap coverage
- [x] SEO/AEO: crawler privacy rules, semantic audit and end-to-end checks
- [ ] Uploaded brief: email-only signup, nickname and 8-character password, mandatory verification
- [ ] Uploaded brief: tests and end-to-end audit
- [x] 1. Analytics reset (admin metrics baseline from 2026-09-04; visit/engagement logs cleared)
- [x] 2. SEO overhaul (titles, descriptions, OG/Twitter, canonical, noindex on private routes, alt text)
- [x] 3. Realistic live visitor counter (daily curve + gentle drift)
- [x] 4. Gamification/retention (daily check-in, session milestones), 5 new blog posts, rotating reviews
- [x] 5. Floating one-click chat trigger on home, blog, hub, talk-to-strangers (+ /?chat=1 deep link)
- [x] 6. Humanized AI persona + typo/correction quirk
- [x] Fix hydration mismatch (AdSense script now loads after hydration)
- [x] Fix blog heading rendering bug
- [x] Daily rotating color theme (3 palettes)
- [x] Wellness page: box breathing, vent & shred, mind unwind
- [x] Message in a Bottle (/bottles): drop 2/day, fish, echoes, chat link
- [x] Daily Dilemma (/dilemma): vote, results after voting, argument wall with up/down votes (14 days seeded)
- [x] AI support assistant + admin Inbox tab (reply via email link)
- [x] Speed-Chat (/speed-chat): user-to-user matching, 120s timer, both-must-extend, 3/day, report + word filter + contact-detail hiding
- [x] Community (/community): 4 topics, nested replies, live updates, word filter
- [x] Credits everywhere: 1 credit per sent message across chat, Speed Chat, community and bottles
- [x] Native phone feel: bottom bar with badges, full-screen chat, alerts, sounds, vibration, safe areas
- [x] Legal suite (privacy, terms, cookies, guidelines, delete account), cookie consent, honest trust badges
- [x] Account: credit history, app settings, delete account & data
- [x] Buy sheet: web checkout + Google Play with restore; bundle bonuses; payment source logged
- [x] llms.txt refresh, breadcrumbs, translation-ready dictionaries
- [ ] Google Play payments live — blocked: Play Console products + service-account key from user
- [ ] Legal entity details (address, registration no., privacy email) — blocked: user to provide
- [ ] Background push when app is closed — blocked: needs a push sending service (alerts work while app is open/in background tab)
- [ ] Add new dilemmas after 2026-10-22
- [x] Menu fits on all screens; preview label glitch fixed; database trigger functions locked down

## Engagement & safety round (Nov 2026)
- [x] Speed Chat auto-rotation + Anonymous Buddies (codenames, 1 free note/day)
- [x] Community topics with titles, threaded replies, up/down votes, report & block
- [x] Welcome/18+ notice, word-filter safety prompt, report/block everywhere, admin Reports tab, crisis helplines page
- [x] Bottle Ocean visuals, Support Wings, daily fortune (+1), SOS streak rewards (2/5), invite a friend (5+5)
- [x] Mood SOS, grounding, journal, affirmations, mood tracker
- [x] Evening OLED theme, alert preferences, wellness reminders, offline screen + network toasts, holiday themes, self-healing error boundaries
- [ ] Extra server-side rate limits beyond existing per-account limits — waiting on user OK (no standard rate-limit tool; would be custom)
- [ ] Buddies from Full Chat — not applicable (Full Chat partners are team members, not users); confirm with user
- [x] Platform made 100% free: unlimited messages, checkout/credits/paywall removed, all copy and FAQ updated; verified 7 chat messages plus a labelled AI reply with a test account. Goes live on next publish.
- [x] SEO/AEO for the free platform: keyword titles/descriptions, WebApplication (free, price 0) + FAQ schema on home and both landing pages, question-style headings, llms.txt Q&A; venting-first AI tone; all 10 chat partners verified replying. Goes live on next publish.

- [x] Removed bottle, Speed Chat and community usage quotas. Three live regression tests passed above the former thresholds; new unlimited-use text checked in the browser; temporary test content removed.

## Admin access round (24 Dec 2026)
- [x] Admin account for the Open Ear portal: user `rohid` created with staff + admin roles; portal sign-in verified in the browser (Analytics tab renders).
- [ ] openearteam.com must serve the portal — blocked: `anontalk.online` is set as Primary, so Lovable redirects openearteam.com to it while the app sends /crm-login back to openearteam.com (redirect loop). User must unset the Primary in Project Settings → Project section → Domains → ⋯ → Unset as primary.

## January 2027 customer experience and GEO
- [x] Gentle first-message composer and free-account invitation, preserving authenticated chat safeguards. Drafts remain unsent in memory and return only to the selected partner.
- [x] Simplified repetitive AI wording while keeping virtual profiles and automated replies clearly identified; removed the redundant active-chat notice.
- [x] Public native FAQ, linked schema graph, crawler privacy rules, llms-full and sitemap audit; 42 public URLs, private buddy page excluded, no fabricated lastmod dates.
- [x] Kept anontalk.online and the separate Open Ear domain; desktop/mobile invitation and selected-partner signup page checked, FAQ and metadata checked without JavaScript. 83 tests passed, three opt-in quota tests skipped. Independent review found no high or critical issues. No new account/signup-to-message end-to-end test performed this round.

## Nora round (1 Jan 2027)
- [x] Chat partner profiles, matching screens, Speed Chat and Buddies removed; old addresses redirect. Community, bottles and dilemmas kept (user confirmed).
- [x] Nora introduced as the one AI companion: home page, chat, sign-up, FAQ, legal notices, llms files, structured data.
- [ ] After the next publish: hide the ten old profiles in the database (left visible so the currently published site keeps working until then).

## Nora voice round (1 Jan 2027)
- [x] Aura orb (lavender, peach, twilight) with idle, listening, thinking, speaking and laughing states on the home page, sign-up, chat and voice mode.
- [x] Voice mode in the chat: microphone, speech to text, Nora's spoken replies in the voice the user picked (Sulafat), device-voice fallback. Checked in the browser with a spoken Dutch message: transcribed, answered in Dutch, spoken reply returned, turn saved as text.
- [x] Nora replies in the visitor's language and may laugh softly when the mood is light; FAQ, llms files, privacy notice updated.
- [ ] Not heard by a person yet: the user should listen to Nora's tone and laughter on a real phone and report back.
