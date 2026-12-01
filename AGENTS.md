# FinPilot workspace instructions

FinPilot is an AI personal finance copilot for Vietnamese students and young professionals. The MoMo TechDay submission deadline is December 3, 2026, at 12:00 PM Vietnam time (`Asia/Ho_Chi_Minh`, UTC+7).

- Read [docs/TASKS.md](docs/TASKS.md) for the current milestone, [docs/PRD.md](docs/PRD.md) for acceptance criteria, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for implementation boundaries.
- Finish one verifiable feature slice at a time. Keep the task list current after meaningful changes.
- Use TypeScript, Next.js App Router, Tailwind, shadcn/ui, and Lucide for the app. Add Recharts with the first real chart and Supabase dependencies with the first persistent feature.
- Keep user-facing copy Vietnamese and format VND and dates for Vietnam. Keep controls keyboard accessible, honor reduced motion, and verify the layout on phones, tablets, and desktops.
- Treat financial records as private. Apply server-side identity checks and Supabase row-level security before exposing user records. Keep provider secrets on the server. Avoid logging private records or sending unnecessary details to AI providers.
- Use deterministic calculations and integer VND amounts. Ground AI responses in the signed-in user's authorized data. Require explicit confirmation before an AI-proposed write. Label and isolate sample data. FinPilot does not connect to live banks or execute financial transactions.
- Inspect the diff and run `npm run lint`, `npm run typecheck`, and `npm run build`. Run relevant tests and verify affected browser interactions. Report anything you could not verify.
- Keep changes focused. Seek advisor input for substantial or high-risk decisions and request independent review for those changes. Do not deploy, push, or perform destructive operations without authorization.
