# FinPilot implementation status

Deadline December 3, 2026 at noon Vietnam time (UTC+7).

- [x] Phase 1 foundation and Vietnamese workspace.
- [x] Phase 2 demo and hosted ledger, dashboard, deterministic calculations, Auth and RLS. Prior Chrome checks verified refresh, logout, cross-account isolation and dashboard synchronization through transaction CRUD. Hosted synthetic transactions were removed.
- [x] Phase 3 deterministic forecasts, simulator and savings goals. Hosted verification after migration covered both users' goal CRUD, persistence after re-login, bilateral RLS, anonymous denial and blocked owner reassignment. Both synthetic goals were deleted and verified absent.
- [x] Phase 4 Gemini SDK with seven validated read-only tools, synthetic demo, and owner-scoped personal flow behind separate provider configuration and consent.
- [ ] Review provider data policy, configure an approved private Gemini project and verify personal mode with synthetic account records before enabling it. Confirm active project limits in AI Studio.
- [x] Harden email registration and password recovery, and verify live Gmail SMTP delivery and PKCE callbacks against hosted Supabase.
- [ ] Verify deployed Upstash quota storage. The cross-process smoke command is ready and has passed with a mocked REST transport. Live verification is blocked until both Upstash REST variables are configured. Confirm project usage limits in AI Studio.
- [x] Phase 5 premium consumer redesign, original brand assets and responsive application shell.
- [x] Phase 5.5 financial and behavioral intelligence.
- [ ] Vercel release and live smoke test. Custom Gmail SMTP and both email templates configured by the team.
- [ ] AI categorization, budgets, CSV import and durable conversation history. AI writes require a separate confirmation flow.

## Phase 4 verification

Lint, typecheck, 19 unit tests, production build and Git whitespace check passed. Live Gemini 3.5 Flash Lite exercised all seven tools across the five Vietnamese scenarios, a combined summary and goals lookup, and a purchase follow-up. A deliberately unavailable primary triggered a live Gemini 3.1 Flash Lite response. All provider tests used synthetic data.

Production Chrome covered Copilot consent and reset, layouts at 390, 768 and 1440 px, and browser errors. It also covered demo forecasts and simulator, demo goals, hosted password login, session reload, dashboard synchronization, cross-account isolation and logout. The synthetic transaction was removed. The personal Copilot route rejected unsigned and mismatched owners. The app's exhausted request limit returned HTTP 429 with Retry-After. The end-to-end personal provider success path and deployment-wide quota remain to be verified.

## Authentication and reliability verification

- Chrome verified hosted public registration, preconfirmation login denial, both Gmail templates, email confirmation and recovery exchanges, login, logout, reload persistence, and password update. The isolated recovery session could not open the account ledger. A used confirmation link and invalid/expired callback responses returned the appropriate UI.
- A stale production process on port 3000 returned 500 for its old stylesheet. Fresh dev on port 3000 and an isolated production preview on port 3001 both returned CSS 200 and showed computed Tailwind styles at 390, 768 and 1440 px.
- Simulated upstream HTTP 429, HTTP 503 and request timeouts verified fallback attempts and safe API error responses. Shared Redis request shape, quota decisions and missing/malformed configuration were covered with a mocked transport. Live Upstash remains a deployment check. Personal Copilot remains disabled pending provider approval.

## Phase 5 verification

- Lint, typecheck, all 20 unit tests, production build and Git whitespace check passed.
- Production Chrome captured 55 screenshots of 11 screens at 390, 768, 1024, 1440 and 1920 px. Checks covered stylesheet loading, horizontal overflow, Vietnamese headings, VND formatting, responsive navigation, invalid links and console errors. Targeted Chrome checks covered the sign-up form and contrast of text, controls and focus tokens.
- Chrome exercised all four demo forecast horizons, a purchase that projected a shortfall, and demo goal CRUD and persistence. Both hosted accounts signed in. Session reload, isolation, logout and dashboard updates after transaction create, edit and delete passed. Synthetic test transactions were removed. A real Gemini demo reply passed using synthetic data.
- Hosted SMTP delivery and account confirmation were verified in the hardening phase. Phase 5 rechecked auth screen behavior and invalid-link presentation. Live Upstash, personal Gemini provider approval and Vercel remain pending.

