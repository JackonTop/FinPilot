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

## Phase 6 production smoke check

- GitHub main and the Vercel production domain are live. Chrome verified the landing page, CSS and guest demo navigation at 390 and 1440 px. Both existing test accounts passed production login, reload, logout and protected-route redirect. Signup and recovery screens rendered, and an invalid recovery callback redirected to the recovery screen.
- The real Upstash test admitted exactly 3 of 8 concurrent local processes using a shared quota; QA keys expire after 30 seconds. The hosted Copilot endpoint returned its disabled 403 before the Redis reservation, so production Redis and Gemini calls remain pending.
- Keep both private AI flags false. Hosted demo activation requires audience and provider approval. End-to-end confirmation email and password replacement on production still require an accessible test inbox.

## Phase 6 reviewer release gate

- Public Vercel Production continues to serve the non-AI product. The new hosted Copilot route requires a protected Preview, a server-verified confirmed reviewer on a UUID allowlist, Vietnam access, adult attestation and consent. Hosted account mode is denied even if private flags are set by mistake.
- Lint, typecheck, 31 unit tests, production build and diff whitespace check passed. A local production build simulating Preview passed Chrome reviewer login, anonymous and unlisted denial, invalid payload and private-mode denial, a live Gemini synthetic savings answer (3,333,334 VND per month), and HTTP 429 backed by real Upstash.
- Rechecked the existing public deployment returns 403 for disabled AI. Against hosted Supabase, a second account could neither read nor delete the first account's synthetic transaction or goal. Both test records were removed by the owner.
- The reviewer code is local. Pending authorized Git push and protected Preview setup, named reviewer invitation, live Vercel Preview Gemini and quota checks, and Production confirmation and password-recovery email checks using an accessible QA inbox.

## Phase 6.1 public MVP checkpoint

- Added optional Google OAuth to login and signup using the existing account PKCE callback and fixed redirects. Email/password, confirmation and recovery entry points remain in place. Control rollout with `FINPILOT_GOOGLE_AUTH_ENABLED`.
- Added a Production AI eligibility gate using Supabase server identity, confirmed email, trusted adult-verification expiry, Vietnam, explicit consent and fixed presets. Production always denies provider use pending approval and has no dependency on reviewer UIDs. The protected reviewer Preview remains the internal fallback.
- Lint, typecheck, 32 unit tests, production build and diff check passed. Local production Chrome checked 390/768/1440 px on the landing, auth and main finance routes, Google PKCE initiation, fixed error redirect, hosted Supabase email login/reload/logout and direct public AI denial with and without a session. Existing verified two-account RLS and real Upstash results are unchanged.
- Pending Google Cloud and Supabase provider setup, end-to-end Google consent and callback, production email link tests, approved age verification and provider decision. The changes are local on `codex/public-mvp`. Production and the reviewer branch were not changed.

## Phase 6.2 Cloudflare integration checkpoint

- Added the server-only Workers AI adapter for the public Production domain. It accepts seven fixed synthetic questions, publishes the eight existing tool declarations, validates returned tool arguments against each scenario and renders Vietnamese deterministic evidence. Cloudflare receives no ledger data or user identifiers. Production account mode is denied. Gemini Preview remains separate.
- Lint, typecheck, 34 tests, production build and diff checks passed. Local production Chrome with hosted Supabase verified email login, the public finance routes at 390 px and direct AI denial for anonymous, unverified and account-mode requests. The synthetic tool fixture calculated 3,333,334 VND/month. Live Upstash admitted exactly 3 of 8 test processes. Hosted account isolation was verified in the prior Phase 6 check.
- Pending a scoped Cloudflare token in the local ignored environment or authorized equivalent access, real inference/permissions and eligible account acceptance on the new deployment. Public activation and deployment remain pending. No credentials or project plans were changed.

## Phase 6.3 live QA checkpoint

