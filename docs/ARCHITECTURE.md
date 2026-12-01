# FinPilot architecture

## Financial core

The Next.js App Router layout provides two explicit modes. Demo uses a versioned localStorage ledger per origin and browser profile. Tabs in one profile share it. The active mode is stored per tab. A new profile seeds synthetic records, and resetting replaces only demo records. Browser storage clearing removes demo changes. Concurrent edits to the same demo record use last-write-wins behavior.

The personal ledger keeps records in client memory and Supabase PostgreSQL. Next.js server actions use a per-request Supabase SSR client and HTTP-only cookies. Each private load or write verifies the user with Supabase Auth. Mutations verify the current identity against the loaded ledger identity. The migration grants authenticated access, restricts writable columns, and enforces row ownership with PostgreSQL RLS. Reads page by UUID. No service-role key is used. Very large ledgers are loaded in full and recent activity may require a refresh when another device edits records.

## Calculations and tool interfaces

`src/lib/finance` holds validated transaction types and pure, deterministic integer VND calculations. For the selected period, opening balance is net recorded activity before the start. Current balance adds the selected period's net through the Vietnam calendar date. Future dated records remain in the ledger and are excluded from as-of totals. Savings rate is net divided by income or unavailable for zero income. Budget utilization is expenses divided by an explicitly provided positive budget. Dashboard charts use the same calculations as the displayed amounts.

`createFinancialService(repository)` defines `getFinancialSummary(period, budgetVnd?)`, `getTransactions(filters?)`, `getSpendingByCategory(period)`, `getMonthlyCashFlow(asOf, months?)`, and `createTransaction(input)`. Bind each service to a trusted, already scoped repository. Forecast, purchase simulation, and savings plans use deterministic calculations. Savings goals have separate browser storage and an owner-scoped Supabase table. AI write tools must produce proposals and require explicit confirmation and duplicate protection before persistence.

## Gemini

The Node.js `POST /api/copilot` route validates origin, request size, consent and user turns. The bounded Gemini loop validates tool names and arguments. Gemini selects evidence and a Vietnamese response template from an allowlist. The server generates all displayed finance figures. Gemini cannot invent a purchase price, extra monthly cost, savings target or saved amount. The app checks positive tool amounts against numerically expressed currency in user turns and asks for clarification when absent. The browser keeps the transcript in memory and sends up to five user turns.

Demo always uses a fixed synthetic dataset. Personal mode requires explicit opt-in, a separate privacy-approved paid Gemini project, and a Supabase session matching the owner who opened the chat. Gemini receives the question and tool names and evidence indices. Personal figures stay within FinPilot. Goals are loaded on demand with the same owner check. Copilot responses use no-store.

On Vercel, network and account request limits and provider-call budgets use atomic expiring Redis reservations via Upstash REST. Account and network keys are HMAC-hashed. The API fails closed when quota storage is unavailable. Local-only process counters support development. Every provider call consumes a reservation, including fallback calls. Gemini project quotas also apply. Timeout, quota, invalid output and availability errors are explicit. The model fallback is configurable. All registered tools are read-only.

## Authentication lifecycle

Signup and password recovery preserve the Supabase ConfirmationURL email templates. Both flows use server-side PKCE. The root forwards the flow ID and recovery purpose to a fixed internal callback and discards provider error details. Recovery uses a separate cookie namespace, a verified Supabase session, and a 15-minute signed marker bound to that session's access token and checked again by the password action. Ledger routes use the ordinary account namespace. A successful password reset clears the recovery session and returns to login.

## Hosted isolation verification

With two confirmed test users, create one synthetic record per user and keep each ID private to the test. As user B, query user A's ID via the Data API and expect zero rows. Request update and delete with returned representations and expect zero affected rows. Attempts to insert or update `user_id` should be rejected. Recheck user A's record unchanged. The unauthenticated role should be denied table access. Use only publishable keys and per-user sessions for consumer-path checks.

## Predictive model

The forecast uses the as-of ledger balance, scheduled dated entries, and a rounded daily average of non-recurring expenses over the last 30 calendar days. It requires two historical transaction dates within 90 days and one at least 14 days old. An inferred monthly pattern matches direction, category, and local-only normalized description across consecutive months 25–35 days apart, with at least two observations and the latest within 35 days. Ambiguous months stop the streak. The latest amount anchors the forecast. If all qualifying observations were at month-end, the forecast preserves that convention. A matching future dated row overrides its month. Future dated rows are scheduled entries, and the schema does not contain a user-confirmed recurring rule. Unscheduled irregular income is excluded. End-of-day balances surface the first negative day and projected low, without guarantee or statistical confidence intervals.

