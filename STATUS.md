# STATUS — diet-tracker

Entries before 2026-09, the pre-trim Next list (incl. completed items) and
older verification records live in `docs/logs/STATUS-archive-2026-07.md`.
Keep this file under 200 lines: Now (latest 3) / Next / Blockers / Key
decisions / Last verified (latest 2) — move older entries to the archive.

## Now
- **2026-11-27 merged to `main`: #26 (Next 16.4.6, `17f7fe6`) then #25
  (Gemini pin → `gemini-3.5-flash-lite`, `06dc32b`).** Production deploy
  created **2026-11-26T22:03Z (11-27 07:03 JST)**, status success; prod
  `/` + `/login` 200. **Study data split point for the model change.**
  Not yet: merge `main` into #21 / #22 / #24 (#24 conflicts with the
  `lib/recommend-prompt.ts` extraction); #29→#30→#31 retarget to `main`.
- **2026-11-27 UX P0 core loop** (`ux/p0-core-loop`, on `refactor/core-loop`;
  draft PR, base #24). Audit + proposal: `docs/ux-audit/` (TOP10 with
  file:line, P1/P2 written up but not built). Home = today card (kcal +
  P/F/C vs goals + chips) → one deterministic next step
  (`lib/next-action.ts`) → 4 meal slots with "log the same" → weight →
  1-row water. Undo (5 s) for delete / adds / copy yesterday (confirm,
  once per JST day); `/add?meal=` with slot recents; AI low-confidence
  highlight; error/global-error/not-found; safe-area; 44 px targets;
  feedback button desktop-only (inline on mobile home/settings); one
  20–300 kg rule. No migration / API change. Same meal 1 tap (home) or
  2 (via /add), meal 4, weight 2; today/next/slots on the first screen at
  390×844 and 360×740 — `core-loop-2026-11-27/`. Exception to "no new
  features": REDESIGN_PROPOSAL §10 (user decision 11-26).
- **2026-11-17 ADR-011 core-loop cut** (`refactor/core-loop`, stacked on
  `fix/study-p0` @ `dc99005`; vault ADR-011, proposed). Deleted instead of
  hidden (supersedes ADR-008 P1): gamification, form checker, health logs
  + doctor report, 6 Gemini features, `/plan`, steps/TDEE. Non-test LOC
  35,721 → 20,202 (−43%), pages 16 → 10, API routes 21 → 13 (Gemini 9 → 3),
  tables written 30 → 17, vitest 748 → 473. Meal log 8 → 4 taps, home cards
  above the meal list 16 → 1 (`scripts/measure-core-loop.mjs`). Activity =
  food/workout/weight; 2-step onboarding; FAB in BottomNav; P/F/C optional
  via `029` (`macros_entered`). Critique + table:
  `docs/reviews/RADICAL_CRITIQUE_2026-11.md`. Thesis re-scope (4 options,
  recommends offline safety eval of the recommender):
  `~/大学院/研究室/thesis-pivot-2026-11/thesis-pivot.md`.
- **2026-11-13 security: Next 16.3.8 → 16.4.1 merged** (PR #23, `main`
  `20c1275`; GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr, GHSA-p3m5-59mp-jv5r).
  Production `/` and `/login` return 200 after the deploy. `main` merged
  into `feat/trial-data-notice` (`559e8f5`, PR #21) and from there into
  `fix/study-p0` (`019d5bd`, PR #22) the same day; #21's `npm audit`
  check is green again. **Outbox run: still open** — the sign-in link now
  reaches localhost but was opened in another browser (PKCE); 0 rows.
## Next
- **UX P0 (`ux/p0-core-loop`)**: merges after #24 (stacked). [🔒user] check
  safe-area on an iPhone home-screen install. P1/P2 (weekly report, exercise
  recommender, rank, voice) stay docs-only until there is usage data.
- **ADR-011 (`refactor/core-loop`)**: `/code-review high` done (`ef2b403`);
  draft PR #24 (base `fix/study-p0`); advisor meeting with `thesis-pivot.md` (Q1–Q4 there) → ADR-011
  accepted; at the analysis-plan freeze decide S5 `planned_per_week` /
  adherence (NULL now that `/plan` is gone; `training_programs` kept out
  of 030). No new features until there is usage data.
- **ADR-008 P0: all done in code** (P0-13 = draft only). Before merging
  #22: [🔒user] Vercel Production env `NEXT_PUBLIC_STUDY_BUILD=1` (else prod
  builds fail); signed-in outbox run (offline log → online → rows + one
  `client_sync_health` row; open the link in the requesting Chrome); **apply
  `026` right after #21 is live on production, not before** (`025` is
  already on prod since 2026-12-02); then the
  freeze setup in `docs/trial/freeze-check.md` (`study-v1` tag, `study`
  branch) and the analysis-plan freeze
  (`docs/trial/analysis-plan-freeze.md`; 2 of 4 open items decided 11-12). P/F/C optional + `029` are now in
  `refactor/core-loop` (ADR-011). Deferred review items: copy-yesterday still does one
  getUser() per copied entry; AI routes still take anonymous callers
  (`lib/api-guard.ts`). P1 flags: superseded by ADR-011 (delete, not hide).
