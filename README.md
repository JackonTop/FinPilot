# FinPilot · MoMo Tech Contest 2026

FinPilot giúp người trưởng thành ở Việt Nam theo dõi dòng tiền, đặt mục tiêu tiết kiệm và mô phỏng một khoản mua trước khi quyết định. ZIP nộp bài được xuất từ commit production của FinPilot. [Website](https://finpilot-omega-ten.vercel.app) · [Đề thi chính thức](https://techday.momo.vn/topic.html)

## 1. Cách cài và chạy

**Điều kiện cần.** Dùng Node.js 22 và npm. Từ thư mục gốc chứa `package.json`, chạy:

```sh
npm ci
npm run dev
```

Mở bảng điều khiển mẫu rồi dùng **Giao dịch** để thêm, sửa hoặc xóa bản ghi mẫu, **Dự báo** để xem dòng tiền, **Mô phỏng** để thử khoản mua và **Mục tiêu** để xem tiến độ. Sổ mẫu lưu thay đổi trong trình duyệt và chỉ cần Node.js cùng npm để chạy cục bộ. Dùng hồ sơ trình duyệt mới để bắt đầu lại từ dữ liệu mẫu. [Bảng điều khiển mẫu cục bộ](http://localhost:3000/dashboard?mode=demo)

### Sổ tài khoản và Copilot cục bộ

1. Tạo một dự án Supabase thử nghiệm riêng. Trong SQL Editor, chạy lần lượt `20261130000000_create_transactions.sql`, `20261201000000_create_savings_goals.sql` và `20261202120000_transactions_forecast_metadata.sql` trong [supabase/migrations](supabase/migrations). Các migration tạo bảng giao dịch, mục tiêu tiết kiệm, metadata dự báo và chính sách RLS.
2. Trong Supabase Auth, bật đăng nhập bằng email và xác nhận email. Đặt Site URL là `http://localhost:3000` và thêm `http://localhost:3000/` vào Redirect URLs. Dùng tài khoản và dữ liệu thử nghiệm. [Hướng dẫn Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)
3. Sao chép [`.env.example`](.env.example) thành `.env.local` bằng `cp .env.example .env.local` hoặc `Copy-Item .env.example .env.local` trên PowerShell. Điền các biến tương ứng với chế độ muốn chạy, rồi khởi động lại ứng dụng. Giữ `.env.local` ngoài Git và ZIP.

| Biến | Cấu hình cục bộ |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | URL và publishable key của dự án thử nghiệm. |
| `FINPILOT_AUTH_ORIGIN` | `http://localhost:3000` khi chạy ở cổng mặc định. |
| `FINPILOT_GOOGLE_AUTH_ENABLED` | Giữ `false` để dùng luồng email của bản nộp. |
| `FINPILOT_COPILOT_ENABLED` | Mặc định `false` trong tệp mẫu. Đặt `true` nếu muốn thử Copilot cục bộ và đã cấu hình đầy đủ các biến AI bên dưới. |
| `FINPILOT_PERSONAL_COPILOT_ENABLED` | Mặc định `false`. Đặt `true` cùng cờ Copilot để thử tính năng đọc sổ tài khoản với dữ liệu giả lập. |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | ID tài khoản và token Workers AI của môi trường thử nghiệm. Token chỉ dùng phía máy chủ. |
| `CLOUDFLARE_AI_MODEL` | `@cf/openai/gpt-oss-20b`. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | HTTPS REST URL và token có quyền đọc, ghi bộ đếm của Redis thử nghiệm, chỉ dùng phía máy chủ. |

Sau khi đăng nhập bằng email đã xác nhận, mở **Trợ lý AI** từ **Sổ cá nhân** và đồng ý cho Cloudflare chọn công cụ. Hỏi “Thu chi và số dư tháng này?”, “Tiền ăn chiếm bao nhiêu phần trăm?” hoặc “Ngày mai mua tai nghe 500k được không?”. Sau mô phỏng, có thể hỏi tiếp “Thế 1 triệu thì sao?”, “Dời sang tuần sau thì sao?” hoặc “Nếu vẫn mua khoản đó, cuối tháng đủ mua máy tính 10 triệu không?”. Có thể chuyển sang **Dùng bản mẫu** để xem Copilot với bộ dữ liệu minh họa cố định. Thông tin đăng nhập đánh giá production được cung cấp riêng trong PDF hướng dẫn. [Kiểm thử Cloudflare cục bộ](docs/RELEASE.md) · [Cấu hình và rollback](docs/SUBMISSION.md)

### Kiểm thử và build

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

## 2. Công nghệ sử dụng

| Công nghệ | Vai trò trong bản nộp |
| --- | --- |
| Next.js App Router, React, TypeScript và Node.js 22 | Giao diện, điều hướng, xử lý phiên và API phía máy chủ. |
| Tailwind CSS, PostCSS, shadcn/ui, Recharts, Lucide và Inter Variable | Định kiểu giao diện, mẫu component, biểu đồ, biểu tượng và font. |
| Supabase Auth và PostgreSQL | Xác thực email và lưu giao dịch, mục tiêu của từng tài khoản. Row Level Security giới hạn quyền theo chủ sở hữu. |
| Web Storage (`localStorage`) | Lưu riêng bản sao của sổ mẫu và mục tiêu mẫu trong trình duyệt. |
| TypeScript trong `src/lib/finance` | Tính toán xác định cho dòng tiền, tiết kiệm và mô phỏng bằng số nguyên VND. |
| Cloudflare Workers AI và Upstash Redis | Chọn công cụ Copilot bằng suy luận và giới hạn lượt gọi phía máy chủ theo khóa băm. |
| Vercel | Chạy ứng dụng web và API production. |

## 3. Tài sản có sẵn

| Tài sản | Nguồn, cách dùng và giấy phép |
| --- | --- |
| Logo, dấu hiệu thương hiệu và favicon FinPilot | Các tệp SVG trong `public/brand/`, biểu tượng trong `src/app/icon.svg` và `public/favicon.ico` có trong kho FinPilot. Giao diện tham chiếu `finpilot-mark.svg` và metadata Apple dùng `finpilot-icon.svg`. Kho chưa ghi nguồn gốc tác giả hoặc giấy phép riêng cho bộ nhận diện và favicon. |
| Biểu tượng giao diện | Lucide, qua `lucide-react`, giấy phép ISC. [Nguồn Lucide](https://lucide.dev/) |
| Font Inter Variable | Inter của Rasmus Andersson, được đóng gói qua Fontsource. Giấy phép SIL Open Font License 1.1. [Nguồn Fontsource](https://fontsource.org/fonts/inter) · [Giấy phép Inter](https://github.com/rsms/inter/blob/master/LICENSE.txt) |
| Mẫu component giao diện | Cấu hình `new-york` của shadcn/ui trong `components.json`, với các component lưu trong `src/components/ui/`. Nguồn shadcn/ui dùng MIT. Kho không ghim phiên bản registry. [Giấy phép shadcn/ui](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) |
| Dữ liệu mô phỏng | `src/lib/finance/demo.ts` và `src/lib/finance/demo-goals.ts` tạo giao dịch và mục tiêu giả lập theo bộ kịch bản định sẵn, gồm lương, tiền thuê, học phí và tiết kiệm. Dữ liệu phục vụ chế độ mẫu, minh họa Copilot và nạp sổ giám khảo. Nguồn tạo là mã FinPilot. |

## 4. Thư viện mã nguồn mở

Các phiên bản dưới đây lấy từ [`package-lock.json`](package-lock.json) của bản nộp. Bảng liệt kê toàn bộ dependency trực tiếp trong [`package.json`](package.json), gồm thư viện phát triển và kiểm thử. Lockfile lưu cây phụ thuộc gián tiếp.

| Gói | Phiên bản trong lockfile | Vai trò | Giấy phép |
| --- | --- | --- | --- |
| `next` | 16.4.6 | Framework web và API | MIT |
| `react`, `react-dom` | 19.3.1 mỗi gói | Component UI và kết xuất DOM | MIT |
| `react-is` | 19.3.1 | Kiểm tra kiểu phần tử React trong hệ sinh thái biểu đồ | MIT |
| `typescript` | 5.9.3 | Kiểm tra kiểu cho mã nguồn | Apache-2.0 |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.5 mỗi gói | Sinh CSS từ utility class và tích hợp PostCSS | MIT |
| `clsx`, `tailwind-merge` | 2.1.1, 3.7.1 | Kết hợp và giải quyết xung đột class CSS | MIT |
| `recharts` | 3.11.3 | Biểu đồ tài chính | MIT |
| `lucide-react` | 1.84.0 | Biểu tượng React | ISC |
| `@fontsource-variable/inter` | 5.3.0 | Phân phối font Inter Variable | OFL-1.1 |
| `@supabase/ssr`, `@supabase/supabase-js` | 0.12.7, 2.120.0 | Tích hợp phiên Auth phía máy chủ và truy cập Supabase | MIT |
| `@google/genai` | 3.6.1 | SDK của mã thử nghiệm Gemini còn trong kho | Apache-2.0 |
| `eslint`, `eslint-config-next` | 9.39.5, 16.4.6 | Kiểm tra mã và bộ quy tắc Next.js | MIT |
| `tsx` | 4.23.15 | Chạy bộ kiểm thử và script TypeScript | MIT |
| `@types/node`, `@types/react`, `@types/react-dom` | 22.20.7, 19.3.3, 19.3.0 | Kiểu cho Node.js, React và React DOM | MIT |

## 5. Công cụ AI đã dùng

- **Hỗ trợ phát triển.** OpenAI Codex hỗ trợ sửa mã, viết và chạy kiểm thử hồi quy, đối chiếu lỗi QA, kiểm tra production và chuẩn bị tài liệu phát hành.
- **Tích hợp trong sản phẩm.** FinPilot Copilot gọi Cloudflare Workers AI với mô hình OpenAI `@cf/openai/gpt-oss-20b`. API yêu cầu phiên đã xác nhận email và sự đồng ý của người dùng. Với sổ tài khoản, Cloudflare nhận mô tả ý định đã lọc và schema giới hạn để chọn một hoặc nhiều phép phân tích. FinPilot xử lý câu hỏi, đọc đúng sổ của phiên đăng nhập và tính số liệu trên máy chủ bằng cùng hàm với Dashboard. Ở bản mẫu, Cloudflare nhận câu hỏi mẫu cố định. Email, ID người dùng, văn bản gõ, bộ lọc và giao dịch không được gửi đến Cloudflare. [Tài liệu mô hình](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/)
- **Thử nghiệm trước phát hành.** Google Gemini và SDK `@google/genai` còn trong mã thử nghiệm. Endpoint production dùng Cloudflare để suy luận và không gọi Gemini.

## Giới hạn bản nộp

Người dùng nhập giao dịch thủ công. Dự báo phụ thuộc lịch sử, giả định và độ đầy đủ của giao dịch định kỳ. Bản nộp không kết nối ngân hàng hoặc MoMo, thực hiện giao dịch hay cung cấp tư vấn tài chính cá nhân. Copilot đọc giao dịch của sổ tài khoản khi đã bật cờ phát hành. Chức năng chỉ đọc, hỗ trợ các dạng phân tích được mô tả ở trên, mục tiêu đã lưu, dự báo mức chi đến cuối tháng và giả định lương giảm hoặc chi biến đổi tăng tháng sau. Mỗi kịch bản mua giữ tối đa bốn khoản trong 60 ngày tới. Có thể so sánh hai phương án; Copilot hỏi lại khi chưa rõ khoản cần sửa. Copilot giữ kịch bản trong phiên trò chuyện hiện tại và đọc lại sổ mỗi lượt. Tài khoản giám khảo có sổ riêng chứa dữ liệu giả lập. Mô phỏng tách khỏi số liệu giao dịch đã ghi. FinPilot hướng đến người từ 18 tuổi và không xác minh tuổi, thu ngày sinh, CCCD hoặc sinh trắc học. [Phạm vi phát hành](docs/ELIGIBILITY.md)