## Phase 5 navigation and landing correction

- The public landing page remains at the root in every session. Workspace links retain the selected ledger in the URL. The FinPilot mark and the demo exit both return to the public page. The personal entry checks the account session with Supabase and opens the personal ledger or login.
- Demo data remains browser-local. Mode changes remount the ledger context. Successful sign-in, confirmation and logout notify other tabs, which clear their rendered private data before revalidating.
- The landing page uses the existing synthetic ledger, forecast chart and deterministic calculators for its examples. The Copilot illustration is labeled and its action opens the real demo chat. Forecast horizons and purchase timing are interactive.

- Production Chrome passed all six requested navigation journeys at 390, 768 and 1440 px, including refresh and back/forward. A two-tab test verified that a directly opened second account replaces the first account view and that logout clears the other tab. Hosted transaction CRUD, isolation and dashboard updates passed, with synthetic records removed.
- The landing page was captured and checked at 390, 768, 1024, 1440 and 1920 px. At 1440 × 900 it spans 7.94 viewport heights. Forecast, purchase and FAQ interactions passed. Lint, typecheck, all 20 unit tests, production build and real Gemini demo smoke passed.
- Release follow-ups remain Vercel deployment, live Upstash verification and approval before enabling personal-ledger AI.


## Phase 5.5 financial and behavioral intelligence

- Phase 5 audit found historical cash flow, cash-shortfall forecasts, purchase scenarios, and goal planning already available. Aligned category comparisons and monthly recurring inference were partial. Weekday/month-part patterns, unusual spending flags, and proactive dashboard insights were missing.
- Added the deterministic intelligence panel and the eighth read-only tool. Preserved the existing seven tools and added next-month projection, two-date purchase comparison and per-goal monthly savings gaps. Seeded new demo sessions with a repeated weekend pattern, one-time tuition, inferred recurring bills and a savings goal.
- Personal Copilot remains disabled. Before activation, approve current provider terms, verify a dedicated paid Gemini project, check audience eligibility, and verify the private staging path with synthetic accounts. Upstash live verification and Vercel deployment remain open.

- Final lint, typecheck, 28 unit tests, production build and Git whitespace check passed. Chrome at 390 and 1440 px verified on-device dashboard recalculation, seeded goals and zero Copilot requests. Regression Chrome verified four forecast horizons, the simulator, demo goal CRUD, hosted transaction CRUD and two-account isolation. Synthetic hosted transactions were removed.
- Live Gemini 3.5 Flash Lite selected the expected tools in six Vietnamese scenarios. Displayed results matched deterministic synthetic evidence. A seventh request omitted the purchase price and received a clarification without a simulated figure. The personal feature gate and missing consent rejected requests before provider execution. Paid private-provider staging and production deployment were outside this verification.

## Phase 6 release checkpoint

- Prepared [production setup, inventory and rollback](RELEASE.md). No Git commit, remote or linked Vercel project was present in the workspace. The next checkpoint is the GitHub repository URL.
- The Copilot demo accepts only server-owned questions. Hosted AI defaults off and requires operator approval, 18+ attestation and a Vietnam country signal. The private provider keeps separate credentials and model settings and remains disabled.
- Lint, typecheck, 30 unit tests, production build and Git whitespace check passed. The runtime dependency audit reported zero vulnerabilities. Local production Chrome at 390 px passed stylesheet and layout checks, synthetic Gemini savings evidence (3,333,334 VND/month), rejection of free text and underage requests, and the disabled private endpoint check.
- Real Upstash verification stopped because both REST variables are missing. Production URL, deployed browser/auth tests, hosted Gemini audience approval and real shared-quota verification remain pending.