- **Six-month study, 10–30 family and acquaintances (plan 2026-10-14):**
  1. [🔒user] Show the slides to the advisor; settle ethics review, pilot vs
     plan revision, and the Gemini tier. **No URL goes out before that.**
  2. [🔒user] Gemini: the free tier's terms say not to submit personal or
     sensitive information and require users to be 18+
     (https://ai.google.dev/gemini-api/terms, read 10-14). Decide paid tier /
     strip conditions and medications from prompts / AI off, then update
     section 6 of the consent form to match.
  3. After approval to proceed: `/code-review` + merge PR #21 (migration
     `025` is already on prod, 2026-12-02), public-login items 1–4 + 6 below.
  4. [🔒user] Print the consent form, fill the contact lines, collect
     signatures, hand the guide only to signers, mark `consented_at`
     (`consent-roster.sql`), then disable new sign-ups in Supabase.
  5. Weekly: `cohort-queries.sql` W1–W5. Kill: <5 people with 3+ active days
     in the first 4 weeks (W1); <5 still active at month 3 (S1).
- **[🔒user] Public login — blocks every real user's sign-in** (do in one
  sitting; unblocks authed E2E, push and export checks at once):
  1. Vercel env (Production): add `SUPABASE_SERVICE_ROLE_KEY` (export,
     participant self-delete, push-subscribe upsert) and confirm
     `GEMINI_API_KEY` is current. `APP_ACCESS_CODE` already set.
  2. Supabase Auth → URL Configuration (read 11-13): Site URL is
     `…-febw.vercel.app`; Redirect URLs has both Vercel callbacks.
  3. Supabase dashboard → Auth → Providers: Google is DISABLED
     (`external.google=false`) — enable it, or hide the login button.
  4. Google Cloud Console → Credentials → OAuth client: Authorized redirect
     URIs must include `https://<project-ref>.supabase.co/auth/v1/callback`.
  5. Supabase dashboard → Auth → Rate Limits / Attack Protection: review
     defaults, enable CAPTCHA (Turnstile/hCaptcha). No app-code limiter exists
     for `/login`, magic-link or OAuth initiation.
  6. Create a real account → authed E2E: goal save (`profiles.goal_*` +
     one `goal_history` row) → recommend → export →
     self-delete (the `auth.admin.deleteUser` leg is untested; cascade +
     fail-safe were SQL-verified 07-05).
  7. Set researcher role for your own account (`researcher_access_log` flow).