The simulator applies the purchase and the first optional monthly charge on the chosen date. It suggests the earliest later day with seven days remaining to observe after purchase and no negative end-of-day balance over the horizon. It performs no writes. Goal plans project independently using the rounded average monthly surplus over up to three complete calendar months in the ledger. Required monthly contributions and estimated completion use full monthly anniversaries, with at least one payment required if a balance remains.

## Gemini tool contracts

The read-only service binds to an authorized ledger and goals repository. Schemas live in `src/lib/copilot/tools.ts`. Dates use YYYY-MM-DD. Amounts use whole VND.

| Tool | Inputs | Evidence |
| --- | --- | --- |
| getFinancialSummary | Optional period | Income, spending, net and closing balance |
| getTransactions | Optional direction, category, sort, period, limit 1–8 | Date, category and amount |
| getSpendingByCategory | Optional period | Category totals and changes across equal-length periods |
| forecastCashFlow | Optional horizon of 7, 30, 60 or 90 days or window nextMonth | Forecast low, shortfall and projected salary dates when identifiable |
| simulatePurchase | Amount, optional date from tomorrow, comparison date, horizon and monthly charge | Before and after balance, shortfall and alternative timing |
| getSavingsGoals | No arguments | Saved amounts, targets, deadlines and monthly gap |
| calculateSavingsPlan | Target amount, months or target date, optional saved amount | Monthly requirement, capacity, monthly gap and feasibility |
| analyzeLedger | Required focus trend, behavior or recurring | Equal-day comparisons, date-based patterns or recurring candidates with supporting values and periods |

Period choices are `currentMonth`, `previousMonth`, `previousAligned` and `last30`. Future AI writes require a separate confirmation flow.

## Interface system

Global CSS defines the dark palette, focus and motion rules, financial figures and shared surfaces. The workspace layout owns adaptive navigation and ledger labels. Screen components compose these styles with the existing ledger and financial tool interfaces. The landing preview computes its figures from the synthetic ledger and preserves the authentication callback entry point. Sign-in and sign-up share the existing server action and select the appropriate intent through the UI. Public brand assets are SVG with a browser favicon fallback.


## Financial intelligence

Phase 5 already had six-month historical totals, category totals, forecast shortfalls, balance scenarios and individual goal plans. Aligned category comparisons and monthly recurring detection were partial. Weekday and month-part patterns, unusual-category flags and proactive dashboard insights were missing.

Phase 5.5 shares equal-length calendar windows across trend and category tools and requires a prior coverage marker. The unusual change heuristic flags a rise of at least 100,000 VND and 50% versus a positive baseline, or a new category totaling at least 500,000 VND. Treat this as a review prompt. The ledger may omit transactions. A zero baseline has no meaningful percentage.

Behavior uses up to 56 calendar days. It requires at least 28 days and four expense dates, counts zero-spend dates in the average, and requires two matching expense dates. A single date supplying over 60% of the bucket disqualifies it. Month-part results require evidence from two months. Rounded ties among qualifying candidates produce no unique result. There is no hour-of-day inference because the ledger has dates only.

Dashboard rendering uses the authorized ledger and deterministic calculations. It sends no prompt. A forecast is sensitive to one-time expenses in its 30-day baseline and uses projected end-of-day balances. Forecast month windows are calendar months. The goals module shows progress and monthly requirements alongside current estimates. The two-date simulator compares before and after balances with the same forecast assumptions.

## Personal Copilot release gate

Keep personal mode disabled until a designated owner approves the provider agreement and processing arrangement for Vietnam, including retention, cross-border processing, incident handling, user disclosure and deletion obligations. Verify the dedicated Gemini Cloud project has active billing and its key is separate from the demo project. Different keys alone do not demonstrate different projects or paid treatment. Review age and audience eligibility before exposing Gemini publicly. See [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms) and [Google's Data Processing Addendum](https://business.safety.google/processorterms/).

Personal provider payloads contain accepted user turns and opaque tool/evidence identifiers. Transaction and goal descriptions, dates and ledger-derived numbers stay in FinPilot. Free-text prompts may still contain sensitive details, so explicit consent and the limited identifier filter are insufficient substitutes for approved data handling. Before enabling, verify staging with two synthetic Supabase accounts, including revoked/expired sessions and wrong owner, capture and inspect a redacted outbound payload with both models, verify deployed quota storage, and confirm production logs exclude chat bodies and financial records.

Hosted Copilot requires an approved release flag, age attestation and the Vercel Vietnam country signal. Demo requests map to server-owned preset questions and reject extra fields. Personal settings use a separate provider key and model pair. See [Production release](RELEASE.md) for provider and environment requirements.
