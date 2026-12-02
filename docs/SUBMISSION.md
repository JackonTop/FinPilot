# Runbook nộp bài Phase 6.5

Hạn nội bộ 12:00 ICT, 03/12/2026. Điều 10 quy định cổng nộp đến 23:59:59 cùng ngày và yêu cầu duy trì truy cập đến hết TechDay (chung kết dự kiến 11/12). Giữ mốc 12:00 cho kế hoạch này. Bản RC đóng băng tính năng. **NO-GO** cho việc mở Copilot online hoặc đưa sổ tài khoản lên deployment RC hiện tại. Có thể chuẩn bị bản công cụ tài chính mẫu online, không dùng tài khoản và AI, sau khi chủ dự án chấp thuận phát hành và ban tổ chức xác nhận cách đánh giá phần AI. [Đối chiếu Engineering QA Report](QA-AUDIT.md)

## Phương án cho giám khảo

| Phạm vi | Điều kiện và quyết định |
| --- | --- |
| Pháp luật Việt Nam | Luồng mời riêng cho người trưởng thành, chỉ dùng tài chính giả lập, hạn chế rủi ro. Email, ID và nhật ký tài khoản vẫn cần căn cứ xử lý, thông báo mục đích/thời hạn, giới hạn quyền và quy trình xóa. Cần chốt phạm vi Điều 16 Nghị định 333/2026 đối với bên vận hành và luồng tạo tài khoản qua mời. Nếu thuộc phạm vi xác thực tài khoản, email tự nó chưa đủ. Đồng thời xác nhận phân loại, công khai tương tác AI và nghĩa vụ áp dụng theo Luật AI. Xem các điều khoản cụ thể và câu hỏi còn mở trong [quyết định điều kiện tuổi](ELIGIBILITY.md). |
| Điều khoản nhà cung cấp | Bản online dùng Gemini nếu được duyệt. Google yêu cầu người vận hành đủ 18 tuổi, dùng trong bối cảnh chuyên môn/phát triển và ứng dụng khó có khả năng được người dưới 18 tuổi truy cập. Xác nhận dự án và model thực sự miễn phí, vùng được điều khoản cho phép, và chỉ gửi câu hỏi/dữ liệu tài chính giả lập. Dịch vụ miễn phí có thể dùng đầu vào, kết quả để cải thiện dịch vụ, có thể có người đánh giá. Vercel Hobby giới hạn dùng cá nhân/phi thương mại. Chủ dự án cần xác nhận mục đích sử dụng đủ điều kiện trước khi dùng, kể cả góc độ giải thưởng nếu liên quan. [Gemini Terms](https://ai.google.dev/gemini-api/terms), [vùng Gemini](https://ai.google.dev/gemini-api/docs/available-regions), [Vercel Hobby](https://vercel.com/docs/limits/fair-use-guidelines). |
| Ban tổ chức | Đề bài yêu cầu giám khảo tự dùng thử trực tuyến và AI tạo giá trị cốt lõi. Hướng dẫn PDF tối đa một trang A4 cần URL và quyền thử nếu cần đăng nhập. Xin xác nhận số người cần truy cập, có chấp nhận một đại diện đủ 18 tuổi hoặc liên kết hạn chế gửi riêng, và có chấp nhận bản tài chính mẫu online kèm phần AI trình diễn riêng. Nếu chưa có xác nhận, chưa xem video/localhost hoặc một tài khoản đại diện là đủ. [Đề bài](https://techday.momo.vn/topic.html), [điều lệ và hồ sơ](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf#page=3), [hội đồng](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf#page=6). |
| Quyết định FinPilot | Từng reviewer một tài khoản do operator cấp, email đã xác nhận, UUID trong allowlist ở server, truy cập từ Việt Nam và tick tự khai 18+ cùng đồng ý AI. Không có nhãn xác minh danh tính hay độ tuổi. Không nhận ngày sinh, không chia sẻ tài khoản, không gửi email, UUID, sổ cá nhân vào Gemini hoặc Cloudflare. Khóa sổ cá nhân AI trong mọi môi trường. Cloudflare Workers AI của bản RC chỉ khả dụng cho demo reviewer trên localhost. |
| Vercel Hobby | Vercel Authentication cấp quyền theo danh tính cho tối đa **một** người ngoài trên Hobby. Nếu ban tổ chức chấp thuận nhiều người và chủ dự án chấp thuận lớp bảo vệ URL, đánh giá **một** Shareable Link phân phối riêng. Link là mã truy cập chuyển tiếp được, kể cả khi app phía sau vẫn yêu cầu từng tài khoản và allowlist. Không công bố link, không dùng nếu danh tính ngoài app bắt buộc. Thu hồi sau chấm. [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication), [Shareable Links](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links). |

**Cấp quyền sau khi các điều kiện được xác nhận.** Dùng dự án Supabase riêng chứa dữ liệu giả lập, trong hạn mức hiện có. Trong Auth, tắt **Allow new users to sign up** và anonymous sign-ins, bật Email và Confirm Email, tắt Google và các OAuth chưa dùng. Cấu hình SMTP đang hoạt động ở gói miễn phí. SMTP mặc định giới hạn người nhận, nên kiểm hộp thư ngoài team trước. Vercel Standard Protection bật ở Preview, với danh tính reviewer hoặc link hạn chế đã được phê duyệt. Không tạo tài khoản trực tiếp cho người chưa được xác nhận từ danh sách qua kênh riêng. Luồng callback của RC không hoàn tất native invite PKCE. Thử admin invite với hộp thư thử, kiểm `email_confirmed_at` sau khi người nhận chấp nhận thư, rồi để họ đặt mật khẩu qua `/forgot-password` trên cùng trình duyệt/môi trường. Nếu invite không đi hết luồng, chỉ dùng admin Create User sau khi đã kiểm tra quyền kiểm soát hộp thư qua kênh riêng, với mật khẩu ban đầu ngẫu nhiên không chia sẻ và reset do chính reviewer thực hiện. Nếu không thành công với tài khoản thử, dừng. Gửi quyền từng người qua kênh riêng sau phê duyệt. Sau khi hết thời hạn chấm và duy trì truy cập theo điều lệ, thu hồi quyền Preview/Shareable Link, chặn tài khoản demo, thu hồi phiên và xóa theo thời hạn đã thông báo. [Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [admin invite](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail).

## Biến Vercel và Auth

Dùng preset Next.js, Node 22, root repository, `npm ci` và `npm run build`. `vercel.json` đặt Functions ở `sin1`. Bật expose system environment variables cho Preview reviewer (Vercel cung cấp `VERCEL` và `VERCEL_ENV`). Lấy mã từ cây commit sạch để không đưa `.env.local` hay cache vào CLI upload. Scope từng biến theo môi trường.

| Biến | Production công cụ mẫu | Preview giám khảo, chỉ sau phê duyệt |
| --- | --- | --- |
| `FINPILOT_AUTH_ORIGIN` | Origin HTTPS chuẩn của domain phát hành, ví dụ `https://finpilot-omega-ten.vercel.app` nếu được chọn | Origin HTTPS chính xác của host Preview ổn định, không dấu gạch chéo cuối |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Gỡ cả hai nếu bản mẫu tách riêng. Nếu phát hành sổ tài khoản được duyệt, đặt cặp đúng project production | URL và publishable key của project riêng cho reviewer |
| `FINPILOT_PUBLIC_AI_ENABLED`, `FINPILOT_CLOUDFLARE_REVIEW_ENABLED`, `FINPILOT_GOOGLE_AUTH_ENABLED`, `GEMINI_ALLOW_PERSONAL_CONTEXT`, `GEMINI_PRIVATE_PROVIDER_APPROVED` | `false` | `false` |
| `GEMINI_HOSTED_DEMO_APPROVED` | `false` | `true` |
| `GEMINI_API_KEY`, `GEMINI_DEMO_REVIEWER_IDS` | Không đặt | Khóa server của project miễn phí đã chấp thuận và UUID Supabase ngăn cách bằng dấu phẩy |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Không đặt | REST URL và token có quyền ghi của Redis miễn phí. Hạn mức lỗi thì Copilot từ chối |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | Không đặt | `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` theo cấu hình RC, xác nhận thực tế trên project miễn phí trước khi mở |
| `COPILOT_REQUESTS_PER_MINUTE`, `GEMINI_CALLS_PER_MINUTE`, `GEMINI_CALLS_PER_DAY` | Không đặt | `4`, `12`, `400` hoặc giữ đúng mặc định của RC nếu bỏ trống |
| `GEMINI_PRIVATE_API_KEY`, `GEMINI_PRIVATE_MODEL`, `GEMINI_PRIVATE_FALLBACK_MODEL`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_AI_MODEL`, `FINPILOT_CLOUDFLARE_REVIEWER_IDS`, `FINPILOT_PREVIEW` | Không đặt | Không đặt |

**Auth của mỗi project dùng tài khoản.** Đặt **Site URL** là origin HTTPS chính xác. Thêm chính xác `https://<host>/` vào **Redirect URLs**. Root tiếp nhận rồi chuyển sang `/auth/confirm`. Không thêm wildcard. Với project production hiện có, giữ redirect còn dùng, cấu hình SMTP và mẫu email xác nhận/khôi phục. Nếu tài khoản hiện hữu được triển khai, đóng signup/anonymous/OAuth trước khi mở RC và xác nhận đăng nhập/khôi phục vẫn hoạt động. Không đổi Auth production nếu dùng bản công cụ mẫu tách riêng. Tránh ghi link xác nhận, reset hoặc giá trị bí mật vào log/tài liệu nộp. [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

## Supabase migration

**Chỉ áp dụng sau khi chủ dự án phê duyệt đích cụ thể.** Bản công cụ mẫu không cần DB. Repo có ba migration. Kết quả live Phase 6.4 chứng minh có thể dùng Auth và backend thử nghiệm; lịch sử migration từ xa chưa xác nhận. Môi trường RC chưa áp dụng SQL hosted trong Phase 6.5.

1. `20261130000000_create_transactions.sql` tạo bảng giao dịch, index owner, FK Auth, RLS bốn thao tác và quyền ghi theo cột.
2. `20261201000000_create_savings_goals.sql` tạo bảng mục tiêu, FK Auth, index owner, RLS và quyền ghi theo cột.
3. `20261202120000_transactions_forecast_metadata.sql` thêm `forecast_frequency` nullable và `is_opening_balance` mặc định false. Có check loại bản ghi số dư đầu, index unique một số dư đầu mỗi owner, quyền INSERT/UPDATE theo cột. Hàng cũ nhận null/false. App cũ tương thích về cấu trúc vì query/ghi các cột cũ được giữ. RC đọc cột mới và phải chờ migration. Bảng có dữ liệu lớn cần rehearsal đo thời gian khóa DDL.

Trong bản sao sạch dùng Supabase CLI v3, dùng `supabase init` nếu chưa có config, sau đó dùng lệnh dưới với project ref được người vận hành xác nhận. Đặt biến đường dẫn trong phiên riêng, không lưu mật khẩu vào history. Mở SQL Editor để xem bảng, cột/default/nullability, constraints, indexes, grants/RLS, FK, trigger và số lượng hàng. So khớp với toàn bộ SQL trước khi chỉnh ledger migration. Dừng nếu thấy drift, target sai, lịch sử lạ, gặp lỗi dump hoặc dry-run khác dự kiến.

```powershell
supabase login
supabase link --project-ref $FinPilotProjectRef
supabase migration list --remote
supabase db push --remote --dry-run
```

```sql
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name in ('transactions', 'savings_goals')
order by table_name, ordinal_position;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public'
and tablename in ('transactions', 'savings_goals');

select tablename, indexname, indexdef from pg_indexes
where schemaname = 'public' and tablename in ('transactions', 'savings_goals');

select conrelid::regclass, conname, pg_get_constraintdef(oid)
from pg_constraint where conrelid in
(to_regclass('public.transactions'), to_regclass('public.savings_goals'));

select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on c.relnamespace = n.oid
where n.nspname = 'public' and c.relname in ('transactions', 'savings_goals');

select table_name, column_name, grantee, privilege_type
from information_schema.column_privileges
where table_schema = 'public' and table_name in ('transactions', 'savings_goals')
and grantee in ('authenticated', 'anon', 'PUBLIC');
```

**Backup trước khi repair/push.** Giữ bản restore rehearsal và snapshot cấu hình Auth/SMTP/redirect trong kho giới hạn quyền. Dùng logical backup, không phụ thuộc PITR trả phí. Đặt `$FinPilotBackup` là thư mục đã tạo ở ổ mã hóa ngoài repo và ngoài thư mục đồng bộ. Giới hạn ACL, cất mật khẩu trong kho bí mật. Trong cửa sổ kiểm soát ghi, dừng ghi hoặc bố trí cửa sổ bảo trì để các dump liên tiếp phản ánh cùng trạng thái. Ghi giờ, project ref, số hàng đã kiểm, hash backup, xác minh tệp không rỗng và restore thử vào môi trường cô lập được phép xử lý dữ liệu. Lưu migration history nếu schema tồn tại. Các lệnh restore, yêu cầu version/role và việc chuyển riêng cấu hình Auth theo hướng dẫn Supabase. [Backup và restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

```powershell
supabase db dump --remote --role-only -f (Join-Path $FinPilotBackup 'roles.sql')
supabase db dump --remote -f (Join-Path $FinPilotBackup 'schema.sql')
supabase db dump --remote --use-copy --data-only -x 'storage.buckets_vectors' -x 'storage.vector_indexes' -f (Join-Path $FinPilotBackup 'data.sql')
supabase db dump --remote --schema supabase_migrations -f (Join-Path $FinPilotBackup 'history-schema.sql')
supabase db dump --remote --schema supabase_migrations --use-copy --data-only -f (Join-Path $FinPilotBackup 'history-data.sql')
Get-ChildItem -LiteralPath $FinPilotBackup -File | Get-FileHash -Algorithm SHA256
```

**Rehearsal restore.** Dùng project trống được phê duyệt với cùng phiên bản PostgreSQL và extensions tương thích. Đặt kết nối của đích cô lập bằng service PostgreSQL `finpilot_restore` trong cấu hình bảo mật cục bộ và mật khẩu qua kho bí mật. Kiểm hostname/project ref của service trước khi chạy. Nếu dùng Vault hoặc cột mã hóa, dùng quy trình chuyển khóa của Supabase và giữ khóa ngoài backup. Import lịch sử nếu đã dump thành công. Sau đó khôi phục cấu hình Auth thủ công, so số hàng, kiểm FK phát sinh và RLS vì COPY chạy với trigger tắt.

```powershell
psql --single-transaction --set=ON_ERROR_STOP=1 --file (Join-Path $FinPilotBackup 'roles.sql') --file (Join-Path $FinPilotBackup 'schema.sql') --command 'SET session_replication_role = replica' --file (Join-Path $FinPilotBackup 'data.sql') --dbname 'service=finpilot_restore'
psql --single-transaction --set=ON_ERROR_STOP=1 --file (Join-Path $FinPilotBackup 'history-schema.sql') --file (Join-Path $FinPilotBackup 'history-data.sql') --dbname 'service=finpilot_restore'
```

**Áp dụng.** Project mới với lịch sử trống sẽ chạy ba SQL theo thứ tự. Project có schema cũ nhưng thiếu bản ghi ledger chỉ được repair từng version tạo bảng tương ứng sau khi đối chiếu chính xác; ví dụ `supabase migration repair 20261130000000 --status applied --remote` hoặc `supabase migration repair 20261201000000 --status applied --remote`. Nếu metadata đã tồn tại do chỉnh thủ công, dừng và báo drift để rà đủ định nghĩa trước khi reconcile. Chạy lại dry-run, rồi `supabase db push --remote` và `supabase migration list --remote`. Xác minh hai cột và mặc định, index partial unique, RLS, quyền ghi, số hàng cũ và kiểm hai tài khoản tổng hợp trên host đích. Không dùng remote reset, `--include-all` hay `--include-seed`. [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-db-push).

**Rollback DB.** Rollback website trước. Giữ migration cộng thêm nếu app cũ vẫn đọc/ghi đúng. Nếu crash giữa migration, kiểm tra trạng thái transaction và ledger trước khi retry. Chỉ khi đã có chấp thuận phá hủy riêng, đã lưu dữ liệu hai cột và không còn app dùng chúng, mới hạ cấp schema bằng transaction dưới. Sau khi xác minh app cũ và migration ledger, ghi nhận phiên bản đã đảo bằng `supabase migration repair 20261202120000 --status reverted --remote` nếu không dùng migration sửa tiến mới. Việc restore toàn dự án chỉ thực hiện theo kế hoạch sự cố đã phê duyệt, xác minh restore ở đích cô lập và xử lý dữ liệu phát sinh sau backup.

```sql
begin;
alter table public.transactions drop constraint transactions_opening_balance_shape;
drop index public.transactions_one_opening_balance_per_owner;
alter table public.transactions drop column forecast_frequency, drop column is_opening_balance;
commit;
```

## Thứ tự và smoke test

1. Chốt phương án với ban tổ chức và người vận hành. Chọn project/danh tính triển khai hợp lệ. Lưu ID deployment Production hiện tại và phiên bản ổn định để rollback. Bản công cụ mẫu tách riêng tránh ảnh hưởng sổ hiện có. Đặt flags và quyền trước khi dựng deployment; không đẩy nhánh lên remote khi chưa có phê duyệt.
2. Nếu có Auth, cấu hình đúng môi trường, backup, rehearsal và chạy migration đã phê duyệt trước. Nếu Preview AI, đặt scope Preview, bảo vệ deployment, kiểm riêng một hộp thư ngoài team, xác nhận key/model miễn phí hợp lệ.
3. Sau phê duyệt deploy, ở checkout sạch đúng commit, owner chạy `vercel link` và chọn đúng project. Dùng `vercel deploy` cho Preview reviewer; giữ sau bảo vệ và kiểm đúng origin. Dùng `vercel deploy --prod --skip-domain` cho ứng viên Production. Chạy smoke trên URL mới trước khi chạy `vercel promote <deployment-url>`. Không promote Preview reviewer lên production. Nếu dùng Git integration thay CLI, xác nhận `main` là nhánh production và quyền commit owner theo gói trước khi push được duyệt. [Vercel deploy](https://vercel.com/docs/cli/deploy), [promote](https://vercel.com/docs/deployments/promoting-a-deployment).
4. **Public smoke.** Từ Việt Nam trên 375 px và desktop, vào HTTPS ở trạng thái khách, duyệt landing/demo, thêm/sửa/xóa bản ghi mẫu rồi tải lại, kiểm forecast và mô phỏng, kiểm số dư dương và dữ liệu mẫu. Kiểm 404, CSP/frame/referrer/permissions/no-sniff/HSTS, không lộ `X-Powered-By`, không có lỗi console. Kiểm Vercel thực chạy `sin1`. POST thẳng API cùng origin ở Production phải bị từ chối khi AI tắt. Thử cả link canon sau khi promote.
5. **Account smoke nếu có.** Thử đăng ký bị chặn và unconfirmed bị từ chối, xác nhận mail, login/recovery/logout, URL recovery hết hạn, chống cross-account bằng hai tài khoản tổng hợp đối với đọc/ghi/xóa. Kiểm onboarding cả ba bước, cột forecast, một số dư đầu, thay đổi sau reload và dữ liệu cũ. Ghi thời gian tải/lưu từ mạng Việt Nam và quyền/cookie; không công bố dưới 1 giây nếu chưa đo.
6. **Reviewer smoke nếu có.** Kiểm ngoài Vercel protection, đã vào Vercel nhưng sai allowlist, email chưa xác nhận, thiếu tự khai hoặc consent, ngoài VN, request trực tiếp chứa free text và trường ngoài hợp đồng, mọi request sổ cá nhân. Tất cả phải bị chặn. Tài khoản reviewer hợp lệ từ VN phải tự chạy preset, đối chiếu số với simulator, kiểm payload gửi Google chỉ có mẫu, rate limit 429 và trạng thái lỗi provider. Dùng host Preview thật; kết quả Cloudflare localhost không xác nhận các bước này. Theo dõi lượt và không bật billing.
7. Trưởng nhóm nộp qua nút **Nộp bài** trên website MoMo. Chuẩn bị PDF hướng dẫn tối đa một trang A4 có URL và bước dùng thử, ZIP toàn bộ mã nguồn, slide PDF tối đa 10 trang và video MP4 tối đa 3 phút quay sản phẩm đang chạy. Tạo ZIP bằng `git archive --format=zip --output="$FinPilotSubmissionZip" HEAD` từ commit RC, với `$FinPilotSubmissionZip` là đường dẫn tệp ngoài repo. Gửi quyền truy cập theo kênh riêng được BTC xác nhận. Dùng sổ mẫu mới để quay và kiểm URL từ mạng ngoài nhóm. Giữ quyền truy cập đến hết TechDay. [Đề bài và định dạng](https://techday.momo.vn/topic.html), [Điều 10](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf#page=3).

**Rollback website.** Tắt quyền truy cập Preview, thu hồi link, quyền tài khoản/phiên và xoay key demo nếu sự cố quyền truy cập. Chỉ sửa biến môi trường sẽ không thay cấu hình deployment cũ; khóa quyền hoặc ngừng phục vụ URL cũ. Đối với lỗi Production, Dashboard → Deployments → Instant Rollback tới bản ngay trước trên Hobby, kiểm lại domain, flags và HTTP. Nếu cần dựng lại, dùng commit ổn định và biến Production an toàn. Đọc lại trạng thái DB trước khi nghĩ tới đảo migration. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback).

**Điều kiện còn thiếu để GO.** Chưa có xác nhận về quyền thử trực tuyến của số giám khảo cần thiết, phạm vi pháp lý cho tài khoản mời, quyền dùng hạ tầng miễn phí, hộp thư ngoài team, hoặc smoke test deployment RC. Nếu route tài khoản được chọn, còn cần kiểm lịch sử migration, backup/restore thử và phê duyệt riêng. Đường công cụ mẫu không cần các điều kiện DB/reviewer nhưng cần phê duyệt deploy và xác nhận cách đánh giá phần AI. Domain cũ đã trả 200, chưa phục vụ RC này.