- The local Cloudflare user token verifies as active (HTTP 200). Model discovery and all eight live inference probes returned HTTP 401, Cloudflare code 10000, before model execution. Live function calling, Vietnamese output, and actual Neurons remain unverified.
- In Cloudflare, match the Account ID to the Workers AI account and use the Workers AI API token template or grant Workers AI Read and Edit for that specific account. Replace the local values privately and repeat the probes. Keep the Workers Free plan and public AI off.
- The verified-adult gate remains a FinPilot release rule. Published Cloudflare and model terms reviewed did not identify mandatory manual age verification of every end user. Self-service still needs a documented review of the applicable child and account data rules in Vietnam. Email confirmation alone does not establish age.
- Financial QA runs independently of Cloudflare. Forecast preserves the historical balance, excludes qualifying one-off expenses from the projected daily run rate, and uses typical observed recurring amounts with scheduled overrides. Regression coverage includes the 12 million VND tuition case.
- Dashboard, goals, service and Copilot now derive goal capacity and shortfall risk from the same forecast. New demo sessions show a labeled opening balance, distinct savings outcomes and contrasting purchase decisions. Existing demo data is preserved. Dashboard insights include next-step links.
- Production build and 40 regression tests passed. Chrome at 390, 768 and 1440 px verified all forecast horizons, persistence after reload, contrasting goal outcomes and an alternative purchase date. No browser errors were observed in these flows.
- Cloudflare token rotation resolved the account-scoped 401/10000. Live testing verified eight tool contracts across targeted calls and a genuine Vietnamese response. The current seven-preset adapter payload passed only one preset in the live replay. An experimental request with one schema scoped to each preset passed all seven. Adapter adoption and eligible end-to-end verification are pending. Public AI stays disabled.
- Still pending safe free-text support, the separate quick-entry and mobile usability backlog, and security-header review.

## Phase 6.4 release candidate

- Cloudflare now receives one constrained tool schema per fixed question. The server requires exactly one matching tool call and calculates all evidence locally. Public free text remains disabled; unsupported questions direct eligible users to the presets or simulator.
- Final live payload replay passed 7/7 with 27.76 measured Neurons. The eight financial tools remain available to the engine, and three are outside the seven public presets. Earlier direct provider QA covered those additional tools. Hosted Upstash exercised both per-user and shared limits with short-lived isolated keys.
- Payday forecasts cover 31-day gaps and the purchase question explicitly uses tomorrow. Regression coverage preserves one-off tuition accounting, opening balance persistence, goal feasibility, and alternative purchase timing. Transaction amount previews accept Vietnamese shorthand. Mobile filters collapse by default. Baseline security headers protect framing, referrers, MIME sniffing and selected CSP directives.
- Lint, typecheck, all 43 tests and production build passed. Chrome at 390, 768 and 1440 px verified demo transaction entry, VND previews, filter layout, the forecast, security response headers and HTTP 403 from the disabled Copilot endpoint. No console errors occurred on the tested finance pages.
- Local production-build HTTP QA passed all seven presets using synthetic Supabase, Upstash and Cloudflare responses. Rejected anonymous, unverified, self-declared, cross-origin, non-Vietnam, missing-consent and personal-ledger requests before quota or inference. Extra birth-date fields and arbitrary text were rejected. Verified upstream timeout, malformed output, quota and unavailable responses, plus outbound data minimization. Live authenticated QA still requires an approved source of eligibility claims. Public and personal AI stay off.
- Added mobile bottom navigation and quick entry using the existing transaction form. Chrome verified layouts at 320, 390, 768 and 1440 px, demo saves across reload, Escape and focus restoration, and clearing a draft when the synthetic account changes. The four baseline security headers passed on nine routes. Chrome blocked framing and cross-origin base URLs. Public free text remains deferred while the eligible synthetic preset release is blocked.

### Eligibility decision review