- **[🔒user] Web Push VAPID keys** — `npx web-push generate-vapid-keys`, then
  add to `.env.local` AND Vercel (Production + Preview):
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY` + `VAPID_PUBLIC_KEY` (same value),
  `VAPID_PRIVATE_KEY` (server-only), `VAPID_SUBJECT=mailto:<contact email>`.
  Code fail-closes without them (503 / UI hidden). Then E2E: enable on
  dashboard card → row in `push_subscriptions` → evening nudge → OS
  notification → click focuses dashboard → same-day repeat is deduped →
  settings disable → row gone.
- **[🔒user] local `.env.local` has placeholder `NEXT_PUBLIC_SUPABASE_*` and no
  usable `SUPABASE_SERVICE_ROLE_KEY`** — local dev is guest-mode-only and
  `proxy.ts` bypasses the auth guard entirely until filled.
- **[🔒user] SUS Japanese translation is unvalidated** — `SusSurveyCard`'s 10
  items are a working translation, not back-translated; scores are not
  comparable to published SUS norms. Needs advisor/expert review before any
  score is reported as SUS in the thesis.
- **[🔒user] PR #2** (STEP 7 localStorage → Supabase migration utility,
  last updated 06-11) is the only open PR — close or keep. Branches of the
  closed #6/#7/#8 are kept (see Now); delete once their work is confirmed
  superseded.
- **[auto] Supabase → local hydration** — no read-back path exists, so a
  second device sees an empty app (biggest sign-in value gap). Food / workout /
  weight only (health logs deleted in ADR-011). Architecture change: ADR +
  `reviewer` pass before implementing; reuse the merge rules in
  `lib/export.ts`, do not invent new ones.
- **[auto] Observability** — one Playwright guest-mode E2E in CI; telemetry
  Supabase dual-write (needs its own migration + consent gating); error
  monitoring (dependency → `/sec`). Hold new features until usage is measurable.
- **[auto] Dev-only `npm audit` highs**: 5 remain on `braces`
  (GHSA-vfj7-8cjw-p6xm) via `eslint-config-next`; no patched release yet.
  When one ships, update and restore the full-tree audit gate.
- **[auto] Small fixes**: MealCard edit coerces empty fields to 0; favorites
  quick-add ignores the servings stepper; STEP-7 bulk-migration rows leave
  `servings`/`source` NULL (backfill or accept).
## Blockers
- **`gemini-2.5-flash` shuts down 2026-12-01** (auto-routed to `gemini-3.5-flash-lite`; AI Studio deprecations, read 11-17) — all 3 Gemini routes use it. [🔒user] pick the model; re-check `/api/recommend` safety after.
- **[🔒user] Apply `029` (`food_logs.macros_entered`) to prod BEFORE
  `refactor/core-loop` reaches production** — otherwise food inserts fail
  (PGRST204, non-permanent) and the outbox stops flushing, which also holds
  back weight rows.
- **[🔒user] `supabase/drafts/030` (drop 13 tables) is a draft**: run its
  row-count step, export any rows, then approve; not applied.
- Next 16.4.1 moderate advisory GHSA-mfr8-8qww-v76h (fixed 16.4.6); app uses
  no `'use cache'` / `unstable_cache` (grep 11-17). Separate upgrade PR, as #23.
- **Prod in-app consent is broken until PR #21 is deployed** (2026-12-02).
  This entry (found 2026-11-12) said `025` must not reach prod before #21
  is deployed: `main`'s `/api/consent` writes `consented_at` with the
  user's own client and `proxy.ts` sends unconsented users to `/consent`;
  `025` freezes that column, so consent returns 500 and nobody can enter
  the app. `025` was nevertheless applied on 2026-12-02 at 04:04:02 UTC
  (version `20261202040402`), so this is now the live state. Exposure: 2
  profiles, both unconsented, last sign-in 2026-07-22; public login is
  already blocked. Kept on purpose (user's call, no further prod DDL);
  deploying #21 ends it. `026` replaces `025`'s policy and still waits for
  #21 to be live.
  Verified on prod right after the apply: table, index, RLS, 2 policies,
  stamp trigger + function, `profiles` UPDATE policy freezes `role` +
  `consented_at`; 0 `goal_history` rows, 0 consented profiles; security
  advisor: nothing for `goal_history`.
- Authed E2E blocked on the [🔒user] public-login items 1–4 above.

## Key decisions
- **Delete, don't hide** (vault ADR-011, 2026-11-17, proposed; supersedes
  ADR-008 P1): only the core loop + safe recommender stay; git history is the
  undo. kcal-only meals carry `macros_entered=false` (029) — P/F/C sums must
  use `lib/macros.ts` `sumIntake`, never raw sums. `next` pinned exactly.
- Guest mode in production = explicit per-device opt-in via `dt-guest=1` cookie
  (set client-side by the login page; honored by proxy.ts auth guard). AI routes
  still gated by `APP_ACCESS_CODE` in `lib/api-guard.ts` (2026-07-05).
- Phase A safety layer wired into `/api/recommend` (`lib/recommend-safety.ts`, 31 tests)
  — commit `84ba7dd`, 2026-06-03.
- Semantic token design system + WCAG-AA (use tokens, not `gray-*`); AI features use the
  `--ai` violet family (2026-07-03).
- `FoodEntry` kcal/P/F/C are always FINAL consumed values; portion metadata is separate
  columns — TDEE/reports/streaks unaffected (migration 009 design).
- Favorites double as the Phase B `W_FAVORITE` signal: `deriveMacroHighlight` emits
  `・`-joined tokens in the exact `foodFeatures()` vocabulary (unit-tested overlap).
- Telemetry lives on its own localStorage key, never in AppData; server-side collection
  deferred until it has its own migration + consent gating.
- **Never call `supabase.*` inside an `onAuthStateChange` callback** — auth-js holds
  its navigator.locks mutex while awaiting the callback; defer via `setTimeout`
  (`28d3d44`, 2026-07-05). Symptom of violation: dual-writes silently stop.
- Repo is the Master's research vehicle — see vault `ADR-001`.
- `postcss` overridden to `^8.5.10` (CVE-2026-41305, MEDIUM).
- CI workflows hardened against script injection (`cac19bf`, 2026-06-12) — see vault `ADR-003`.
- **Deploy scope = 家族・知人限定** (user-confirmed 2026-08-09), superseding the
  07-24 "general public" framing; the research-disclosure footer stays off
  `app/page.tsx` for that reason. Re-decide before any wider opening.
- **No age gate in code** (18+ attestation removed 2026-07-22, `5f20d39`).
  Under-18 participation is handled on the paper form (guardian signature)
  and is subject to the ethics review and Google's API terms.
- **Study data is for research; consent is paper-only** (vault `ADR-007`,
  2026-10-14, supersedes `ADR-006`). Signing in does not imply consent:
  every analysis and export must filter on `consented_at IS NOT NULL`.
  Study queries read food / weight / workout rows, goal history, the active
  plan and AI call counts — never vitals, symptoms, conditions or medications.
- **Day boundary = JST everywhere** (ADR-008 P0-1, 2026-10-29): use
  `lib/format-date.ts` helpers, never `toISOString().split('T')[0]`.
- **Study day 0 = `profiles.study_start_at`** (ADR-008 P0-9, 2026-11-04), set
  by hand with `consented_at`; analysis uses log rows dated on/after it.
  **Goal baseline = the `goal_history` row in effect at day 0** (latest
  on/before day 0, else first after; goal weight only up to day 13); a
  skipped onboarding goal step is not recorded as a goal.
- **Study build = `NEXT_PUBLIC_STUDY_BUILD=1`** (ADR-008 P0-10/11): no guest
  mode, rows stamped; production builds without it fail. Freeze = git tag
  `study-v1` + weekly `scripts/check-study-freeze.mjs`.
- **`npm audit` gate = production dependencies only** (`--omit=dev
  --audit-level=high`, 2026-10-13). The full-tree audit still runs with
  `continue-on-error`; revert to a full-tree gate once `braces` ships a fix.
## Last verified state
- 2026-11-27: `ux/p0-core-loop` @ `99c854b` (after `/code-review medium`:
  10 findings, 9 fixed, 1 = scope exception documented) — lint 0, `tsc` 0,
  vitest **527/527** (47 files), `next build` exit 0 unsandboxed (first run
  stopped on Next's 16.4.1 advisory notice; re-run passed). Probe (`next
  start`) at 390×844 + 360×740: meal 4 taps, weight 2, same meal 1 / 2,
  console errors only `/research` 401 (as before). Photo low/high/failure
  checked with a stubbed `/api/analyze-food`. NOT verified: real device
  (safe-area), signed-in outbox with undo, Vercel preview.
- 2026-11-17: `refactor/core-loop` @ `ef2b403` (after `/code-review high`:
  10 findings, 9 fixed, 1 = documented gate for 029) — lint 0, `tsc` 0,
  vitest **480/480** (43 files; legacy-key test fails on the unfixed code),
  study `next build` exit 0 unsandboxed (one run first stopped on Next's
  advisory notice for 16.4.1; the re-run passed). Core-loop probe vs the
  pre-review `after/`: no change (meal 4 taps, weight 2, home 1,034 px,
  1 card above the meal list) — `core-loop-2026-11-17/after-review-fixes/`.
  NOT verified: 029 on any database, outbox with 029, Vercel preview.
