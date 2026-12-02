# Xác minh bản phát hành

[Runbook phát hành hiện hành](SUBMISSION.md) có quyết định phát hành, biến Vercel, Supabase Auth, backup/migration, smoke test và rollback. [Phạm vi pháp lý](ELIGIBILITY.md) giải thích cổng kích hoạt hosted.

## Chạy Cloudflare thật trên localhost

Dùng Node 22 và `.env.local` nằm ngoài Git. Cần cặp Supabase URL/publishable key, Redis REST HTTPS/ghi được, ID tài khoản và token Workers AI gói Free, `CLOUDFLARE_AI_MODEL=@cf/openai/gpt-oss-20b`. Với hai tài khoản thử nghiệm đã xác nhận email, đặt `TEST_USER_1_EMAIL`, `TEST_USER_1_PASSWORD`, `TEST_USER_2_EMAIL`, `TEST_USER_2_PASSWORD` riêng tư.

```sh
npm ci
npm test
npm run lint
npm run typecheck
npm run build
node --env-file=.env.local --import tsx scripts/verify-copilot-live.ts
```

Script tự khởi chạy production build trên localhost:38810. Endpoint sản phẩm kiểm hai phiên thật, hai bảng Supabase, khóa Upstash thử nghiệm có TTL và những phản hồi từ model thật. Bộ đếm QA riêng tránh xóa/quay vòng bộ đếm của bất kỳ tài khoản hay deployment đang dùng. Không chạy hai suite trên cùng cổng. Kết quả localhost không xác nhận custom domain, luồng email hoặc scope biến trên Vercel.

Để quay demo qua trình duyệt, chạy `next start -H localhost -p 38810` qua npm với `FINPILOT_COPILOT_ENABLED=true`, `FINPILOT_AUTH_ORIGIN=http://localhost:38810` trong môi trường local, rồi đăng nhập tài khoản thử bình thường. Cấu hình redirect local chính xác trong Supabase thử nghiệm nếu cần email. Không đưa khóa, email hoặc mật khẩu QA lên màn hình quay.
