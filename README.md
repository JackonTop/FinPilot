# FinPilot

FinPilot giúp người trưởng thành ở Việt Nam theo dõi dòng tiền, lập mục tiêu tiết kiệm và thử một khoản mua trước khi quyết định. Bản nộp MoMo TechDay dùng dữ liệu giả lập. Sản phẩm không kết nối ngân hàng, không thực hiện giao dịch và không đưa lời khuyên tài chính cá nhân.

## Chạy trên máy

Cần Node.js 22 và npm.

```sh
npm ci
npm run dev
```

Mở [bảng điều khiển mẫu](http://localhost:3000/dashboard?mode=demo). Dùng **Giao dịch** để thử thêm, sửa và xóa bản ghi mẫu, **Dự báo** để xem dòng tiền, **Mô phỏng** để thử khoản mua, và **Mục tiêu** để kiểm tra tiến độ. Chế độ này lưu thay đổi trong trình duyệt và chạy không cần khóa hay tài khoản. Dùng hồ sơ trình duyệt mới để bắt đầu lại với dữ liệu mẫu.

Để thử sổ có tài khoản, dùng dự án Supabase thử nghiệm riêng, áp dụng ba migration theo thứ tự và sao chép `.env.example` thành `.env.local`. Điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` và đặt `FINPILOT_AUTH_ORIGIN=http://localhost:3000`. Đặt Site URL và URL chuyển hướng tương ứng trong Supabase Auth. Chỉ dùng tài khoản và dữ liệu thử nghiệm. Xem [runbook môi trường đích](docs/SUBMISSION.md) và [cách chạy Cloudflare thật tại localhost](docs/RELEASE.md#chạy-cloudflare-thật-trên-localhost).

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

## Kiến trúc và công cụ

- Next.js App Router, React, TypeScript và Tailwind CSS. Giao diện dùng component theo mẫu shadcn/ui, biểu đồ Recharts, biểu tượng Lucide và font Inter Variable qua Fontsource. Supabase Auth và PostgreSQL có RLS cho sổ tài khoản. Sổ mẫu dùng bộ lưu trữ trình duyệt.
- Số tiền nguyên VND và các phép tính dự báo, tiết kiệm và mô phỏng nằm trong `src/lib/finance`. Copilot dùng kết quả tính xác định và dữ liệu mẫu. Copilot dùng Cloudflare Workers AI với `@cf/openai/gpt-oss-20b`, một schema chọn lọc mỗi câu hỏi và tám công cụ tài chính trong bộ máy tính toán. Provider nhận nội dung mẫu. Câu hỏi mua hàng tiếng Việt được chuyển thành số tiền và ngày trong app, rồi dùng để mô phỏng trên dữ liệu giả lập. Upstash Redis giữ bộ đếm theo khóa băm. Vercel chạy ứng dụng.
- Dự án có sử dụng Codex để hỗ trợ phát triển và kiểm thử. Các thư viện chính theo lockfile gồm Next.js, React, Tailwind, Recharts, Supabase SDK/SSR, clsx, tailwind-merge và các công cụ ESLint/tsx (MIT), Lucide (ISC), TypeScript và Google Gen AI SDK (Apache-2.0), Inter (OFL-1.1). Bộ SVG thương hiệu nằm trong `public/brand`. Các kịch bản tài chính trong mã là dữ liệu giả lập. Điều khoản dịch vụ AI và đám mây áp dụng riêng.

## Giới hạn bản RC

Nhập giao dịch thủ công. Dự báo phụ thuộc lịch sử, giả định và độ đầy đủ của giao dịch định kỳ. Copilot trên sổ cá nhân tắt. Luồng Copilot mẫu dùng tài khoản email đã xác nhận và sự đồng ý trước khi gọi AI. Flag hosted mặc định tắt trong khi phạm vi pháp lý của luồng tài khoản chưa chốt. FinPilot hướng đến người dùng từ 18 tuổi và không xác minh tuổi. Bản RC không thu ngày sinh, CCCD hay sinh trắc học. Xem [quyết định về điều kiện tuổi](docs/ELIGIBILITY.md) và [đối chiếu QA](docs/QA-AUDIT.md).
