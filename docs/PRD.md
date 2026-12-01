# FinPilot product requirements

**Submission deadline** — December 3, 2026, 12:00 PM Vietnam time (`Asia/Ho_Chi_Minh`, UTC+7).

Vietnamese students and young professionals need to understand where their money goes and how upcoming spending will affect them. FinPilot gives them a place to record income and expenses, explore decisions before spending, and ask questions grounded in their own records.

## P0

| Capability | Acceptance criteria |
| --- | --- |
| Financial dashboard | Shows recorded income, expenses, tracked balance, and spending analytics derived from the user's ledger. Period and balance scope are visible. Empty states avoid implying that financial data exists. |
| Transaction management and AI categorization | Users can add, edit, and delete persistent transactions. The AI can suggest an allowed category based on user-entered details. Users can override the suggestion and categorize manually if the AI is unavailable. |
| Financial copilot | Answers a question about the signed-in user's records using authorized data and computed results. States the period used and asks for clarification or identifies missing data when appropriate. |
| Affordability simulator | Takes a proposed purchase amount and date, then shows projected balance and the impact relative to the baseline. Inputs and assumptions are visible and a simulation leaves ledger data intact. |
| Cash flow forecast | Shows a future balance trajectory, assumptions, date of the lowest projected balance, and any projected shortfall. Insufficient history results in an explicit empty state. |
| Public access | Hosts the working app on a public Vercel URL. New visitors can reach onboarding, and signed-in users can reach only their own records. Test the end-to-end flow on the deployed URL. |

## P1

| Capability | Acceptance criteria |
| --- | --- |
| Savings goals | Users can create and update a goal amount, target date, and progress. Show progress in VND. |
| Budget and goal tools | The copilot can propose allowlisted create or update actions with validated arguments under the user's identity. |
| AI write confirmation | Show the proposed change before writing. Cancellation leaves data intact and duplicate confirmation cannot apply the change twice. |
| CSV import | Preview parsed rows and validation errors before confirmation. Retry behavior protects against duplicate inserts within an import attempt. |
| Conversation history | Signed-in users can return to their own saved conversations. |

Use Vietnamese product copy, VND, and Vietnam calendar dates. Clearly identify any sample records and keep sample and personal data separate. The product covers personal budgeting and planning. It does not connect to live bank systems or initiate payments or transfers.