- The December 2, 2026 review found an unresolved legal basis for self-service. Article 60(1) of Decree 330/2026/NĐ-CP calls for an age-verification procedure before processing children's personal data and addresses legal-representative consent. The reviewed texts neither specify manual review nor establish that email verification and account-linked self-declared birth dates satisfy the requirement. See the [release decision and sources](ELIGIBILITY.md).
- Regression tests keep DOB and client eligibility fields out of the Copilot payload and reject self-declaration or user-editable metadata as authorization. Do not remove the current server-side gate or enable the public flag.

### QA Engineering và quyết định trước hạn nộp

- P0-1 qua kiểm thử hồi quy đúng kịch bản báo cáo. Số dư ban đầu 6.500.000 ₫; dự báo nhận hai luồng hằng tháng, loại học phí ghi nhận một lần khỏi chi phí theo ngày, giữ số dư dương và dự kiến lương ngày 01/01/2027. Máy tính tìm được ngày dời khoản mua tới 01/01. Giao dịch có thể đánh dấu hằng tháng/một lần. Lịch sử ngắn được ghi độ tin cậy thấp.
- P0-2 dùng Cloudflare thật trong luồng demo giới hạn, gồm câu hỏi mua hàng bằng tiếng Việt trên dữ liệu giả lập. Xem [quy trình demo](RELEASE.md#chạy-cloudflare-thật-trên-localhost) và [quyết định độ tuổi](ELIGIBILITY.md). Copilot công khai và AI sổ cá nhân vẫn tắt. Tài khoản hiện có không được tự cấp quyền.
- P1-1 đến P1-4 có thay đổi cục bộ. Ô tiền nhận định dạng Việt Nam và viết tắt, mục tiêu mới không nhận ngày quá khứ, sổ tài khoản chuyển khách chưa đăng nhập về trang đăng nhập, và tổng quan hướng dẫn nhập số dư, khoản định kỳ, khoản chi đầu tiên. Đã kiểm tra giao dịch mẫu, đăng nhập trình duyệt và bố cục 375/768/1440 px. Migration thêm metadata dự báo đã qua kiểm tra PostgreSQL cục bộ, chưa áp dụng lên Supabase thật.
- P1-5 mới cấu hình vùng Vercel Singapore; sổ vẫn tải qua yêu cầu sau khi giao diện khởi tạo. Chưa đo được mục tiêu tải dưới một giây từ Việt Nam, chưa kiểm tra lại email xác nhận/khôi phục trên môi trường triển khai. Giữ nguyên dữ liệu tài khoản kiểm thử trong báo cáo.

## Phase 6.5 nộp bài

- Đóng băng tính năng. Xem [runbook](SUBMISSION.md) cho quyết định reviewer, thứ tự phát hành, cấu hình, migration/backup/rollback và kiểm tra đích. [Bảng QA](QA-AUDIT.md) đối chiếu DOCX theo từng hạng mục.
- 48/48 unit test, lint, typecheck và production build đạt. Kiểm tra Chrome 375/768/1440 px, endpoint khách và headers cục bộ đạt trong phạm vi ghi ở bảng QA. Dữ liệu hero dương còn hai tháng trống. Kết quả 8/8 live Phase 6.4 áp dụng Cloudflare localhost với Supabase và Upstash thật.
- Chưa có phép push, deploy hoặc thay đổi Supabase hosted. Bản reviewer online cần xác nhận pháp lý/nhà cung cấp, cơ chế gửi quyền được ban tổ chức chấp nhận và smoke test đúng môi trường. Bản tài chính mẫu tách riêng có thể chuẩn bị mà không cần migration.

## Quyết định chốt phát hành hackathon

- Bỏ cổng reviewer và điều kiện tuổi trong app. Cloudflare dùng phiên Supabase đã xác nhận email và hợp đồng mẫu, giữ tám công cụ, hạn mức Upstash, tính toán VND và AI sổ cá nhân tắt. Mã và migration tài chính giữ từ aed0c7f.
- 45/45 unit test, ESLint không cảnh báo, typecheck và build đạt. 8/8 ca suy luận thật qua endpoint production build localhost, với hai tài khoản Supabase thường, model Cloudflare thật và giới hạn 429 từ Upstash thật trên bộ đếm QA tách riêng. Đã kiểm từ chối khách, phiên sai, thiếu đồng ý, sai origin, payload thừa và chế độ sổ cá nhân. Chrome 375/768/1440 px xác nhận đăng nhập thường, ô đồng ý duy nhất và payload mua hàng chỉ có số tiền, không có lỗi trang. Phản hồi dùng fixture trong bài kiểm tra UI, suy luận thật đã kiểm riêng.
- [Runbook](SUBMISSION.md) có thể cấu hình Vercel sau phê duyệt. Giữ flag hosted tắt khi chưa kết luận phạm vi áp dụng Điều 16 Nghị định 333/2026 và nghĩa vụ liên quan dữ liệu tài khoản. Fallback là công cụ mẫu online không tài khoản và AI thật trình diễn từ localhost. Chưa deploy, chưa xác minh email trên host đích hoặc áp migration thật.

### Bàn giao tài khoản giám khảo 03/12/2026

- Ưu tiên tài khoản Supabase thường xác nhận sẵn, dữ liệu giả lập và Copilot mẫu. Giữ workspace tài chính mẫu cho khách. [Quyết định về chủ thể vận hành](ELIGIBILITY.md) và [cách nạp dữ liệu](SUBMISSION.md#quyết-định-kích-hoạt) ghi rõ điều kiện phát hành và giới hạn của tài khoản dùng chung.
- Kiểm tra chỉ đọc xác nhận Auth thường và bảng mục tiêu phản hồi, nhưng backend cấu hình cho QA thiếu metadata dự báo. Cần xác nhận project đích, sao lưu và so khớp lịch sử trước khi áp dụng migration bổ sung. Kiểm tra website đang chạy cho thấy các trang demo phản hồi 200, API Copilot khách trả 403 và bộ header vẫn thuộc bản cũ.
- Chạy lại đầy đủ 45 unit test, lint, typecheck và build. Hai bài E2E localhost đều xác nhận Supabase RLS và Upstash 429 thật. Lần đầu có hai 502 từ bước xác minh kết quả AI, lần hai đạt 8/8. Cần lặp smoke AI trên website sau khi deploy.

## Copilot đọc sổ tài khoản cho bản nộp

- API kiểm tra tài khoản đã xác nhận email, origin, đồng ý, giới hạn Upstash và tài khoản dự kiến của giao diện. Dashboard và Copilot đọc cùng sổ từ Supabase với RLS hiện có. Không thêm migration hay quyền ghi cho Copilot.
- Câu hỏi tiếng Việt được chuyển thành mô tả ý định giới hạn. Workers AI chọn phép phân tích có cấu trúc. FinPilot xác thực kế hoạch, chạy các phép tính và dựng kết quả ngay trên server. Câu hỏi gốc, ghi chú, số tiền hoặc ngày từ prompt, giao dịch, mục tiêu và định danh không được gửi ra nhà cung cấp.
- Copilot giữ kịch bản tối đa bốn khoản chi, hỗ trợ thêm, đổi số tiền/ngày, bỏ khoản và so sánh hai phương án. Mô phỏng cộng dồn theo ngày trên cùng dòng tiền nền. Có thể điều chỉnh lương/chi biến đổi tháng sau và ghép tối đa ba phân tích có kỳ riêng. Số liệu thực tế, dự báo và mô phỏng được ghi nhãn riêng. Bật sổ tài khoản bằng cờ riêng chỉ sau kiểm thử phát hành.

- Mốc rollback cho đợt ổn định Copilot là `7d82110`: 10/50 lượt mỗi tài khoản và 20/100 lượt toàn app theo phút/ngày, QA dùng bộ đếm riêng. Ca bắt buộc gồm hội thoại phở 500.000 đồng + PC 10.000.000 đồng, kiểm thử câu chưa dùng để triển khai và đối chiếu Dashboard.
