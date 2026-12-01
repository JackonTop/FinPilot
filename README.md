# FinPilot

FinPilot is a Vietnamese personal finance copilot for MoMo TechDay. Submission is due December 3, 2026 at noon Vietnam time.

With Node.js 22, run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). **Trải nghiệm ngay** opens the synthetic ledger, forecast, simulator and savings goals. Demo ledger changes stay in browser storage.

Next dev writes to `.next/dev`. To preview the production build beside dev on Windows, set `$env:FINPILOT_PREVIEW='1'` before both `npm run build` and `node node_modules/next/dist/bin/next start --port 3001`. Restart the preview server after rebuilding its directory so its HTML references current assets.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.

## Hosted data

1. Copy [the environment template](.env.example) to `.env.local`. Set the Supabase URL and publishable key.
2. In Supabase SQL Editor, apply the [transaction migration](supabase/migrations/20261130000000_create_transactions.sql) followed by the [goal migration](supabase/migrations/20261201000000_create_savings_goals.sql) if they have yet to be applied.
3. Set the Supabase Auth Site URL and allowlisted root redirect to the app origin. Set `FINPILOT_AUTH_ORIGIN` explicitly for deployed environments. Keep `{{ .ConfirmationURL }}` in both mail templates and keep email verification enabled. Open either email link in the same browser profile that requested it.
4. The team configured custom Gmail SMTP. The recovery link opens **Đặt lại mật khẩu** through a separate recovery session. After saving, sign in with the new password. For an expired or already used link, request a fresh one.

## Gemini

Set the server-only `GEMINI_API_KEY` and open **Trợ lý AI**. The default models are `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite`. An empty `GEMINI_FALLBACK_MODEL` disables fallback. Guest and signed-in users can use a fixed synthetic dataset after consenting. The transcript lasts for the current page session.

Leave `GEMINI_ALLOW_PERSONAL_CONTEXT=false` when using the free tier. Personal mode requires a separate `GEMINI_PRIVATE_API_KEY` from a privacy-approved paid project and user opt-in. Gemini receives the question and tool metadata. The account's computed figures are rendered inside FinPilot. Avoid private details in questions. The identifier filter is best effort. Review [Gemini's API terms](https://ai.google.dev/gemini-api/terms) before setting `GEMINI_PRIVATE_PROVIDER_APPROVED=true` and `GEMINI_ALLOW_PERSONAL_CONTEXT=true`.

Check live quotas in [Google AI Studio](https://aistudio.google.com/usage). On Vercel, set server-only `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to the same database across replicas. Redis errors or missing Vercel configuration temporarily disable Copilot calls. Local QA can use process counters. Provider quotas also apply. For authorized Vercel deployment, use Node.js 22 and configure the applicable variables on the server. See [architecture](docs/ARCHITECTURE.md) and [verification status](docs/TASKS.md).

Run `node --env-file=.env.local --import tsx scripts/verify-copilot-quota.ts` with both Upstash REST variables configured. The smoke check expects exactly three admissions from eight concurrent local processes. It uses a unique QA key namespace with a 30-second TTL and makes no Gemini calls. Follow it with a Copilot smoke check on the deployed Vercel app.

## Phase 5 interface

The public landing page previews the synthetic ledger, and **Trải nghiệm ngay** opens the workspace directly. The workspace uses a desktop sidebar, tablet icon rail, and mobile menu. SVG marks, wordmarks and icon are in [public/brand](public/brand). The [implementation status](docs/TASKS.md) records browser verification and deployment follow-ups.


## Financial intelligence

Open the demo dashboard to see deterministic spending changes, repeated spending patterns and forecast risks. The first visit in a fresh browser seeds synthetic transactions and a savings goal. Existing browser ledgers are preserved. In Copilot, ask in Vietnamese about higher spending, recurring expenses, weekdays, next month's balance or how a purchase date affects your budget.

Public Gemini access requires a review of audience eligibility. Keep personal Copilot disabled pending approval of the [provider terms](https://ai.google.dev/gemini-api/terms), a dedicated actively billed Cloud project, and staging verification of consent, session isolation, outbound payloads and quotas. See the [personal release gate](docs/ARCHITECTURE.md#personal-copilot-release-gate).

See [Production release](docs/RELEASE.md) for setup, verification and the third-party inventory. Demo Copilot accepts preset questions only. Hosted AI requires the approved release flag, age attestation and a Vietnam connection.
