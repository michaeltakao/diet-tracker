# STATUS archive — diet-tracker (through 2026-08)

Moved verbatim from `STATUS.md` on 2026-10-13 to keep the live file under 200
lines. Nothing here was edited; entries keep their original wording, including
"uncommitted" / "not pushed" notes that were true when written — check
`git log` before trusting them. Live state: `../../STATUS.md`.

## Now (entries before 2026-09)
- **2026-08-09 Public landing page round — re-verified + committed (NOT
  deployed/pushed):** picked up the 2026-07-31 uncommitted landing-page split
  (below) after confirming with the user that deploy scope stays
  **家族・知人限定** (family/known-people), not the 07-24 STATUS note's
  general-public framing — so the research-disclosure footer
  (`landingResearchNote`) stays correctly omitted from `app/page.tsx`, no
  change needed. Investigated the plan's claimed gap ("`app/page.tsx`'s
  `GuestLink` bypasses proxy's `needsOnboarding` check") by tracing
  `proxy.ts` end to end: **not a real bug** — `/dashboard` is still fully
  proxy-guarded (not in the matcher's exclusion list), `dt-onboarded` is only
  ever set by `lib/data/onboarding.ts` after the wizard completes/is
  skipped, and both `/login`'s and `/`'s guest links land on `/dashboard`
  and hit the identical `needsOnboarding` gate — confirmed via grep that no
  code path sets the cookie early. No code change made here; the two guest
  links differ only in that login's honors a `?next=` query param (moot on
  the landing page, which has no incoming deep-link context). Re-ran full
  verification fresh (not trusting July's numbers): `npm run lint` 0 errors
  (3 pre-existing warnings, same files as before), `npm run build` green
  after one network-flake retry (Google Fonts fetch for M PLUS Rounded 1c
  timed out once, unrelated to this diff — succeeded on retry), `/` and
  `/dashboard` confirmed as separate static (`○`) routes in the route table,
  **513/513 vitest passing** (unchanged from July). Committed the 10 already-
  modified files as-is (`app/page.tsx` new, `proxy.ts` +
  `app/{add,consent,login,onboarding,research}/page.tsx` +
  `components/{BottomNav,SideNav}.tsx` + `lib/i18n.ts` review-only, no
  further edits needed) + this STATUS.md entry. **Deliberately NOT done this
  round**: `git push`, Vercel deploy, or any `[🔒user]` dashboard action —
  all still gated on separate explicit go-ahead. See the consolidated
  `[🔒user]` checklist in Next for what's still blocking real public/family
  usage.
- **2026-07-31 Public landing page — route split, NOT yet deployed:**
  the dashboard moved off `/` onto `/dashboard` (`git mv app/page.tsx
  app/dashboard/page.tsx`); `/` is now a real public marketing page a
  stranger can land on without authenticating. All internal
  dashboard-as-root links repointed to `/dashboard`
  (`app/add`/`app/consent`/`app/onboarding`/`app/login`'s `nextPath`
  default, `BottomNav`/`SideNav` Home item, `app/research`'s back-chevron).
  `proxy.ts`: new `isRootPage` — anonymous non-guest visitors on `/` now
  render the landing page instead of bouncing to `/login`; authenticated
  users and opted-in guests landing on `/` redirect to `/dashboard`
  (`dashboardRedirect()`); `needsOnboarding` exempts `isRootPage` so the
  wizard doesn't fire on the marketing page. Matcher config unchanged
  (`/` was already covered). New `app/page.tsx` (client component —
  `useLanguage()` is a localStorage-backed client context, same
  constraint as `/login`/`/consent`/`/onboarding`): hero + 4 feature
  cards (AI workout generator, rank/XP, nutrition/PFC tracking, AI
  coaching — all pulled from actually-shipped features, no aspirational
  copy) + guest-mode secondary CTA (same `dt-guest` cookie pattern as
  `/login`). **Research-disclosure footer deliberately omitted per user
  request** — this deploy is being shared with family/people around the
  user, not the general public, so the University of Aizu / consent-gate
  disclosure was dropped from the page; the `landingResearchNote` i18n
  keys remain defined-but-unused in `lib/i18n.ts` (matches the codebase's
  existing practice of not aggressively pruning unused i18n keys).
  `app/manifest.ts` `start_url: '/'` left unchanged, relies on the new
  authed→`/dashboard` proxy redirect (one source of truth). Deliberately
  NOT touched: `app/auth/callback/route.ts`'s `resolveSafeNext` `'/'`
  default and its test suite — the extra `/`→`/dashboard` hop makes it
  harmless and it's a security-sensitive open-redirect guard, out of this
  round's file list. Also noted, not fixed: `SideNav` renders
  unconditionally in `app/layout.tsx` on every route including `/` and
  `/login` — a desktop visitor sees the full app sidebar next to the
  marketing/login pages (pre-existing, not introduced here). Verified:
  lint 0 errors (3 pre-existing warnings, unrelated files), build clean
  (`/` and `/dashboard` both compile as separate static routes),
  **513/513 vitest passing** (no test hardcoded a dashboard-at-`/`
  assumption — `callback.test.ts`'s `resolveSafeNext` assertions test the
  open-redirect guard itself, not routing, so left as-is). Local dev
  verification limited by placeholder Supabase env (`proxy.ts` bypasses
  the entire auth guard when unconfigured, confirmed via source read) —
  traced all 4 plan verification cases against the proxy logic by hand
  instead: `/` anon→200 landing, `/` guest-cookie→redirect `/dashboard`,
  `/dashboard` anon→redirect `/login?next=%2Fdashboard`,
  `/manifest.webmanifest`→200 (matcher-excluded, unaffected). Real
  redirect-status verification needs a run against prod (or a
  Supabase-configured preview), same as last session's precedent.
  **NOT deployed** — pending explicit user go-ahead per plan. **This page
  does not make the app publicly usable**: the `[🔒user]` checklist
  (`SUPABASE_SERVICE_ROLE_KEY`, Google OAuth provider, redirect URLs,
  rate limiting/CAPTCHA) is still the gate before real strangers can sign
  in — this page ships "ready the moment those switches are flipped,"
  not "public today."
- **2026-07-31 Public launch prep — deployed to prod:** repositioned
  public-facing copy toward exercise/workout planning (`app/layout.tsx`
  metadata incl. new `metadataBase`, `app/manifest.ts` name/description +
  workout shortcut, `app/login/page.tsx` tagline) while keeping diet
  tracking as a named supporting feature (`ccd6f42`). Added `app/robots.ts`
  + `app/sitemap.ts` (neither existed before) — kept deliberately minimal
  (`/` and `/login` only) since `proxy.ts` redirects every other route to
  `/login` without an authenticated or guest session. **Found + fixed while
  verifying the deploy**: `proxy.ts`'s route matcher comment claimed PWA
  files (manifest, sw) were excluded from the auth guard, but the regex
  never actually excluded `.webmanifest` or `sw.js` — both were
  307-redirecting to `/login` for any unauthenticated, non-guest visitor,
  breaking PWA install and service-worker registration for first-time
  visitors specifically (`87e776c`). Verified via curl pre/post-fix against
  prod. Brought `main` (previously 1 commit ahead, holding the full Solo
  Leveling gamification round — migrations 020-022 already applied to prod
  DB, app code just not yet deployed) up to date on Vercel prod; confirmed
  live via curl: new `<title>`/OG tags on `/login`, `/robots.txt`,
  `/sitemap.xml`, `/manifest.webmanifest`, `/sw.js` all 200. lint 0 errors
  (3 pre-existing warnings), build clean, 513/513 vitest passing throughout.
  **Public traffic still blocked** — see `[🔒user]` checklist below
  (Supabase env/OAuth/rate-limiting) and the `APP_ACCESS_CODE` decision;
  do not describe the app as "published" until that checklist is done.
- **2026-07-21 Solo Leveling rank system — Phase 4/4 (rank-up celebration +
  title system), COMMITTED — all 4 phases complete:** migration **022
  applied to prod** (`user_titles`: once-earned-never-revoked, owner-only
  RLS, same semantics as `badges`). `lib/titles.ts` (11 titles: 5 milestone
  + 6 rank-gated "shadow_*"; `shadow_rookie` earned trivially at the XP-0
  starting state, by design — everyone starts as a "shadow rookie").
  `AppData` gains `earnedTitles: string[]` (untyped as `TitleKey[]` at the
  storage layer specifically to avoid a `types.ts` ↔ `titles.ts` import
  cycle; `lib/export.ts` backup-merge unions both sides, matching badges'
  once-earned-never-revoked policy rather than `xp`'s take-max policy).
  `components/RankUpCelebration.tsx` (white-flash → particle burst →
  hexagon badge-pop → XP jump-bar → ding+bass sound), `components/
  ParticleBurst.tsx` (**Canvas + requestAnimationFrame**, deliberately NOT
  BadgeCelebration's CSS/DOM confetti pattern — explicit reduced-motion
  check via `matchMedia` since Canvas drawing doesn't inherit the global
  CSS reduced-motion rule), `lib/rank-up-sound.ts` (Web Audio API
  synthesis, no audio assets, try/catch-silent when AudioContext is
  blocked pre-gesture), `components/TitleDisplay.tsx` mounted on
  `/settings` (11-title grid, locked = lock icon + grayscale + hint-only).
  **Two more bugs found + fixed during live verification** (on top of
  Phase 3's two): (1) `runQuestCheck`'s old-rank comparison read the
  `xpState` React state variable, which is still its initial `{xp:0}`
  default when the function is called synchronously right after
  `loadData()` in the same mount-effect tick (state updates aren't
  synchronous) — the rank-up modal silently never fired because
  "oldRank" was always computed as E. Fixed by reading pre-award XP
  straight from `getAppData()` instead of React state. (2) `StatusBar`
  read `getXpState()` (localStorage) directly during render with no
  SSR guard, unlike every sibling rank component (`RankBadge`/
  `XpProgressBar` take `xp` as a prop) — this rendered `0/E` on the server
  and the real value on the client, throwing a React hydration-mismatch
  error on every first paint (auto-recovered, not user-visible, but a
  real defect). Fixed by converting `StatusBar` to accept `xp`/
  `highestRank` as props from `HomePage`'s already-hydration-safe
  `xpState`, same source the other two components use — confirmed zero
  console errors on reload after the fix. Verified live via Chrome
  DevTools: localStorage XP set to 495 (just below the D-rank threshold)
  → meal-quest completion crosses 500 → celebration fires with correct
  icon/color/E→D transition text/particle burst, auto-closes at 4s,
  does NOT re-fire on reload (celebrate-once keyed by destination rank),
  settings page shows 11 titles with 2 correctly pre-earned
  (shadow_rookie + shadow_veteran) at D-rank. 14 new tests
  (`titles.test.ts`, **416 total passing**), lint clean, build clean.
  **All 3 migrations (020/021/022) applied to prod
  `chkkpucuiyjdeqgyyszt`.** Pushed to origin (2026-07-30 correction —
  this had been stale; `main` and `origin/main` are in sync). Vercel prod
  deploy still intentionally deferred per plan, pending explicit user
  go-ahead.
- **2026-07-21 Solo Leveling rank system — Phase 3/4 (daily quests), committed:**
  migration **021 applied to prod** (`user_quests`: 5 quest_type CHECK values,
  UNIQUE(user_id,quest_date,quest_type), owner-only RLS). `lib/daily-quests.ts`
  (pure `generateDailyQuests`/`evaluateDailyQuests`, same shape as
  `checkAndAwardBadges`, water quest reuses the `goalsAreReal` gate) +
  `lib/data/quests.ts` (own localStorage key `diet-tracker-quests-v1`,
  self-resetting per JST day — NOT part of the synced `AppData` blob; XP
  granted via `lib/xp.ts addXp`). `components/DailyQuests.tsx` mounted on
  the dashboard. Wired at all 4 call sites: `app/page.tsx` (mount effect +
  `handleAddWater`), `app/workout/page.tsx` (submit handler, folds XP text
  into the existing PR toast when both fire together to avoid two
  overlapping `<Toast>`s), `app/weight/page.tsx` (**newly wired** — this
  page previously had zero badge/XP connection; `handleAdd` made `async`
  and now `await`s `addWeightEntry` which was previously fire-and-forgotten).
  **Bug found + fixed during live verification**: `addXp`/`recordQuestCompletion`
  took a `userId` param per the plan's spec but gated the Supabase dual-write
  leg on `if (!userId) return` — since no call site in this codebase resolves
  `userId` before calling (every other `lib/data/*.ts` dual-write function
  re-resolves auth via `getWriteContext()` instead), passing `null` would have
  silently skipped Supabase sync for actually-authenticated users; fixed by
  dropping the gate and always deferring to `getWriteContext()`. **Second bug
  found + fixed**: `runQuestCheck` computed `alreadyCompleted` ONCE upfront
  then looped `recordQuestCompletion` — under React StrictMode's dev-mode
  double-effect-invocation (or any two near-simultaneous calls), both
  invocations could read the same stale "nothing completed yet" snapshot and
  double-award XP for the same quest; fixed by re-reading
  `getTodayQuestState()` before each individual award, skipping any quest
  already recorded by a concurrent call. Verified live via Chrome DevTools:
  4/4 quests + all_complete bonus = exactly 100 XP (10+20+5+15+50), confirmed
  stable (no drift) across 3 subsequent reloads; date-rollover reset
  (quest-state blob date ≠ AppData's "today") correctly re-evaluates and
  re-awards, as designed (quests are daily, not migrated forward).
  **Gotcha hit during verification and worth remembering**: a stale
  service worker (this is a PWA with offline support) was intercepting
  `localhost:3000` and serving a pre-Phase-3 cached bundle — `rm -rf .next`
  + full dev-server restart did NOT fix it (browser never even reached the
  new server); had to `navigator.serviceWorker.getRegistrations()` →
  `.unregister()` + `caches.delete()` before a reload showed current code.
  15 new tests (`daily-quests.test.ts`, 402 total passing), lint clean,
  build clean. Next: Phase 4 (rank-up celebration + title system,
  migration 022).
- **2026-07-21 Solo Leveling rank system — Phase 2/4 (rank badge + XP
  progress bar), committed:** no migration (fully derived from Phase 1's
  `user_ranks`/`AppData.xp`). `lib/rank-icons.tsx` 6 hand-drawn SVG paths
  (already real geometry from Phase 1, not placeholders — nothing to
  "complete" here). `components/RankBadge.tsx` (hexagonal `clip-path`,
  metallic gradient `--sys-surface-2` → rank color, neon box-shadow) +
  `components/XpProgressBar.tsx` (scanline-backed fill bar, gradient
  current→next rank color, `jumpFrom` prop reserved for Phase 4's rank-up
  replay — unused until then). `app/page.tsx` reads `xp`/`highestRank`
  straight off the existing `loadData()` → `getAppData()` call (no new
  `useEffect`), renders a `SystemPanel`-wrapped detail block below
  `StatusBar`. Verified live via Chrome DevTools at 3 XP values (0 E-rank,
  1000 D-rank mid-fill, 9500 A-rank) + a highest-rank≠current-rank case
  (500 XP D-rank with highestRank=S) — hexagon colors, gradient fill %,
  and the "最高到達: S級" ratchet-mismatch line all render correctly.
  Zero new i18n keys (Phase 1's `statusBarMaxRank` already covers Phase
  2's need). 387 tests still passing (no new pure logic to test — these
  are presentational components fully driven by Phase 1's tested
  `getRankForXp`), lint clean, build clean. Next: Phase 3 (daily quests,
  migration 021).
- **2026-07-21 Solo Leveling rank system — Phase 1/4 (XP foundation + dark
  theme), committed:** migration **020 applied to prod**
  (`chkkpucuiyjdeqgyyszt`): `user_ranks` (total_xp monotonic, highest_rank
  ratchet E/D/C/B/A/S, owner-only RLS). `lib/rank.ts` (pure `getRankForXp`/
  `rankAtLeast`, 6-tier thresholds 0/500/1500/4000/8000/15000, lower-bound
  inclusive, S has no ceiling) + `lib/xp.ts` (`addXp` localStorage-first +
  Supabase dual-write via `getWriteContext`, same idiom as
  `lib/data/badges.ts`). **Nothing calls `addXp` yet** — quest logic lands
  in Phase 3, so `StatusBar` honestly shows `0/500 E級` for every user
  (verified live via Chrome DevTools, `.system-panel` neon border/inset-glow
  + `.neon-text` cyan glow render correctly after a `.next` cache clear —
  Turbopack served stale CSS from a prior session's server on the same port
  until `rm -rf .next` + restart). `AppData` gains `xp`/`highestRank`
  (defaulted + hydrated in `lib/storage.ts`, `lib/export.ts` merge takes the
  max of both sides — same policy as `streakState.longest`). New always-dark
  `--sys-*`/`--rank-*` CSS tokens on `:root` (no `prefers-color-scheme`
  hook, independent of the existing light/dark system) +
  `system-scanline`/`system-glitch` keyframes (auto-inherit the existing
  global reduced-motion `!important` rule — verified the rule is present
  and scoped `*, ::before, ::after`). `lib/rank-icons.tsx` (6 hand-drawn SVG
  paths), `components/SystemPanel.tsx`/`SystemGlow.tsx`/`StatusBar.tsx`.
  12 new i18n keys ×2 langs. 32 new tests (`rank.test.ts` + `xp.test.ts`,
  387 total passing), lint clean, build clean. Next: Phase 2 (rank badge +
  XP progress bar UI, no migration).
- **2026-07-21 BETA READINESS ROUND (6 workstreams, uncommitted):**
  **CORRECTION (2026-09-18):** "uncommitted" was stale prose — this round
  was in fact committed as `ae4696e` (confirmed an ancestor of `main` via
  `git merge-base --is-ancestor`). The original wording is kept above for
  history; treat the work below as landed, not pending.
  **WS1** Vercel env: `CRON_SECRET`/VAPID keypair generated + set (production
  + preview) + `SUPABASE_SERVICE_ROLE_KEY` (user-provided) set; prod redeployed;
  `push-send-cron` smoke-tested 503→200 live (`processed:0`, no subscribers
  yet — infra-only verification). **WS2 (P0 #9)**: `/plan`'s CheckInWidget +
  SuggestionCard + today-tab removed (1159→444 lines), `/workout` gains
  `SessionStart` (location chip→duration→equipment→3-level energy→soreness,
  Rest Day short-circuit with its own "log anyway" escape link — the
  workout page itself now has a single `sessionStarted` gate, no duplicate
  outer escape-hatch state). `lib/data/workout-prefs.ts` rewritten
  (`TrainingLocation`/`SessionDuration`, lossless legacy migration).
  `app/api/suggest-workout` accepts `location`/`duration` (superset of
  `environment`), rejects `rest_day` defensively (400). **WS3 (P0 #10)**:
  migration **019 applied to prod** (`sus_responses` + `beta_feedback` +
  `profiles.study_cohort` CHECK) — `chkkpucuiyjdeqgyyszt`, 2 pre-existing
  profiles both NULL cohort, no data impact. `app/api/consent` now assigns
  `study_cohort` 50/50 atomically with first consent (`lib/cohort.ts`),
  never echoed in the response (keeps client blind to its bucket).
  `components/SusSurveyCard.tsx` on `/log` post-`WeeklyReportCard`, gated by
  `lib/sus-gate.ts` (Day14+, ≤1 same-day re-show after dismiss). **WS4**:
  confetti/badge-pop wired for ProgressRing 100% (`animate-badge-pop` on
  center text, localStorage-guarded once/day) and CategoryBadges ⭐ chip
  (once/ISO-week/category) via new `lib/celebrate-once.ts`. **Trigger 3
  (streak milestones) explicitly SKIPPED** — investigation found
  streak3/7/30 badges already fully wired through the existing
  `checkAndAwardBadges()` → `BadgeCelebration` modal path
  (`lib/storage.ts:384-386`, `hasBadge()` once-ever dedup); the original
  plan's premise that this was unwired was wrong, confirmed by reading the
  code before implementing (a redundant `lib/streak-milestones.ts` was NOT
  created). **WS5**: no code change — `StreakHeader.tsx` confirmed already
  flat-fill (phase 4 principle), documented as intentional in Key decisions
  below. **WS6**: `beta_feedback` table (in migration 019) + `/api/feedback`
  (auth-optional, guest submissions allowed, service-role write since
  guest `auth.uid()` is NULL) + `components/FeedbackButton.tsx` (global
  floating button, mounted in `app/layout.tsx`) +
  `docs/roadmaps/BETA_TESTING_PROTOCOL_2026-07.md` (new — §12 checklist
  cross-reference table, explicitly separates Done/Done-this-round/
  Not-verified/Out-of-scope rather than assuming pass). **Found + fixed
  in-flight** (outside original workstream file list): `/api/research/
  export`'s `SUPPORTED_TABLES` allowlist didn't include the two new tables
  — added `sus_responses`/`beta_feedback` to the allowlist, type union, and
  multi-table export payload. **Found, NOT fixed** (flagged in the new
  protocol doc §7/§8 instead): `researcher_access_log` inserts in both
  `/api/research/export` and `/api/research/participants` have no
  `.catch()` — audit-log write failures are silently swallowed today, a
  real gap against the FTUE roadmap's own §12 IRB-alerting checklist item.
  SUS Japanese translation (`lib/i18n.ts`) is the author's own rendering,
  not a validated academic translation — flagged for advisor review before
  treating SUS scores as publication-quality on the JA path. Verified:
  `npm run lint` (0 errors, 1 pre-existing warning in `TrendsPanel.tsx`,
  unrelated to this round), `npx vitest run` **370/370** (35 files, +36
  tests: cohort/sus/sus-gate/celebrate-once/session-start/workout-prefs),
  `npm run build` green (all routes incl. new `/api/sus`, `/api/feedback`).
  `/sec` focused review on the diff: 0 FATAL, 0 WARNING, 2 INFO (no rate
  limit on `/api/sus` — auth-only so low impact; `feedback.pagePath` accepts
  any string ≤200 chars — data-quality only, no injection vector given
  current read-only researcher-export usage). **Nothing in this round is
  committed yet** — working tree has 13 modified + 19 new files pending
  review/commit.
- **2026-07-20 COMPETITOR IMPORT PHASE D (final): manual steps, sleep
  bed/wake + chart, 90-day weight forecast** — migration **018 in prod**
  (`steps_logs` table cloned from water_logs's UNIQUE-per-day UPSERT
  pattern, `source` manual|device CHECK for a future device-sync swap-in;
  `checkins` +bed_time/wake_time TIME columns). `lib/data/steps.ts`
  (`setSteps` = sole write entry point, so a native wrapper later only
  needs to pass `source:'device'` through the same call) + `lib/steps-goal.ts`
  (pure: STEP_GOAL_DEFAULT=10000, stepsProgress 0–100% capped, stepsToKm
  @0.7m/stride). `components/StepsTracker.tsx` (WaterTracker-mirrored:
  header+ProgressBar `fox` variant+distance line+quick-add chips+manual
  input), mounted beside WaterTracker on the dashboard. **Steps
  deliberately do NOT join the any-log streak** (lib/streak.ts untouched —
  scope cut, noted as a follow-up). Sleep: `DailyCheckIn.bedTime/wakeTime`
  ('HH:MM') threaded through lib/data/checkin.ts mirror; two `<input
  type=time>` in CheckInWidget; WellnessChart gained a sleepHours series on
  a SEPARATE right Y-axis (0–14h) since it can't share the 1–5 quality/
  stress scale — avoids distorting either. "睡眠の深さ" dropped from spec
  (duplicative with existing sleepQuality 1–5, per plan). Forecast:
  `lib/trends.ts` projectGoalDate() gained `predictedIn90Days` (same OLS
  slope + 365d cap, computed alongside the existing 30-day figure) →
  `WeightTrend` type; surfaced in `app/weight/page.tsx` (new, below the
  chart) AND TrendsPanel's weight section, both with `forecastDisclaimer`.
  i18n ja+en ×15. Verified: lint + **314 vitest** (18 new: steps-goal,
  steps round-trip via localStorage stub matching favorites.test.ts's
  pattern, 90d-vs-30d-delta-scales-3x on a linear fixture) + build; Chrome
  :3199 — chip+manual step entry with same-day overwrite (UNIQUE
  semantics) → `{steps:12345, source:'manual'}`, goal-reached state +
  distance display, bed/wake times round-tripped through checkin
  localStorage, wellness chart rendered both axes (0/4/8/14h + 1-5),
  90-day forecast on both /weight and /log?view=trends consistent with a
  seeded −0.15kg/day linear fixture. Same dev-SW stale-chunk gotcha as
  phases A–C (unregister+clear caches before verifying); confirmed no
  listener on :3199 before every `rm -rf .next` this phase (lesson from
  phase C's port-collision 500s).

**Plan complete**: all four phases (A food logging, B workout, C
visualization, D lifestyle) shipped, migrations 016–018 applied to prod,
each phase committed+pushed separately (15e40be, 495f2bf, c846b26, +
this one). Total: 314 vitest (was 260 pre-plan), 4 prod migrations, ~35
new files. Follow-ups noted inline: steps↔streak semantics (deliberately
deferred), OPTIONAL items skipped under scope pressure (RestTimer
auto-start on set save, VitalsChart OPTIONAL-marked in spec was done
anyway since it was cheap alongside the lipid/HbA1c work).

- **2026-07-19 COMPETITOR IMPORT PHASE C: month calendar, training charts,
  lipid/HbA1c vitals** — migration **017 in prod** (vital_logs +5 columns
  total_chol/ldl/hdl/triglycerides_mg_dl + hba1c_percent NUMERIC(3,1);
  kind_check + kind_shape CHECKs dropped+recreated for 4 kinds — constraint
  names verified live against prod first via pg_constraint query, existing
  BP/glucose rows passed the recreated XOR CHECK on ADD). `lib/calendar.ts`
  (monthGrid Mon-start weeks via lib/streak.ts shiftDate/weekStartOf,
  shiftMonth) + `lib/workout-analytics.ts` (volumeByBodyPart exact-from-
  setDetails-else-scalar-fallback, exerciseProgressSeries topWeight+est1RM
  via onerm, weightedExerciseNames). `components/MonthCalendar.tsx`: dots
  colored by CATEGORY_META.ring from the same per-category date-set
  derivation as dashboard-data.ts; day-tap jumps /log's weekly view to that
  week+day (verified -2w offset + correct selected-day header). `/log`
  gained a 3rd `month` tab (?view=month deep link); TrendsPanel gained a
  training section (VolumeByBodyPartChart week/month toggle bar +
  ExerciseProgressChart picker with topWeight/est1RM dual-line, both
  Recharts lazy) and lipid/HbA1c chart wiring (VitalsChart.tsx: LipidChart
  4-series connectNulls, Hba1cChart); TrendsPanel empty-state gate widened
  to include workout/vitals-only users (was food/weight-only, would have
  hidden the new sections). Vitals page: 4-way segmented control (🫀🩸🧈🅰️),
  bounds mirror the new SQL CHECKs (optional LDL/HDL/TG — lipid anchor is
  total cholesterol only), history rendering for both new kinds. Types:
  LipidPanelEntry + Hba1cEntry into the VitalEntry union; lib/data/vitals.ts
  mirror extended. i18n ja+en ×15. Verified: lint + **301 vitest** (11 new
  calendar/workout-analytics) + build; Chrome :3199 — lipid entry (TC210/
  LDL130/HDL55/TG95) + HbA1c 5.8 round-trip through localStorage and
  history display, month grid 35 cells w/ correct dot-per-category count,
  volume-by-part bars + est1RM progression line (87.3 for a seeded
  65kg×8 set, matches Epley by hand), week/month toggle. Same dev-SW
  stale-chunk gotcha as phases A/B; additionally hit a `.next` deleted
  out from under a still-running dev server → 500s (killed stale PID
  before restarting — general lesson: always confirm no listener on the
  port before `rm -rf .next`). Next: Phase D (manual steps, sleep
  bed/wake + weekly chart, 90-day weight forecast, migration 018).

- **2026-07-19 COMPETITOR IMPORT PHASE B: workout (exercise DB / per-set
  logging / env-aware AI)** — migration **016 in prod** (workout_logs
  .set_details JSONB + personal_records.est_1rm; JSONB kept over roadmap's
  workout_sets table to preserve the 1:1 dual-write mirror, ADR-007;
  database.types.ts regenerated). `lib/exercise-db.ts`: 60 static
  ExerciseDef (10×6 parts, ja+en, equipment 5-way, isCompound); the 12
  RECOMMENDED_MENUS moved in as `recommended` entries — workout page now
  derives its menus via a CoachMenu adapter (nameJa = canonical logging
  name, PR/history back-compat) + collapsible full-DB picker w/ equipment
  tags. `lib/workout-sets.ts`: summarizeSets (weight=top set, reps=AT top
  weight, volume, best1RM via onerm) + nextSetSuggestion (≥12reps→+2.5kg).
  Workout page per-set mode: toggle seeds rows from scalars, ±2.5 steppers
  (display unit), ghost placeholders from last session's setDetails,
  add/remove rows, live best-set 1RM; submit derives scalars via
  summarizeSets, persists setDetails + passes est1RM into checkAndUpdatePR
  (weight stays the sole PR/celebration trigger; est_1rm mirrored);
  completed list shows per-set breakdown + 総挙上量. suggest-workout route:
  validated environment/equipment fields → 【トレーニング環境】 prompt
  block. `lib/data/workout-prefs.ts` (localStorage-ONLY, documented) +
  CheckInWidget env/equipment picker (equipment shown for home), sent with
  fetchSuggestion. i18n ja+en ×17. Verified: lint + **290 vitest** (13 new)
  + build; Chrome :3199 — 60×10/65×8/65×6 → entry {weight:65, reps:8,
  sets:3, setDetails ✓}, PR {maxWeight:65, est1RM:82.3}, breakdown line +
  1510kg volume, PR toast; home+dumbbell prefs persisted → request body
  carried them → suggestion returned 「下半身と背中の自宅トレーニング」;
  old scalar entries render unchanged. Same dev-SW stale-chunk gotcha as
  phase A (unregister before verifying). Next: Phase C (month calendar,
  training charts, lipid/HbA1c vitals, migration 017).
- **2026-07-19 COMPETITOR IMPORT PHASE A: food logging (barcode / label OCR /
  AI nutritionist / sodium+fiber)** — lights up the dormant migration-009
  columns. New pure libs: `lib/off.ts` (OFF v2 normalize: `energy-kcal_100g`
  required, `sodium_100g` g→mg, `salt_100g`÷2.54 fallback, numeric-string
  coercion, brand/servingG) + `lib/micros.ts` (sumSodiumFiber lower-bound
  sums, 厚労省 targets 塩<7.5/6.5g・繊維≥21/18g, sex-unset→mean). Routes:
  `/api/product-lookup` (POST, guardAiRoute off-label w/ tokens=0 rows,
  SSRF-safe constant-URL OFF fetch, 5s timeout, 30/min+300/day),
  `/api/analyze-label` (analyze-food clone; transcribe-not-estimate prompt,
  basis per100g|perServing + servingG + salt→sodiumMg conversion),
  `/api/nutritionist` (exactly-3 suggestions on TODAY's actual meals,
  strict body validation, scope-guarded vs /api/recommend). UI:
  `BarcodeScanner` (native BarcodeDetector → dynamic-import `@zxing/browser`
  fallback — verified NOT in eager chunks), PhotoUpload `mode` prop +
  label result box, add-page refactor: **`applyBaseNutrition()` single
  prefill path** (AI photo/barcode/label) + `PortionBasis` per100g→amountG
  (servings×100g, servingUnit '100g') vs perServing→servings×servingG;
  submit carries source/sourceId/sodiumMg/fiberG through `scaleFood`;
  `prefilled` state keeps form visible for nameless labels. Dashboard:
  NutritionistCard (getRealGoals-gated) + sodium/fiber day row
  (with-data-only) + MealCard micros line. i18n ja+en ×19. Verified:
  lint + **277 vitest** (17 new off/micros) + build; Chrome MCP :3199 —
  OFF E2E (Nutella 200 normalized / 400 / 404), label canvas-image →
  exact transcription (1.27g salt→500mg), UI label flow prefill→2×
  scaling (exact from unrounded base)→entry {servings:2, servingUnit:
  '100g', amountG:200, source:'ai', sodiumMg:1000, fiberG:4.6}, day
  row+meal-line render, nutritionist 3 grounded suggestions (API+widget),
  429 at request 11. 403 gate not exercisable in dev (no APP_ACCESS_CODE)
  — guard identical to the 6 existing AI routes. **Gotcha: stale dev
  service worker on :3199 served old chunks (crash on new i18n keys) —
  unregister SW + clear caches when verifying; it's not Turbopack.**
  Next: Phase B (exercise DB, per-set logging, env-aware suggestions,
  migration 016).
- **2026-07-17 DESIGN PHASE 5: v0 dashboard integration (gamification
  layer)** — user's v0-generated Duolingo dashboard
  (`~/Downloads/duolingo-healthcare-dashboard`) translated onto our
  tokens/components with real-data adapters; all 13 existing dashboard
  blocks stay. New: fox token family in globals.css (`--fox` #ff9600 /
  `--fox-dark` / `--fox-soft` (theme-flips) / `--fox-text` #4a2800 — white
  on fox is 2.18:1 AA ✗, so banner text = dark brown, phase-4 precedent);
  `lib/dashboard-data.ts` adapter (pure `computeCategoryStats` — per-category
  meal/exercise/vital/symptom date-Sets reusing lib/streak week math, binary
  `todayPct` = logged/4; thin `getDashboardStats()` = streak + badgeCount
  (v0 gems) + repairAvailable 0/1 (v0 hearts) + weekly challenge);
  `components/dashboard/` StreakHeader (fox banner + stats pill; streak=0 →
  motivational copy; replaces the small header streak pill) / ProgressRing
  (4-segment binary SVG ring, 240px, real % in role="img" aria) /
  CategoryBadges (2×2 weekly n/7 tiles, ⭐ at WEEKLY_GOAL_DAYS=5, mini
  ProgressBar variants extended `fox|info|danger`; ProgressBar `bg-[#ff9600]`
  → `bg-fox`) + shared category-meta; WeeklyChallengeCard gains あとN日 chip
  (weekEnd − jstToday). i18n ja+en ×16 keys. **Discarded v0 files** (deps
  forbidden / superseded): ui/button, lib/utils(cn), layout, globals.css,
  package.json, public assets, mock dashboard-data + its 3 mock challenges
  (no data source). Verified: lint + **260 vitest** (8 new pure-math:
  JST Sun→Mon boundary, binary today, week counting) + build green;
  Chrome MCP on :3199 — ring aria 75% + segments [fill×3, track-only×1],
  banner computed #ff9600/#4a2800, captions 4/7·2/7·2/7·1/7日 vs seeded
  localStorage, streak=0 branch, light+dark screenshots; console clean of
  new-component issues (BadgeShelf key warning is pre-existing). Next:
  phase 6 (confetti/bounce animations), hero-card gradient decision,
  remaining off-grid sweep.
- **2026-07-17 DESIGN PHASE 4: Duolingo-style Button/Card/ProgressBar** —
  new `components/ui/Button.tsx` (primary/secondary/outline/ghost ×
  lg/md/sm; `href` renders next/link; Duolingo press mechanics = hard
  `0 4px 0` bottom edge → `translate-y-[2px]` + 2px edge on :active) and
  `components/ui/ProgressBar.tsx` (token track, brand/warning fill, optional
  gamified white overlay label — real value always via aria-value*).
  **Contrast corrections vs the pasted spec** (its math was wrong): primary
  fill = `--brand-strong` #378700 (white 4.54:1 AA ✓; spec's #46A302 is
  3.23:1 ✗), secondary fill = new constant `--info-strong` #2b70c9 (white
  4.93:1 ✓; dark-mode `--info` flips to macaw #1cb0f6 = 2.45:1, decor only —
  hence the new theme-constant token). `CARD_CLASS` → rounded-2xl (24px) +
  border-2; repo-wide `rounded-3xl`→`rounded-2xl` sweep (36 uses, 19 files)
  so every card sits on 24px; light `--shadow-card` → tight `0 2px 8px
  rgb(0 0 0 / 0.08)` (border carries the edge now). Swap-ins: dashboard
  goal-CTA, settings 保存, NudgeBanner CTA, PushPermissionCard,
  PushSettingsRow, WeeklyChallengeCard bar (stray `to-teal-500` killed).
  M PLUS Rounded 1c added via next/font (400/700/800, preload:false,
  unicode-range chunked) between Nunito and Hiragino → Windows gets rounded
  JP. Verified: lint + 252 vitest + build green; Chrome computed-style check
  (fill #378700, edge #225400, 16px radius, press rules compiled, bar
  aria 0/5 + h-6 + brand-500 fill) + light/dark screenshots. Next: phase 5
  dashboard relayout + remaining CTA/off-grid sweep
  (docs/design/SPACING_AUDIT_2026-07.md has post-phase-4 counts).
- **2026-07-17 DESIGN PHASE 3: 8px-grid spacing/radius tokens** — the pasted
  phase-3 spec was Tailwind-v3-shaped (tailwind.config.js spacing remap);
  repo is **v4** and a literal remap would silently re-mean 227 spacing
  usages + delete `rounded-2xl/3xl` (183 uses) + kill 369 fractional
  utilities → user chose the v4-native adaptation via AskUserQuestion.
  Shipped: `--space-1…8` tokens (4/8/12/16/24/32/48/64) in :root; radius
  scale snapped on-grid via @theme overrides (`rounded` 4→8, md 6→8, lg
  8→12, xl 12→16, **2xl 16→24, 3xl 24→32** — the rounder Duolingo look,
  intentional global visual change), `--radius-field` 14→16;
  `docs/design/SPACING_AUDIT_2026-07.md` = off-grid inventory (0.5×93,
  1.5×170, 2.5×82, 3.5×24, *-5×42…) with normalize-to mapping — phases 4/5
  burn it down file-by-file as components are redesigned. Verified: lint +
  252 vitest + build green; browser probe of computed radii (8/12/16/24/32)
  + --space-* live; screenshot eyeballed, no layout breakage.
- **2026-07-17 DESIGN PHASE 2: Nunito typography** — `app/layout.tsx` swaps
  Inter → Nunito via next/font (self-hosted, **variable axis 200–1000** per
  next/font docs recommendation instead of enumerating static 400–900 —
  covers the same weights in one smaller file), `--font-nunito` on `<html>`;
  `--font-sans` = Nunito → **rounded JP system fallbacks first** (Hiragino
  Maru Gothic ProN, then Hiragino Sans/Noto Sans JP/Yu Gothic) so Japanese
  text keeps the soft feel (Nunito has no JP glyphs). Palette-phase
  stragglers fixed in the same commit: viewport themeColor #22c55e/#16a34a →
  #58cc02/#131f24, manifest theme/background → #58cc02/#f7f7f7, icon +
  apple-icon gradients → feather ramp. Verified: lint + 252 vitest + build
  green; browser check — computed h1 font = Nunito + Maru Gothic chain,
  variable font `Nunito 200 1000 loaded` in document.fonts, screenshot
  eyeballed (rounded latin/digits, JP in maru-gothic). Dev-SW stale-CSS
  gotcha hit again — unregister SW before browser-verifying.
- **2026-07-17 DESIGN PHASE 1: Duolingo-inspired color palette** (user-driven
  6-phase design migration; phases 2–6 = Nunito font / 8px spacing / component
  redesign / vertical-card dashboard / confetti+bounce animations, each its
  own commit). Token-level swap in `app/globals.css`: brand ramp → feather
  green (#58cc02, 50–900), neutral polar surfaces + eel-gray text (was
  slate/blue-cast), semantic accents re-hued (info #2b70c9 humpback / danger
  #e02b2b cardinal-dark / warning bee-tint soft / --ai #8549ba purple), dark
  mode → deep blue-green night surfaces (#131f24/#202f36) with brighter
  accents (#79d633/#1cb0f6/#ce82ff). `--brand-strong` now = brand-700
  (#378700, the only ramp step with AA white text). **WCAG-AA held**: all 17
  text-bearing token pairs computed ≥4.5:1 (script in commit message era —
  fg 11.0 / muted 7.2 / faint 5.0 / semantics 4.5–5.7 light, 4.6–12.8 dark).
  Sweep: 92 hardcoded `emerald-*` → `brand-*` (17 files, repo token rule),
  `green-*` in plan/settings → brand, brand+teal mixed gradients unified to
  brand ramp (page/workout/weight), 15 emerald rgba shadows → rgb(88 204 2).
  Report/vitals teal accent family left intact (phase-4 decision). Verified:
  lint + 252 vitest + build green; browser light+dark screenshots on dev
  :3199 (SW-unregister needed — dev SW served stale CSS, known gotcha).
  **⚠️ trade-dress note**: palette is "Duolingo-inspired", not a 1:1 clone;
  flagged to user that full trade-dress cloning is a legal risk for a public
  beta — raw #58CC02 fills keep dark/white text decisions to phase 4.
- **2026-07-17 COUNCIL REVIEW FIXES (#1/#2/#5)** — post-`93740eb` council run
  (Claude-only; **Gemini/Copilot legs returned empty** — known [🔒user]
  blocker: Gemini CLI IneligibleTierError, Copilot account has no GPT model)
  found 2 Medium + 1 Low, all fixed: **#1** endpoint validation is now an
  **allowlist** of real push services (new `lib/push-endpoint.ts`:
  googleapis / mozilla autopush / mozaws / notify.windows / push.apple;
  closes arbitrary-public-host SSRF beacon AND the DNS-rebinding hypothesis;
  22 adversarial vectors unit-tested incl. decimal/hex loopback + suffix
  spoofs); **#2** push-send no longer burns the JST day on total delivery
  failure — subs-select moved BEFORE the dedupe insert (subscription-less
  call never inserts) and `counts.sent === 0` best-effort deletes the dedupe
  row (accepted trade-off: tiny double-send window under concurrency beats
  losing a day to one FCM blip); **#5** sw.js `notificationclick` gains a
  same-origin guard (off-origin/unparseable URL → '/') so the SW is
  independently safe, not transitively via server payload construction.
  Council also confirmed clean: RLS/policies, 401-first, push-phishing
  structural guard, service-role scoping, JST boundary (15:00Z roll).
  252/252 vitest (+22), lint+build green, anon probes still 401.
- **2026-07-17 P0 #7 SECOND HALF DONE: Web Push notifications (frontend + API)**
  — nudges now reach opted-in users with the app closed. Migration **015
  applied to prod**: `push_subscriptions` (endpoint UNIQUE, RLS owner policy)
  + `push_send_log` (PK `(user_id, sent_date)` = atomic max-1-nudge/JST-day —
  server-enforced, the localStorage marker is courtesy only). New
  `lib/push-send.ts` (DI core: `buildNudgePayload` from NUDGE_TEMPLATES +
  translations — payload 100% server-built, client controls only two enums =
  push-phishing guard; `sendPushNotifications` never throws, 404/410 →
  subscription self-heal delete, logs endpoint host only). `public/sw.js`
  +`push`/`notificationclick` handlers (focus-or-open same-origin). New
  `lib/push-client.ts` (subscribe/unsubscribe/`maybeSendSelfPush`; unsupported
  detect hides everything on plain iOS Safari). API: `POST/DELETE
  /api/push-subscribe` (401-first — never 403 so httpClient's access-code
  prompt can't fire; endpoint validated https/public-host/length = SSRF
  hygiene; **service-role upsert ON CONFLICT (endpoint)** so shared-device
  account switches rebind the row — user_id always session-derived; DELETE =
  RLS client, idempotent) + `POST /api/push-send` (env fail-closed 503 →
  enum-validate 400 → in-memory 10/min 429 → `push_send_log` insert-first
  23505 = already-sent-today → RLS-select own subs → lazy `setVapidDetails`
  → fan out). UI: `PushPermissionCard` on dashboard (authed + supported +
  permission=default only; explicit opt-in, sticky dismissal) +
  `PushSettingsRow` in /settings (permanent re-entry: on/off/denied/iOS-note
  states); `NudgeBanner` fires `maybeSendSelfPush` when a nudge is decided
  (client-triggered send-to-self validates the pipeline E2E until a server
  cron exists). Deps: `web-push` + `@types/web-push` (npm audit: the 2
  moderates are pre-existing @google/genai→protobufjs + eslint→js-yaml, not
  from web-push). i18n +10 keys ja/en. 17 new vitest (DI + vi.fn, repo idiom —
  no vi.mock). **Future server cron design**: `vercel.json` crons +
  CRON_SECRET-gated service-role route reusing `sendPushNotifications` +
  `push_send_log`; iOS requires Home-Screen install (unsupported-detect
  already handles it).
- **2026-07-16 BETA-P0 COMPLETION + HEALTH-LOG ROUND DONE (7 workstreams, 6
  commits `f4fed70…`)** — Beta P0 #4b/#5/#8 closed, #7 in-app half done
  (web-push send/SW/permissions still open) + vitals + symptom log + doctor
  report:
  1. **P0 #4b fake-default goals killed everywhere** (`f4fed70`) — single source
     of truth: `lib/storage.ts` exports `DEFAULT_GOALS` + `goalsEqualDefaults()`;
     `lib/data/profile.ts#getRealGoals()` = (onboarded && !skipped) || 
     customized, else null. ALL consumers fixed (log page, TrendsPanel
     adherence/macros, RecommendationCard, WeeklyReportCard, workout AI coach —
     missed by the ticket, CalorieContextBar, ProfileContext 3rd mirror).
     **No fabricated goals ever reach an LLM**: every AI surface gates behind a
     🎯 set-goals CTA. Badge engine takes `{goalsAreReal}` — water/calorie-goal
     badges can't fire off defaults (wrapper in `lib/data/badges.ts` passes it).
     Residual (intended): WaterTracker 2000ml = generic hydration heuristic.
  2. **P0 #5 empty-state CTAs** (same commit) — dashboard/log 「📷 最初の1枚」→
     /add; workout timeline → scroll+focus entry form; weight → open quick-form;
     TdeeCard insufficient-data now shows k/7-day progress bar instead of
     `return null`ing (MIN_DATA_POINTS=7 from lib/tdee, not FTUE doc's 3).
  3. **P0 #7 streak nudges** (`e309275`) — pure `lib/notifications.ts`
     `decideNudge()` (date/hour injected): streak-at-risk (JST≥18時, no log
     today, streak≥1, repair-first copy) > decay (≤1 activity day in last 4,
     ≥3 lifetime days guard); max 1/day, dismissal (JST day in
     `diet-tracker-nudge-dismissed`) silences all until tomorrow. In-app
     `NudgeBanner` on dashboard only — **no push/SW/permissions** (that's the
     remaining #7-web-push follow-up). Templates keyed for future server reuse.
  4. **P0 #8 Gemini responseSchema ×6 + raw-echo kill** (`f55c00f`) —
     `lib/gemini.ts` gains `jsonConfig(schema)` + `parseGeminiJson<T>` /
     `GeminiParseError` (fence-strip belt; withRetry stays transport-only).
     All 6 AI routes constrain decoding via `responseSchema` (suggest-workout
     merges into existing config; weekly-report = orchestrator only,
     specialists stay free-prose; recommend keeps `filterRecommendation` —
     schema ≠ safety). Every failure response is generic — no `{error, raw}`
     echo, no `error.message` internals (audit P1 #1 closed; consent route's
     DB error.message leak fixed as drive-by). NOT live-tested against real
     Gemini (needs authed session + key) — schema-mode output quality
     spot-check = [🔒user] follow-up.
  5. **Vitals** (`b59b41d`, migration **013 applied to prod** + SQL-verified:
     enum value, RLS, XOR CHECK + bounds CHECK both reject) — `vital_logs`
     per-measurement rows (BP 50–300/30–200, glucose 20–600 + context enum;
     wide plausibility only, **record-never-interpret** everywhere: no
     thresholds/colors/verdicts in UI or charts); `checkins` +sleep_quality/
     stress_level 1–5. New /vitals page (toggle forms, date-grouped neutral
     history, disclaimer), SideNav entry + /weight header link, check-in
     widget 2 optional 1–5 pickers, Trends BP/glucose/wellness charts
     (next/dynamic, render only with data). vitals_week 🩺 badge (5 days in
     rolling 7, mirrors workout_master).
  6. **Symptom log** (`6fdb58b`, migration **014 applied to prod** +
     SQL-verified: severity/duration CHECKs fire, RLS on) — `symptom_logs`
     per-event rows; `trigger_tag` (not `trigger`); related_meal/workout ids =
     **plain UUIDs, no FKs** (client-generated ids + guest mode) with names
     **denormalized at link time** so reports survive deletion. /symptoms page
     (datalist autocomplete common+past names, onset datetime-local, severity
     1–10 slider w/ neutral display, trigger chips, today's meal/workout link
     pickers), dashboard 最近の症状 widget (last 5), `lib/symptoms.ts` pure
     validation.
  7. **Doctor report** (this commit) — pure `lib/report.ts`
     `buildHealthReport(data, checkIns, range)` (symptom rows+counts, per-
     logged-day meal averages, workout sessions/categories/minutes, vitals
     min/median/max — summary stats only, weight series+delta, sleep/stress/
     water averages). `/report` page: 期間 selector (1週/2週/1ヶ月/custom JST),
     section include-chips, print-CSS A4 (`visibility` trick prints exactly
     `#print-report`, `break-inside: avoid`, `@page A4`) → `window.print()` =
     PDF保存. **Zero new packages** (no jspdf/@react-pdf). Header = 期間+作成日+
     匿名 only (no PII). CSS-bar severity timeline (no recharts in print path).
  **Streak semantics widened twice (intended)**: an activity day is now food OR
  workout OR weight OR water>0 OR **vitals OR symptom** (any-log); nudge/decay/
  weekly-challenge/badges inherit automatically. Verified: lint clean,
  **213/213 vitest** (+29 this round), build green (33 routes), browser E2E on
  dev :3000 (fresh-install dashboard = 🎯 CTA + no fabricated numbers +
  ContextBar absent; streak-at-risk banner fires at seeded 20:30 JST w/ streak
  + dismiss persists day-key; BP+glucose same-day entry → grouped history +
  vitals-only day ticks streak 3 + challenge 3/5; check-in sleepQuality=4/
  stressLevel=2 round-trip; symptom w/ trigger+severity → history + dashboard
  widget; report 2週間 all sections + section-toggle hides + empty range →
  honest no-data ×6 + print rules audited in CSSOM).
  **Deferred follow-ups**: symptom↔meal correlation analysis; CSV import for
  old-app symptom data; web-push sending (P0 #7 second half); live Gemini
  schema-mode spot-check.
- **2026-07-15 ENGAGEMENT ROUND DONE (Beta P0 #6 + extras)** — any-log streak +
  weekly repair ticket + first-log badges + fixed weekly challenge.
  **Streak redefined**: `getStreak()` now counts *any-log* days (food OR workout
  OR weight OR water>0) on **JST** day boundaries (was food-only, UTC); pure
  math in new `lib/streak.ts` (walk + ISO-week keys + look-ahead ticket
  consumption), wired in `lib/storage.ts`. One gap-day per ISO week is bridged
  by a repair ticket (bridged day does NOT count — honest logged-day count);
  consumed tickets persist in new `AppData.streakState.repairedDates`
  (**deviation from the plan's `lastRepairWeek: string|null`** — a week key
  alone can't keep bridging the same gap on recompute; dates are required for
  recompute stability, unit-tested). `streakState` also tracks `longest`
  (device-local only — server persistence of longest = documented follow-up);
  export/import merges it (max longest, union repairs). New `getStreakState()`
  (current/longest/repairAvailable) re-exported via `lib/data/badges.ts`;
  dashboard flame pill gets a 最長 tooltip. **Behavior change**: `streak3/7/30`
  badges now trigger off the any-log streak (workout-only users can earn them —
  intended per redefinition); descriptions reworded, verified live.
  **First-log badges**: `first_food` 🥇 / `first_workout` 💪 (once ever, existing
  award/hasBadge idempotence, dual-write flows automatically). **Weekly
  challenge (fixed)**: "log 5 distinct any-log days this JST Mon–Sun week" —
  derived live from entries (no client-side progress storage → no drift) in new
  `lib/data/weekly-challenge.ts`; best-effort dual-write upsert to new
  `weekly_challenges` table (**migration 012 applied to prod** + SQL-verified:
  enum +first_food/first_workout, RLS on, owner policy, UNIQUE(user_id,
  week_start); first-completion timestamp preserved across syncs);
  `database.types.ts` hand-extended (sanctioned). New
  `components/WeeklyChallengeCard.tsx` (CalorieBar-style token bar, aria
  progressbar, done state, renders in BOTH goal states per P0 #4a pattern) on
  the dashboard; i18n ja+en keys added. Verified: lint clean, **184/184 vitest**
  (19 new: ISO-week/JST/leap edges, repair semantics incl. recompute stability +
  no-waste look-ahead + cross-week tickets, storage integration), build green;
  browser E2E on dev :3000 (4 seeded scenarios: mixed-type streak=4 & challenge
  3/5; gap bridged → 2日 + repairedDates persisted; double-gap breaks → 1日, no
  ticket wasted, longest=9 tooltip preserved; 5 activity days → 5/5 100% bar +
  達成 state; badges no-dup across reloads). No reminders/notifications (no push
  infra yet — P0 #7), no selectable challenges, no dark patterns (generous
  ticket, no fake urgency).
- **2026-07-15 P0 #4a DONE: remove fake default goals from the dashboard** —
  `app/page.tsx` no longer renders the fabricated 2000/150/60/200/2000 as real
  targets. `goals` state is now `DailyGoals | null` (null = "no real goals");
  `loadData()` shows goals only when real — `(onboarding record exists && not
  skipped) || goals differ from the fresh-install defaults` (module-level
  `goalsEqualDefaults`, a hand-kept mirror of the unexported `DEFAULT_GOALS` in
  `lib/storage.ts`). Un-onboarded / skip-path devices now get a 🎯
  「目標を設定してください」empty-state card (CTA → `/onboarding`, secondary
  link → `/settings`) instead of fake numbers. `goalsReady` gates first paint so
  neither fake numbers nor the empty card flash before the client-only load.
  WaterTracker stays visible in both states (`goals?.water ?? 2000` = universal
  hydration guideline, not a fabricated nutrition target); header/streak/
  RecommendationCard/TdeeCard/meals/badges/FAB unchanged. 4 i18n keys added
  (ja+en) in `lib/i18n.ts` (second file in the commit — hardcoding JP would
  regress the English UI). Accepted false-negative: a user who manually saves
  exactly 2000/150/60/200/2000 sees the empty state; false-positive impossible
  for wizard completers. Verified: lint + 165 tests + build green; dev E2E both
  states (skip → 🎯 card, no fake targets, meals+water intact; wizard-completed
  → real 2,450 kcal / 2,150 remaining, empty card gone).
  **STILL open (P0 #4b, NOT fixed here — dashboard-only per ticket):** the
  fabricated defaults are still consumed by `app/log/page.tsx:159,184`,
  `components/TrendsPanel.tsx:80,91`, `components/RecommendationCard.tsx:181`,
  `components/WeeklyReportCard.tsx:81-84`, `app/plan/page.tsx:567`, and the badge
  engine (`lib/storage.ts:305,314`) — some send them to AI routes.
- **2026-07-15 SECURITY AUDIT (post-P0 #3, report-only)** —
  `docs/reviews/SECURITY_AUDIT_2026-07-15.md` (gitignored, not committed).
  No P0. P1: (1) AI routes leak upstream `Error.message` + echo raw Gemini
  output on parse failure (reflected injectable channel); (2) `research/export`
  query params unvalidated + IRB audit-log insert is fire-and-forget (PII can be
  read un-logged); (3) prompt-injection via verbatim user free-text (bounded:
  single-user, food output post-filtered but suggest-workout/coach free-text is
  not) — overlaps roadmap P0 #8 (zod + responseSchema). P2: **open-redirect
  guard in `auth/callback:86` is bypassable** (`//evil.com` passes
  `startsWith('/')` → `new URL` resolves off-origin; correction to the prior
  "positive" — phishing-grade only, PKCE means no token leak), no runtime input
  validation, unbounded arrays, shared access code in localStorage, no CSP/
  security headers. Answered user Q: non-AI routes do NOT need guardAiRoute
  (they're authed + session-derived id filters, no RLS-only route found).
  **FIXED 2026-07-24 (commit `8bc2655`):** `resolveSafeNext` now resolves
  `next` against `origin` via `new URL` and explicitly rejects
  `pathname.startsWith('//')`, matching price-commons' guard; 8 new unit
  tests in `app/auth/callback/callback.test.ts`. Remaining P1s (Gemini
  error-echo, unlogged export reads, prompt-injection) still open.
- **2026-07-15 P0 #3 DONE: suggest-workout guard + durable ai_usage daily quota** —
  `app/api/suggest-workout/route.ts` now goes through `guardAiRoute` (was the
  only AI route with inline auth; its 429 also gains the missing `Retry-After`).
  New durable per-user **JST-day** quota layer in `lib/api-guard.ts` backed by
  Supabase `ai_usage` (migration **011 applied to prod**): guard checks
  per-route `DAILY_QUOTAS` (analyze-food 100 / coach 200 / recommend 100 /
  suggest-workout 50 / weekly-report 20 / habit-report 20) + `GLOBAL_DAILY_QUOTA`
  400, **fail-closed** (quota-check DB error → 503, never a free pass); all 6
  AI routes charge via `recordAiUsage` (RPC `increment_ai_usage`,
  SECURITY DEFINER, auth.uid()-scoped, anon revoked) **only after a successful
  Gemini call** — failed requests never consume quota; recorder is best-effort
  (undercount over user-facing failure). Guests = authed-only quota by design
  (FK to profiles), still behind APP_ACCESS_CODE + in-memory limiter.
  Verified: lint + 165 tests + build green; prod SQL sanity (RLS on, grants
  correct); RPC upsert arithmetic live-tested in prod inside a rolled-back
  txn (2 calls → calls=2, est_tokens summed, JST date); dev guest E2E 200 +
  11th request → 429 `retry-after: 8`. NOT exercised: authed 429 in prod
  (needs a real session — [🔒user] E2E item).
- **2026-07-14 P0 #1 FIXED: consent-skip race** — three-layer fix: `proxy.ts`
  consent guard now **fails closed** (missing `profiles` row or query error →
  `/consent`, never inside the app unconsented); `app/auth/callback/route.ts`
  best-effort repairs a missing profiles row after code exchange (service-role
  upsert mirroring the `handle_new_user()` trigger, `ignoreDuplicates`, never
  breaks login); `app/api/consent/route.ts` detects a zero-row update and
  recovers via service-role upsert (or 500s honestly — never reports consent
  it didn't persist). lint + 165 tests + build green.
- **2026-07-14 P0 #2 FIXED: recommendation_feedback dual-write** —
  `lib/data/recommendation-feedback.ts` no longer re-exports the
  localStorage-only writer: `addRecommendationFeedback` now writes
  localStorage synchronously then upserts to the Supabase
  `recommendation_feedback` table when authenticated (fire-and-forget,
  `onConflict: user_id,item_type,item_name` = migration 005 UNIQUE key,
  latest-wins mirroring the local dedup); `lib/data/favorites.ts` now
  routes its `kind: 'favorite'` event through the wrapper instead of
  `@/lib/storage`, so ♡ feedback reaches the cloud too. Study pipeline
  (dashboard/export read the cloud table) unbroken going forward.
  `clearRecommendationFeedback` stays local-only (cloud history = research
  data). lint + 165 tests + build green.
- **2026-07-14 FTUE ONBOARDING WIZARD shipped (D4–D5)** — new `app/onboarding/`
  4-chip wizard (goal / body birth-year+sex+height+weight / experience /
  today's environment), every step skippable with an explicit labeled default;
  result screen = deterministic TDEE (Mifflin-St Jeor when body confirmed,
  食事摂取基準 EER sex-averaged otherwise) + kcal/PFC targets each with a
  1-line WHY, all badged 仮, CTA → first workout. Persistence via lib/data:
  goal+experience → health profile always; age/sex/height + weight entry ONLY
  when body step confirmed (defaults are never logged as measurements); goals
  → `updateGoals` (kills fake dashboard defaults on this device).
  `experience?` = new localStorage-only `UserHealthProfile` field (no DB
  column). Forced redirect in `proxy.ts` via `dt-onboarded` cookie (1y,
  per-device; consent still wins for authed users; guests gated too).
  New: `lib/data/onboarding.ts` (record+cookie),
  `components/onboarding/ChipGroup.tsx`. Browser-verified 3 paths on dev
  :3210 (complete → numbers exact vs Mifflin/EER tables + dashboard shows
  real targets; あとで skip → defaults recorded, nothing fabricated; body-skip
  → sex-averaged 2275 kcal + 仮 note, no weight entry). NOTE: redirect gate
  inactive in local dev (placeholder Supabase env → proxy pass-through);
  active in prod.
- **2026-07-14 FTUE & PUBLIC-BETA EXPERIENCE DESIGN landed (docs-only)** —
  `docs/roadmaps/FTUE_BETA_DESIGN_2026-07.md`: FTUE critical path + 12
  drop-off countermeasures, journey map D0–D30, session-start AI-trainer flow
  (CheckInWidget merged from /plan), meal-scan v2 result card + ≤3-tap
  correction + failure fallbacks, social LP + notification copy, retention
  D1–D30 (streak redefined = any-log day + weekly repair ticket),
  no-dark-pattern checklist, accessibility 5-pack, research evaluation plan
  (SUS @D14 / UEQ-S @D30), beta checklist, and a consolidated P0/P1/P2 that
  **supersedes the 07-13 roadmap's P0 ordering**. Two 🔴 bugs found in the
  audits, documented NOT fixed:
  1. **Consent-skip race** — nothing inserts a `profiles` row on signup, and
     the proxy only forces `/consent` for users WITH a row where
     `consented_at IS NULL` → fresh OAuth users likely skip the research
     consent wall entirely (ethics/validity, P0 #1).
  2. **recommendation_feedback pipeline broken end-to-end** — the study's
     core signal is localStorage-only (dual-write deferred) while the
     researcher dashboard + export read the CLOUD table (P0 #2).
- **2026-07-13 COMPETITIVE STUDY + REDESIGN ROADMAP landed (docs-only)** —
  reverse-engineering of 19 fitness/nutrition apps + gap analysis + 3-pillar
  redesign: `docs/research/COMPETITIVE_STUDY_2026-07.md` (ranking, retention
  mechanics, UX analysis, 4 publication opportunities) and
  `docs/roadmaps/REDESIGN_ROADMAP_2026-07.md` (environment-aware deterministic
  workout engine + LLM narrative design, photo workflow v2, P0/P1/P2, migrations
  011+ schema, API/UI changes). Locked decisions: exercise DB seeded from
  free-exercise-db (public domain); deterministic engine decides / LLM only
  explains; per-user daily AI quotas. No code yet.
- **2026-07-12 MULTI-GENERATION ROUND merged (PR #13, main `9af9ef1`)** — app now
  supports every generation 12+ per 日本人の食事摂取基準（2025年版）:
  `lib/nutrition-standards.ts` (EER/protein-RDA/%E tables, source-cited,
  cross-checked ×2), minor (12–17) calorie floor + growth warning + TdeeCard
  deficit-preset filter, senior (65+) protein floor 1.0 g/kg (**CKD cap wins** —
  tested), profile +sex/+height_cm (migration 010 **applied to prod**),
  settings 推奨値 button + 性別/身長 inputs, **18+ consent attestation gate**
  (client+server, `adult_confirmed_at`; minors → guest mode — vault `ADR-004`),
  large-text mode (112.5%). 165 tests. Browser-smoked personas 15/70.
- **Gotcha (Turbopack)**: editing `app/globals.css` while the dev server is down
  can leave a stale persistent-cache compile that survives restart + hard reload;
  `rm -rf .next` fixes it.
- **2026-07-05 PRODUCTION DEPLOYED** — https://diet-tracker-two-blue.vercel.app
  (Vercel project `diet-tracker`, team michaeltakaos-projects; deploys via
  `npx vercel deploy --prod --yes`).
- **2026-07-05 CRITICAL FIX `28d3d44`**: auth-lock deadlock — ProfileContext's async
  `onAuthStateChange` callback awaited `fetchProfile()` while auth-js held its
  navigator.locks mutex → lock held for the page's lifetime → **every Supabase
  dual-write silently degraded to localStorage-only**. Found live in the prod smoke
  test (this is why the dual-write tables had zero rows). Deployed prod needs this
  commit (redeploy if Vercel didn't auto-deploy).
- 2026-07-05 review-fix round `a7b9574` (pre-merge, on the stack): servings scale from
  immutable base (round-trip exact), AI-fill resets servings, validate() rejects
  non-finite/negative/oversized, favorites upsert `onConflict: user_id,name`,
  self-delete returns 500 on auth-cleanup failure, trends same-day dedupe (+test),
  migration 009 policies rerun-safe. Cross-vendor review: Copilot/GPT (gpt-5.4-mini)
  + Claude; **Gemini CLI leg DOWN** (IneligibleTierError → Antigravity migration,
  [🔒user]). Record: `docs/reviews/code-review-2026-07-05.md` (gitignored).
- 2026-07-03 competitor round's 4 stacked PRs (#9–#12) **merged to main 07-05**
  (merge order #9→#12, branches deleted).
- **2026-07-05 prod smoke test PASSED** (local dev vs prod Supabase, throwaway SQL
  user, Chrome DevTools): consent flow → `consented_at` set; food log at 1.5×
  servings → `food_logs` row with `servings=1.50, source='manual'`; ♡ favorite →
  `favorite_foods` row (`macro_highlight=高タンパク`); template → `meal_templates`
  row; **cascade erasure verified** — deleting `profiles` zeroed food_logs /
  favorite_foods / meal_templates / recommendation_feedback / tdee_estimates;
  auth user purged. Self-delete route fails SAFE without service key (500, UI
  error, localStorage kept).
- Guest mode fixed for production (`dt-guest` cookie, `b19e69b`): the login page's
  "Continue without an account" link was dead UI when Supabase is configured —
  proxy.ts redirected everything to /login. Found in post-deploy smoke E2E.
- Billing-audit A1 now on main (`6c476e1`): pr-review/issue-route workflows are
  `workflow_dispatch`-only.


## Next (snapshot before the 2026-10-13 trim, incl. completed items)
- **[auto] Beta P0** (per `docs/roadmaps/FTUE_BETA_DESIGN_2026-07.md` §11 —
  refines/supersedes the 07-13 roadmap's P0 ordering): 1) ~~🔴 consent-skip race
  fix~~ **DONE 07-14** (`e7852dc`); 2) ~~🔴 `recommendation_feedback` dual-write
  to Supabase~~ **DONE 07-14**; 3) ~~`suggest-workout` behind
  `guardAiRoute` + durable `ai_usage` per-user daily quotas~~ **DONE 07-15**
  (migration 011 in prod); 4) ~~kill fake default goals~~ **DONE: #4a 07-14
  wizard + dashboard, #4b 07-16 all consumers + AI gating** (`f4fed70`);
  5) ~~empty states → single next-action CTAs~~ **DONE 07-16**; 6) ~~streak
  redefinition (any-log day) + weekly repair ticket~~ **DONE 07-15** (+
  first-log badges + weekly challenge; migration 012 in prod); 7) ~~web push~~ —
  **trigger module + templates + in-app banner DONE 07-16** (`e309275`);
  **push sending/SW/permissions DONE 07-17** (migration 015 in prod; VAPID
  keys = [🔒user], server cron deferred by design); 8) ~~Gemini `responseSchema`
  migration ×6~~ **DONE 07-16** (`f55c00f`; live schema-mode spot-check =
  [🔒user]); 9) ~~session-start flow (env/time/equipment/energy; CheckInWidget
  merged /plan → /workout)~~ **UI DONE 07-21** (`ae4696e`), **engine wired
  2026-09-18** — `SessionStart` called the plain-LLM `/api/suggest-workout`
  until now; it posts to `/api/generate-workout` instead, so the deterministic
  engine picks exercises/sets/reps and the LLM only narrates. The flow's chips
  became engine inputs (`sorenessAreas`, `energyLevel`) alongside 14 days of
  logged workouts as per-muscle recovery data, and exercise swap re-runs the
  engine client-side (zero LLM calls). `/api/suggest-workout` +
  `WorkoutSuggestionCard` are now caller-less but retained and annotated —
  their documented scope (adjust an already-scheduled session) is a separate
  job from generation; 10) ~~cohort auto-assignment + SUS surface~~
  **DONE 07-21** (`ae4696e`) — minor spec deviation: the SUS card renders
  *adjacent to* (immediately after) `WeeklyReportCard` on `/log`, not nested
  inside it as the design sketch showed. Enablers
  carried from the 07-13 roadmap: exercise DB seed (free-exercise-db →
  ~120–150 curated, +pattern/JP names); `workout_sessions`+`workout_sets`
  per-set schema; environment-aware deterministic generation v1; ghost-text
  set-logging ergonomics.
- **[auto] `researcher_access_log` write errors were swallowed** —
  `/api/research/export` and `/api/research/participants` fired the IRB audit
  insert with a bare `.then(() => {})`, so a failed write left an invisible
  hole in the access log (and could surface as an unhandled rejection).
  ~~Open~~ **DONE 2026-09-18**: both sites now log `{ error }` and rejections
  to the server console; the write stays fire-and-forget by design so it
  never blocks the researcher's response.
- **[🔒user] SUS Japanese translation is unvalidated** — `SusSurveyCard`'s
  10 items are a working translation, not a back-translated or otherwise
  psychometrically validated Japanese SUS. Scores collected with it are not
  strictly comparable to published SUS norms. Needs advisor/expert review
  before any score is reported as a SUS figure in the thesis; not fixable in
  code.
- **[auto] Health-log follow-ups (07-16 round)**: symptom↔meal correlation
  analysis; CSV import for old symptom-memo-app data; Supabase→local hydration
  for vitals/symptoms (same gap as food — second device sees empty logs).
- **[🔒user] Web Push VAPID keys (07-17)** — run `npx web-push
  generate-vapid-keys` locally, then add to `.env.local` AND Vercel
  (Production + Preview): `NEXT_PUBLIC_VAPID_PUBLIC_KEY` + `VAPID_PUBLIC_KEY`
  (same value), `VAPID_PRIVATE_KEY` (server-only, never NEXT_PUBLIC),
  `VAPID_SUBJECT=mailto:<contact email>`. All code fail-closes without them
  (503 / UI hidden). Then post-keys E2E: enable on dashboard card → row in
  `push_subscriptions` → evening nudge → OS notification → click focuses
  dashboard → same-day repeat = already-sent-today → settings disable → row
  gone.
- **[auto] Web Push server cron** (design in Now 07-17): Vercel Cron +
  CRON_SECRET route so nudges fire without the user opening the app — the
  actual point of push; the current client-triggered send mostly mirrors
  in-app banners.
- **2026-07-24 scope change: "usable by other users" clarified as general
  public** (不特定多数), not just the known research/UX-test cohort. This
  does NOT reopen the consent/guest-mode design (ADR-004 already handles an
  unknown-population age split: 18+ attest via `/consent`, server-enforced
  in `app/api/consent/route.ts`; under-18 steered to on-device guest mode).
  It DOES raise the urgency of the items below — they now block **all**
  public users' login, not just the developer's own E2E test — and adds
  one new item (#5, rate limiting) that only matters once the app is
  reachable by unknown traffic.
- **[🔒user] to finish production — now blocking ALL public users' login,
  not just dev E2E**:
  1. Vercel env (Production): add `SUPABASE_SERVICE_ROLE_KEY` (enables export +
     participant self-delete + **push-subscribe upsert**) and confirm
     `GEMINI_API_KEY` value is current (photo AI). `APP_ACCESS_CODE` already
     set. Self-delete matters more now: real strangers may invoke their APPI
     deletion right, not just known participants.
  2. Supabase dashboard → Auth → URL Configuration: add
     `https://diet-tracker-two-blue.vercel.app` to Site URL / Redirect URLs
     (Google OAuth + magic link won't round-trip until then).
  3. Create a real account → authed full E2E: consent → recommend → export.
  4. Set researcher role for your own account (researcher_access_log flow).
- **[🔒user] Supabase dashboard → Auth → Providers: Google is DISABLED**
  (`external.google=false`) — the login page's Google button cannot work against
  this project until enabled (or hide the button).
- **[🔒user] Google Cloud Console → Credentials → OAuth client: confirm
  Authorized redirect URIs include the Supabase project's own callback**
  (`https://<project-ref>.supabase.co/auth/v1/callback`) — a separate config
  surface from both Supabase and Vercel; a mismatch here can also produce an
  opaque Google-side OAuth error at the callback.
- **[🔒user] general-public-only addition: Supabase dashboard → Auth → Rate
  Limits / Attack Protection** — review defaults, enable CAPTCHA
  (Turnstile/hCaptcha) before opening to unknown public traffic. No app-code
  rate limiter exists for `/login`, magic-link requests, or OAuth initiation;
  this repo relies entirely on Supabase's platform-level defaults, which
  have not yet been reviewed or enabled. Low-risk for a small known cohort,
  real abuse vector (unauthenticated magic-link spam) once the app is
  discoverable by anyone. Not solved in code — building a custom limiter
  would duplicate what Supabase already offers.
- **[🔒user] Gemini CLI ineligible** (IneligibleTierError) — migrate to Antigravity
  or council loses its preferred cross-vendor reviewer (Copilot/GPT still works).
- **[🔒user] local `.env.local` has placeholder NEXT_PUBLIC_SUPABASE_* values and
  no usable `SUPABASE_SERVICE_ROLE_KEY`** — local dev runs guest-mode-only until
  filled (smoke test worked around it via shell env; service-key routes untestable).
- W4 self-delete: cascade + fail-safe verified 07-05 (see Now); full route E2E
  (auth.admin.deleteUser leg) still needs `SUPABASE_SERVICE_ROLE_KEY` in env.
- ~~Authed dual-write spot-check~~ **DONE 07-05** (SQL evidence, see Now). Note:
  STEP-7 bulk migration rows leave `servings`/`source` NULL — backfill or accept.
- Review follow-ups (from 07-05 cross-vendor round, non-blocking): no Supabase→local
  hydration path (second device sees empty app — biggest sign-in value gap);
  MealCard edit coerces empty fields to 0 (pre-existing); favorites quick-add
  ignores the servings stepper (UX).
- Backlog (explicit cut list from the round): W1b bundled JP food DB (MEXT 成分表 —
  demoted per kill criteria; **revived *scoped* as P1 in the 07-13 roadmap**: top ~500
  washoku + pg_trgm, grounds photo v2 numbers). ~~W1c barcode/OFF~~ **SHIPPED
  2026-07-19** (COMPETITOR IMPORT PHASE A: `/api/product-lookup` + `lib/off.ts`,
  see entry above — no longer gated). Remaining: telemetry Supabase dual-write
  (needs migration + consent gating), recipes, full micronutrient UI,
  weight-page SVG → recharts, AccountSection full i18n retrofit.
- P1 research features: adherence prediction, habit phenotyping, TDEE-triggered goal adaptation.
- Stale open PRs #3/#6/#7/#8 predate the stack and have diverged from main —
  close or rebase decision pending (only #8's CI hardening was salvaged, via `6c476e1`).

## Last verified state (2026-06-11 … 2026-07-17)
- 2026-07-17 (council fixes): `npm run lint` clean, `npx vitest run`
  **252/252** (+22), `npm run build` green. Dev :3199 anon probes → 401 both
  routes; served /sw.js contains the same-origin guard. NOT empirically
  exercised: the sent===0 rollback (needs live Supabase + forced send
  failure — same [🔒user] VAPID/auth blocker).
- 2026-07-17 (web-push round): `npm run lint` clean, `npx vitest run`
  **230/230** (+17), `npm run build` green (35 routes, +2 push API).
  Migration **015 applied** to prod (`chkkpucuiyjdeqgyyszt`),
  `database.types.ts` regenerated (MCP). Pre-keys fail-closed verified on dev
  :3199: anon POST push-send/push-subscribe + DELETE all → **401** (never 403);
  dashboard card + settings row hidden (guest, no VAPID env); served /sw.js
  contains push+notificationclick handlers; console clean. NOT verified
  (blocked on [🔒user] VAPID keys + authed session): authed 503, real
  subscribe→OS-notification E2E, already-sent-today dedupe live, Vercel
  preview.
- 2026-07-16 (beta-P0 completion + health-log round): `npm run lint` clean,
  `npx vitest run` **213/213**, `npm run build` green (33 routes). Migrations
  **013 + 014 applied** to prod (`chkkpucuiyjdeqgyyszt`) with negative-case SQL
  sanity (XOR/bounds/severity/duration CHECKs all reject; RLS on both tables;
  badge_type 10 values). Dev :3000 browser E2E: 8 scenario checks pass (see
  Now). NOT verified live: Gemini schema-mode output quality (needs authed
  session + GEMINI_API_KEY), authed dual-write rows for vital_logs/
  symptom_logs (guest-mode E2E only — same [🔒user] auth blocker as before).
- 2026-07-15 (engagement round): `npm run lint` clean, `npx vitest run`
  **184/184**, `npm run build` green. Migration **012 applied** to prod
  (`chkkpucuiyjdeqgyyszt`) + SQL sanity (badge_type 9 values, weekly_challenges
  RLS+policy+indexes). Dev-server browser E2E: 4 seeded streak/challenge/badge
  scenarios all pass (see Now).
- 2026-07-12: main (`9af9ef1`, post PR #13 merge) — `npm run lint` clean,
  `npx vitest run` **165/165**, `npm run build` green. Migration **010 applied**
  to prod (`chkkpucuiyjdeqgyyszt`), `database.types.ts` in sync. Browser smoke
  (dev :3210, SW unregistered): age-70 推奨値 → 2350/60/65/338 exact; age-15 →
  2850 EER fill, consent blocked without 18+ checkbox, guest exit sets
  `dt-guest=1`; large-text 16→18px, persists, no overflow (dashboard, /log,
  BottomNav). Prod redeploy pending (Vercel auto-deploy from main, or
  `npx vercel deploy --prod --yes`).
- 2026-07-05: main (`28d3d44`) — `npm run lint` clean, `npx vitest run` **135/135**,
  `npm run build` green. Prod smoke test vs `chkkpucuiyjdeqgyyszt`: dual-write rows
  (food/favorite/template incl. migration-009 columns) + cascade erasure + auth-user
  purge all SQL-verified; throwaway user destroyed.
- 2026-07-05: main (`b19e69b`) — `npm run lint` clean, `npx vitest run` **135/135**,
  `npm run build` green. Production smoke E2E on
  https://diet-tracker-two-blue.vercel.app (Chrome DevTools): /login renders,
  guest link → dashboard/log/add/consent all render (screenshots verified),
  anonymous POST `/api/recommend` → **403 "Access code required"** (gate live),
  no-cookie `/` → 307 `/login?next=%2F`. Vercel Production env:
  `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` added (public
  values via Supabase MCP); `APP_ACCESS_CODE`, `GEMINI_API_KEY` pre-existing.
- 2026-07-03: migrations **006/007 confirmed live**, **008 + 009 applied** to prod
  (`chkkpucuiyjdeqgyyszt`) and verified; `database.types.ts` regenerated.
- 2026-06-11: trivy (lockfile) clean · gitleaks history scan: 9 findings, all triaged
  false positives.

## Moved from STATUS.md Now on 2026-10-14
- **2026-09-18 Engine wired into session-start (`203ef69`):** `SessionStart`
  posts to `/api/generate-workout` instead of the plain-LLM
  `/api/suggest-workout`, so the deterministic engine picks exercises/sets/reps
  and the LLM only narrates. Flow chips became engine inputs (`sorenessAreas`,
  `energyLevel`) alongside 14 days of logged workouts as per-muscle recovery
  data; exercise swap re-runs the engine client-side (zero LLM calls). Same
  round: `researcher_access_log` write failures are now logged instead of
  swallowed (`4f18a02`).

## Moved from STATUS.md on 2026-10-14 (Last verified state)

- 2026-07-17 (council fixes): `npm run lint` clean, `npx vitest run`
  **252/252** (+22), `npm run build` green. Dev :3199 anon probes → 401 both
  routes; served /sw.js contains the same-origin guard. NOT empirically
  exercised: the sent===0 rollback (needs live Supabase + forced send
  failure — same [🔒user] VAPID/auth blocker).

## Moved from STATUS.md on 2026-10-14 (Now)

- **2026-10-02 Swap fix:** the session-start swap control toggled between two
  exercises (memoryless "first alternative not in plan"). Now `alternativesFor()`
  returns the full same-part pool and `nextSwapCandidate()` remembers swapped-out
  ids (wraps after a full cycle); the button disables when nothing is left.
  Verified: vitest 572/572, lint 0 errors (3 pre-existing warnings), build exit 0;
  regression test fails (2 distinct vs 6) with the memory removed. Pushed
  (`7785f98`, `main` = `origin/main` as of 10-13).

- **2026-10-13 CI, security and housekeeping round — merged + deployed
  (`main` `448aa58`):**
  - PR #14: `ci.yml` gains a 4th job (`test` → `npm test`); CI had run only
    typecheck / build / lint, so vitest did not gate `main`. `STATUS.md`
    trimmed 1094 → under 200 lines, the rest moved verbatim to the archive.
  - PR #15: `next` + `eslint-config-next` 16.2.6 → **16.3.8**, `vitest` +
    `@vitest/coverage-v8` → 4.1.11, `npm audit fix` (no `--force`). `npm
    audit` had been red on `main` since at least 09-28 with 18 findings
    (1 critical, 12 high); the critical was `next` itself, incl. proxy bypass
    under Turbopack (GHSA-6gpp-xcg3-4w24) and RCE in `next/og` /
    Image Optimization (GHSA-vcvr-r3jv-pc5j, GHSA-2xp9-vwfh-vxw4).
    Exploitability on this deployment was not tested. Production deps now
    audit clean.
  - PR #16: `proxy.ts` matcher excludes `/icon` and `/apple-icon` — both are
    extension-less, so anonymous visitors got 307 → `/login` instead of the
    image linked from every page's `<head>`.
  - PR #18: `runtime = 'edge'` removed from `app/icon.tsx` /
    `app/apple-icon.tsx` (deprecated in 16.3; both now prerender statically);
    `lib/__tests__/proxy-matcher.test.ts` pins the matcher (24 cases, via
    Next's `unstable_doesMiddlewareMatch` — experimental API).
  - PR #19: `security.yml`'s grep-based secret check was a silent no-op
    (`fatal: bad revision 'origin/main...HEAD'` on a shallow checkout,
    swallowed by `|| true`). Replaced by a `gitleaks` 8.30.1 job on the PR
    commit range: binary verified by sha256, config read from the base commit.
  - Closed stale PRs #3 (0 commits missing from `main`), #6 (2), #7 (4 own),
    #8 (3 own) — branches kept; whether the unmerged work was re-implemented
    on `main` later was not checked.

## Last verified (moved from STATUS.md 2026-10-29)
- 2026-10-13: `main` (`448aa58`, deployed) — CI green: TypeScript / Build /
  ESLint / Vitest (**596/596**, 50 files) / npm audit; `gitleaks` ran on
  PR #19 (1 commit scanned, no leaks) and is skipped on push by design. Local
  at `99e5c8b` on Next.js 16.3.8: `tsc --noEmit` exit 0, `npm run lint`
  0 errors (3 pre-existing warnings), clean `npm run build` exit 0, vitest
  596/596 on Node v26.0.0 and v22.23.3. Prod
  (https://diet-tracker-two-blue.vercel.app, anonymous curl):
  `/`, `/login`, `/manifest.webmanifest`, `/sw.js`, `/robots.txt` → 200;
  `/icon`, `/apple-icon` → 200 `image/png` (byte-identical to the local
  build, both opened and checked by eye at `99e5c8b`); `/dashboard` → 307
  `/login?next=%2Fdashboard`; `dt-guest=1` on `/dashboard` → 307
  `/onboarding`; anonymous POST `/api/recommend` → 403. NOT verified: any
  authed flow, image optimization, a gitleaks finding failing CI.

## Now (moved from STATUS.md 2026-10-29)
- **2026-10-13 CI, security and housekeeping round — merged + deployed
  (`main` `448aa58`):** PRs #14–#19: vitest now gates CI; `next` 16.2.6 →
  16.3.8 (cleared 1 critical + 12 high audit findings); proxy matcher
  excludes `/icon` and `/apple-icon`; gitleaks PR scan replaces a no-op
  secret grep; stale PRs #3/#6/#7/#8 closed (branches kept). Full entry in
  the archive.

## Last verified (moved from STATUS.md 2026-11-04)
- 2026-10-14: `feat/trial-data-notice` (local) — `npm run lint` 0 errors
  (3 pre-existing warnings), vitest **612/612** (51 files), clean
  `npm run build` exit 0, `tsc --noEmit` exit 0. Local prod build :3199
  (placeholder Supabase env, so the proxy is bypassed): `/consent` → 404,
  POST `/api/consent` → 404, `/dashboard` `/settings` `/onboarding` → 200.
  Migrations 001–025 applied to an in-memory Postgres (pglite, stubbed
  `auth` / `storage`): all 14 queries in `cohort-queries.sql` ran on 7
  synthetic users and matched hand-computed values (KM 0.833 / 0.625,
  attainment 0.67 / 1.10, unconsented user excluded); RLS: own
  `goal_history` insert OK, other user's insert / own `consented_at` /
  `role` change denied, update + delete of history rows affect 0 rows,
  a backdated `recorded_at` is overwritten by the server, profile delete
  cascades. `/code-review medium` run: 10 findings, 8 fixed, 2 documented
  (no `goal_history` backfill; SUS day-14 counts from the signature date). NOT verified: any authed flow against real
  Supabase (the goal dual-write, the export consent filter, the 429 message
  as rendered in each client), 025 on prod, the queries on prod.

## Now (moved from STATUS.md 2026-11-04)
- **2026-10-14 Six-month study prep (branch `feat/trial-data-notice`, pushed
  10-29, draft PR #21):** the trial data is now meant for research
  (vault `ADR-007`, supersedes `ADR-006`; status *proposed* until the advisor
  answers the three questions on slide 14).
  - In-app consent removed: `/consent`, `/api/consent`, the `proxy.ts`
    redirect and the `consent*` i18n keys. Consent is the signed paper form;
    `consented_at` is set by hand (`docs/trial/consent-roster.sql`).
  - Goals reach the server: `updateGoals` dual-writes `profiles.goal_*`;
    `goal_history` (migration `025`, **not applied to prod**) keeps the
    starting purpose and goal weight. 025 also freezes `consented_at` for
    user-scope writes.
  - Export only users with `consented_at` set; Gemini quota → readable 429
    in all 9 AI routes. Docs: `docs/SPEC.md`, `docs/trial/` (consent form,
    guide, `cohort-queries.sql` S0–S5b / W1–W5). Advisor slides:
    `~/大学院/研究室/research-plan-2026-10/` (14 pp, synthetic screenshots).

## Last verified (moved from STATUS.md 2026-11-12)
- 2026-10-30: `fix/study-p0` (P0-12 + review fixes) — lint 0 errors (3 pre-existing
  warnings), `tsc` 0, vitest **646/646** (55 files), clean build. Browser
  (own headless Chrome 156 over CDP — the chrome-devtools MCP profile was
  locked; clock pinned to 01:11 JST, 390×844): header 10月30日, water key /
  weight / meal `date` 10-30, meal `addedAt` error 0 h (was 24 h);
  onboarding untouched → 0 weight rows, goal weight null; 60→70 / goal 65
  stored; ジム/30分 preselected on /workout. 10-29 secscan of #21: gitleaks
  clean, semgrep 11 pre-existing. NOT verified: FAB overlap (B2, P0-3 still
  open), any authed flow / server write, a real wall-clock 00–09 run.

## Now (moved from STATUS.md 2026-11-12)
- **2026-10-29 Status review + ADR-008 P0 started.** Product done and live
  (`main` `f8a3d37`); research has **no data yet** — waiting on the advisor's
  3 answers (none at 10-29), the [🔒user] setup items, and the ADR-008 P0
  bugs. `feat/trial-data-notice` pushed → **draft PR #21**. Branch
  `fix/study-p0` (stacked on it): `7209390` empty-storage `getAppData()`
  handed out shallow-copied defaults, so add*() mutated them and old rows
  reappeared after storage was cleared (deep copy + test); `a6c43db`
  **P0-1** — every stored `date` is the JST day, `addedAt` no longer 24 h
  early before 09:00 (`lib/format-date.ts` JST helpers; incl. 2 server routes).
  10-30: `fa76cef` **P0-5** (untouched body steppers never stored, B6;
  onboarding place/time seed the check-in, minutes 15/30/45/60+, B6b);
  `ba225e9` **P0-12** (目標体重 stepper, stored only when set; scope
  `'weight'`). Browser-verified at a pinned 01:11 JST — results in
  `~/大学院/研究室/app-analysis-2026-10/remeasure-2026-10-30/`.

## Last verified — moved from STATUS.md 2026-11-12
- 2026-11-04: `fix/study-p0` (P0-9/10/11) — lint 0 errors (3 pre-existing
  warnings), `tsc` 0, vitest **666/666** (58 files). Study build: `next build`
  OK; production without the flag → build error; headless Chrome: no guest
  links on `/` `/login` (normal build shows them); `/api/build-info` returns
  the sha. Freeze script vs stub: exit codes 0/1/1/2/2/2 as specified. pglite
  001–027, 6 synthetic users: own `study_start_at` change denied; carry-over
  w0 = 78 (not trial 80), trial goal weight kept; pre-day-0 rows excluded;
  unset day 0 flagged by R3/W5; 14/14 queries run. `/code-review medium` 9
  findings (6 fixed, 3 deferred); `/sec` OK. NOT verified: authed flows /
  real Supabase writes, 026/027 on prod, Vercel settings.

## Now — moved from STATUS.md 2026-11-12
- **2026-11-04 ADR-008 P0-9 / P0-10 / P0-11** (`fix/study-p0`, draft PR #22).
  **P0-9**: migration `026` adds `profiles.study_start_at` (researcher-only,
  frozen like `consented_at`); `cohort-queries.sql` day 0 = its JST date,
  participants need both columns, purpose / goal weight = value in effect
  at day 0; `consent-roster.sql` R2 sets both (R2b moves day 0). **P0-10**:
  `NEXT_PUBLIC_STUDY_BUILD=1` hides the guest links and `proxy.ts` ignores
  `dt-guest`. **P0-11**: migration `027` stamps food/weight/workout rows
  with `build_sha` + `study_build` (unstamped retry if 027 is missing);
  `/api/build-info`; `scripts/check-study-freeze.mjs` + weekly procedure
  `docs/trial/freeze-check.md`; Vercel production build fails without the
  flag. **026 / 027 not applied to prod.**

## Last verified — moved from STATUS.md 2026-11-13
- 2026-11-12: `fix/study-p0` @ `c38166d` — lint 0 errors (3 pre-existing
  warnings), `tsc` 0, vitest **748/748** (66 files), `next build` OK
  (unsandboxed). Browser (headless Chrome 156 over CDP, fresh profile,
  `GEMINI_API_KEY= next dev`, guest, clock 01:00 JST, 390×844): header
  11月12日; 72.4 → 最新 72.4; FAB centre → /add with the feedback button
  and the install banner (forced `beforeinstallprompt`) shown — before
  `5100946` the banner covered it; storage full → toast, nothing stored;
  4000×3000 noise JPEG 12.2 MB → 1280×960 preview ≈404 KB; no key → one
  /api/generate-workout (200) + plan; /login Japanese. `/code-review medium`
  10 findings: 9 fixed, 1 partly (copy-yesterday). NOT verified: outbox
  against Supabase (needs sign-in + 028), migrations on prod, Vercel.

## Moved from STATUS.md Now (2026-11-17)
- **2026-11-04 ADR-008 P0-9 / P0-10 / P0-11** (`fix/study-p0`): day 0, no
  guest mode in the study build, build stamp. Full entry: archive (11-12).

## Moved from STATUS.md Last verified (2026-11-17)
- 2026-11-12 (later): `fix/study-p0` — lint 0 errors (3 warnings), `tsc` 0,
  vitest **748/748**, study `next build` OK (unsandboxed). Prod Supabase:
  `list_migrations` ends 024, 027, 028; rows before = after (profiles 2,
  food 0, weight 1, workout 0); 8 `build_sha`/`study_build` columns;
  security advisors: nothing on `client_sync_health`. W6 ran on prod
  (with `created_at` standing in for `study_start_at`, which needs 026):
  2 rows, 0 reports. Freeze script vs prod: exit 2 (no `study-v1` tag);
  prod `/api/build-info` = 404 (ships with #22). `/sec` OK.

## Moved from STATUS.md (2026-11-17 trim: stale after ADR-011 / older Now detail)
- **[auto] Web Push server cron** — Vercel Cron + `CRON_SECRET` route so
  nudges fire without the app being open; the client-triggered send mostly
  mirrors in-app banners.
- **[auto] JP food text search** — MEXT 成分表, top ~500 washoku + `pg_trgm`;
  also grounds photo-AI v2 numbers.
- **[auto] Health-log follow-ups**: symptom↔meal correlation analysis; CSV
  import for old symptom-memo-app data.
- Backlog: recipes, micronutrient UI, weight SVG → recharts, AccountSection
  i18n; research ideas: adherence prediction, habit phenotyping, TDEE goals.

- **Duolingo phase 7 (hero gradient) = stay flat, no change** (2026-07-21):
  the `StreakHeader.tsx` flat `bg-fox` banner is intentional; older ad-hoc
  `bg-gradient-*` uses (e.g. workout hero) are style debt, not retrofit targets.
- `/api/suggest-workout` + `WorkoutSuggestionCard` are caller-less since
  2026-09-18 but retained on purpose — adjusting an already-scheduled session
  is a separate job from generation.
- `next` is pinned exactly; 16.3.8 was chosen over 16.4.0 as the smallest
  jump clear of every advisory (2026-10-13).

- **2026-11-12 ADR-008 P0 code complete** (`fix/study-p0`, draft PR #22,
  pushed): P0-2 `0f8fbe6`, P0-4 `cc1baa1`, P0-3 `d809549` + `5100946`
  (install banner also covered the FAB — found in the browser check), P0-8
  `962d598`, P0-6 outbox + `028` `19fec03`, P0-7 `9e893ad`, docs + P0-13
  draft `30e9dd8`; review fixes `7d686f4` (outbox) + `c38166d`. Commit-level
  detail: vault ADR-008 Progress. Evidence:
  `~/大学院/研究室/app-analysis-2026-10/remeasure-2026-11-12/`.
  **11-12 later: `027` + `028` applied to prod (rows unchanged, no new
  advisor finding). `025` + `026` held — see Blockers.** Also: W6 query +
  time-zone / sync-health rules decided, weekly
  `.github/workflows/freeze-check.yml`.

## Moved from STATUS.md 2026-11-27
- **2026-11-12 ADR-008 P0 code complete** (`fix/study-p0`, draft PR #22):
  P0-2…P0-13; `027` + `028` applied to prod, `025` + `026` held (Blockers).
  Commit list + evidence: archive (11-17) and vault ADR-008 Progress.
- 2026-11-13: `fix/study-p0` @ `019d5bd` (merge of `main` via
  `feat/trial-data-notice` `559e8f5`) — lint 0 errors (3 warnings), vitest
  **748/748** (66 files), study `next build` exit 0 (unsandboxed), `tsc` 0,
  `npm audit --omit=dev` 0 vulnerabilities; `next` 16.4.1,
  `eslint-config-next` 16.4.1, `sharp` 0.35.5, `fake-indexeddb` 6.2.8.
  `feat/trial-data-notice`: vitest 612/612, same lint / tsc / build / audit;
  PR #21 checks all pass (incl. `npm audit`). Prod `/` + `/login` 200 after
  #23. Later: Supabase Redirect URLs + `http://localhost:3000/**` (4
  entries, Site URL unchanged). NOT verified: outbox against Supabase,
  PR #22's Vercel previews (pending at push time), 025/026.

## Moved from STATUS.md on 2026-12-02 (Now)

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

## Moved from STATUS.md on 2026-12-02 (Last verified state)

- 2026-11-17: `refactor/core-loop` @ `ef2b403` (after `/code-review high`:
  10 findings, 9 fixed, 1 = documented gate for 029) — lint 0, `tsc` 0,
  vitest **480/480** (43 files; legacy-key test fails on the unfixed code),
  study `next build` exit 0 unsandboxed (one run first stopped on Next's
  advisory notice for 16.4.1; the re-run passed). Core-loop probe vs the
  pre-review `after/`: no change (meal 4 taps, weight 2, home 1,034 px,
  1 card above the meal list) — `core-loop-2026-11-17/after-review-fixes/`.
  NOT verified: 029 on any database, outbox with 029, Vercel preview.
