# Runbook phát hành FinPilot Hackathon

Mốc nội bộ của nhóm là **12:00 ICT ngày 03/12/2026**. Điều 10 của thể lệ quy định hạn nộp chính thức **23:59:59 ICT ngày 03/12/2026**. [Thể lệ](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf#page=3) Bản RC hướng đến giám khảo trưởng thành. Chủ dự án phân phối URL riêng trong hồ sơ nộp. URL riêng và email đã xác nhận không chứng minh độ tuổi.

## Quyết định kích hoạt

Luồng sẵn sàng trên production build qua đăng ký, xác nhận email, đăng nhập và mở **Trợ lý AI**. Khi dịch vụ được bật, mọi tài khoản Supabase đã xác nhận email đều dùng được Copilot mẫu sau khi đồng ý gửi nội dung mẫu. App không có bước xác nhận tuổi, kiểm tra metadata độ tuổi, mã truy cập, duyệt thủ công, allowlist hay phụ thuộc Vercel Authentication. Cloudflare nhận nội dung mẫu và schema của một công cụ mỗi lượt. Với chế độ sổ tài khoản, Cloudflare nhận tín hiệu ý định đã lọc và schema giới hạn để lập kế hoạch công cụ. FinPilot đọc sổ theo phiên và RLS, tính và trình bày kết quả tại máy chủ. Sổ, email, UUID, bộ lọc và văn bản do người dùng gõ không đi đến Cloudflare.

**Cổng phát hành.** Mặc định `FINPILOT_COPILOT_ENABLED=false`. Chủ dự án xác nhận nhóm sinh viên vận hành độc lập. Xem [phạm vi pháp lý và nghĩa vụ dữ liệu](ELIGIBILITY.md). Chỉ bật cờ cho môi trường đã kiểm tra điều kiện xử lý dữ liệu, cấu hình dịch vụ miễn phí và smoke test. Tài khoản đánh giá dùng quyền tài khoản thường, còn khách có thể dùng các công cụ tài chính mẫu.

**Tài khoản đánh giá.** Trong Supabase **Authentication → Users → Add user → Create new user**, dùng hộp thư chức năng của nhóm, mật khẩu ngẫu nhiên riêng và xác nhận email cho tài khoản này khi tạo. Giữ nguyên yêu cầu xác nhận email cho đăng ký thường. Sau khi schema sẵn sàng, nhập ba biến `FINPILOT_EVALUATION_EMAIL`, `FINPILOT_EVALUATION_PASSWORD` và `FINPILOT_EVALUATION_SEED_DATE` (ngày ICT dạng `YYYY-MM-DD`) trong phiên terminal riêng. `node --env-file=.env.local --import tsx scripts/seed-evaluation-account.ts` chỉ kiểm tra trước. Chạy lại với `--apply` để tải giao dịch và mục tiêu mẫu. Khi chạy lại, dùng cùng ngày; script từ chối ghi đè dữ liệu khác bộ mẫu. Mở trang production, đăng nhập, thử giao dịch, tổng quan, dự báo, mô phỏng, mục tiêu, insight và Copilot. Không thử toàn bộ tám ca AI bằng tài khoản giám khảo ngay trước khi bàn giao vì dùng hết hạn mức ngày UTC. Chỉ gửi mật khẩu qua mục chỉ giám khảo nhận được. Cùng tài khoản nghĩa là cùng sổ dùng chung, cùng hạn mức, và giám khảo có thể thấy thay đổi của nhau. Giữ tài khoản hoạt động hết kỳ đánh giá. [Supabase Auth Admin](https://supabase.com/docs/reference/javascript/auth-admin-createuser)

## Biến Vercel và Auth

Thiết lập Next.js, Node 22, root repo, `npm ci`, `npm run build`. `vercel.json` đặt Functions ở `sin1`. Cấu hình riêng cho Production và môi trường QA nếu dùng. Build từ checkout sạch đúng commit. Điều kiện an toàn bên dưới áp dụng cả URL deployment và domain chính.

| Biến | Bản độc lập chỉ có công cụ tài chính mẫu | Bản Cloudflare online sau khi đủ điều kiện |
| --- | --- | --- |
| `FINPILOT_COPILOT_ENABLED` | `false` | `true` |
| `FINPILOT_PERSONAL_COPILOT_ENABLED` | `false` | `true` sau khi kiểm thử tính đúng dữ liệu, cô lập tài khoản và qua cổng phát hành. |
| `FINPILOT_AUTH_ORIGIN` | Origin HTTPS riêng nếu cần | `https://finpilot-omega-ten.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Không đặt | URL và publishable key của đúng project Supabase |
| `FINPILOT_GOOGLE_AUTH_ENABLED` | `false` | `false` để dùng email/mật khẩu |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Không đặt | ID tài khoản và token server chỉ cấp Workers AI Read/Edit trên đúng tài khoản; xác nhận gói Workers Free |
| `CLOUDFLARE_AI_MODEL` | Không đặt | `@cf/openai/gpt-oss-20b` |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Không đặt | HTTPS REST URL và token đọc/ghi của Redis Free, scope server |

Gỡ biến cũ `FINPILOT_PUBLIC_AI_ENABLED`, `FINPILOT_CLOUDFLARE_REVIEW_ENABLED`, `FINPILOT_CLOUDFLARE_REVIEWER_IDS`, `GEMINI_*`, `COPILOT_REQUESTS_PER_MINUTE` và `FINPILOT_PREVIEW` nếu đang cấu hình cho RC. Không thêm khóa Supabase service role, khóa proxy bí mật hay Vercel Authentication. Hạn mức production là 10 lượt/phút và 50 lượt/ngày mỗi tài khoản, 20 lượt/phút và 100 lượt/ngày toàn app. Bộ đếm ngày mở lại lúc 07:00 giờ Việt Nam. Chạy QA trên local hoặc Preview để dùng bộ đếm riêng, tối đa 20 lượt toàn môi trường QA mỗi ngày; lượt suy luận vẫn dùng chung gói Cloudflare nếu cùng tài khoản. Giữ gói miễn phí, theo dõi Neurons, không thêm billing. [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).

**Supabase Auth cho bản online đã được duyệt.** Trong **Authentication → Providers**, bật Email và **Confirm email**, tắt anonymous sign-ins và Google/OAuth chưa dùng. Trong **Authentication → Settings**, bật **Allow new users to sign up** khi luồng tài khoản được duyệt. Trong **URL Configuration**, đặt Site URL theo origin chuẩn và thêm chính xác `https://<host>/` vào Redirect URLs. Giữ các redirect đang dùng hợp lệ, không dùng wildcard. Root chuyển code/token đến `/auth/confirm`. Dùng SMTP miễn phí đã thiết lập và giữ mẫu xác nhận/khôi phục hiện hữu. Thử hai hộp thư ngoài team trước khi gửi URL. SMTP mặc định Supabase giới hạn người nhận. Bản độc lập không cần thay đổi Auth của project hiện có. [Auth](https://supabase.com/docs/guides/auth/general-configuration), [redirects](https://supabase.com/docs/guides/auth/redirect-urls), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

## Supabase migration

**Cổng migration.** Bản công cụ mẫu không cần DB. Ba migration giữ nguyên từ aed0c7f. Bản nâng cấp Copilot đọc schema hiện có. Cả ba migration bên dưới đã có trong lịch sử project production. Không chạy lại migration hoặc thay đổi quyền cho bản nâng cấp này. Với dự án mới, kiểm lịch sử, drift và sao lưu trước mọi thay đổi.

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

## Triển khai và smoke test sau phê duyệt

1. Chọn đích Vercel, xác nhận hạ tầng vẫn ở gói miễn phí phù hợp và ghi ID deployment ổn định ngay trước khi thay đổi. Giữ domain hiện hữu nếu dựng bản mẫu độc lập. Chuẩn bị biến đúng môi trường và dùng bản sao sạch đúng commit để tránh upload `.env.local`. Không push nếu không được duyệt.
2. Nếu dùng tài khoản, phê duyệt DB riêng. Kiểm schema, sao lưu, rehearsal restore, áp dụng migration và cấu hình Auth. Không có migration độ tuổi, reviewer hoặc Copilot. Bản mẫu độc lập bỏ qua bước Supabase.
3. Trong checkout sạch chạy `vercel link` chọn đúng project, tiếp theo `vercel deploy --prod --skip-domain`. Smoke chuyển hướng xác nhận và khôi phục cần domain đích/auth origin khớp nhau. Có thể dùng project thử riêng với origin ổn định, SMTP hợp lệ và cùng cấu hình để thử trước. Khi staging đạt, chạy `vercel promote <deployment-url>` rồi lặp smoke trên domain nộp. Chỉ đặt flag AI thành true trong môi trường đã đủ điều kiện. [Vercel deploy](https://vercel.com/docs/cli/deploy), [promote](https://vercel.com/docs/deployments/promoting-a-deployment).
4. **Mọi deployment.** Mở HTTPS từ ngoài nhóm ở 375 px và desktop. Thử thêm/sửa/xóa giao dịch mẫu và tải lại, dự báo, mục tiêu và mô phỏng. Kiểm header CSP/frame/referrer/permissions/no-sniff/HSTS, không có `X-Powered-By`, không có lỗi console. Bản mẫu độc lập phải chặn gọi API Copilot.
5. **Auth và Copilot nếu được duyệt.** Qua hai hộp thư thử, đăng ký, xác nhận, đăng nhập, khôi phục, đăng xuất và thử RLS hai chiều. Không cài metadata hoặc role reviewer. POST cùng origin không phiên, chưa xác nhận email, thiếu đồng ý, khác origin, trường tự do ngoài hợp đồng hoặc `mode=account` phải bị từ chối. Hai tài khoản bình thường phải chạy được câu hỏi mẫu và “Ngày mai mua tai nghe 750k được không?”. Kiểm ngày sai bị từ chối, VND khớp simulator, `429` từ Upstash có mã nguyên nhân và `Retry-After` theo thời gian mở lại, Redis lỗi chặn provider, và thông báo lỗi provider. Xác nhận host thực nhận request và biến đúng scope, không log dữ liệu tài chính hoặc token.
6. Giữ URL trong hồ sơ nộp. Kiểm quyền và URL lần cuối từ mạng ngoài nhóm; nộp hướng dẫn PDF tối đa một trang A4, ZIP nguồn, slide PDF tối đa 10 trang và MP4 tối đa 3 phút quay bản đang chạy. Duy trì truy cập đến hết TechDay. [Đề bài](https://techday.momo.vn/topic.html), [Điều 10](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf#page=3).

**Rollback.** Khi có lỗi, chọn **Deployments → Instant Rollback** cho deployment ngay trước trên Hobby hoặc dựng lại commit ổn định với `FINPILOT_COPILOT_ENABLED=false`. Biến thay đổi chỉ tác động lần build mới. Để phát hành lại với Copilot chỉ chạy kịch bản mẫu, giữ cờ Copilot chung và đặt `FINPILOT_PERSONAL_COPILOT_ENABLED=false`. Nếu cần dừng AI ngay cả trên URL deployment cũ, thu hồi token Cloudflare dành riêng cho deployment đó và kiểm API cũ từ chối. Giữ schema cộng thêm nếu app cũ tương thích, dùng quy trình rollback DB ở trên nếu cần. [Vercel rollback](https://vercel.com/docs/instant-rollback).
