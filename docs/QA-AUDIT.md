# Đối chiếu Engineering QA Report

Đối chiếu tài liệu DOCX ngày 02/12/2026 với RC Phase 6.5 tại aed0c7f. Phần Copilot bên dưới là bằng chứng của commit đó. Thiết kế reviewer đã được thay thế theo [quyết định mới](ELIGIBILITY.md). **Đã xử lý** nghĩa là có bằng chứng ở RC theo phạm vi ghi trong hàng. **Một phần** nghĩa là còn thiếu hành vi, điều kiện triển khai hoặc bằng chứng. **Chưa xử lý** là hạng mục còn bỏ ngỏ. **Hoãn** theo giới hạn phạm vi và quyết định đóng băng. Các thao tác yêu cầu trong DOCX là đề xuất QA. Việc xóa dữ liệu hosted cần phê duyệt riêng.

## P0–P3

| Mục | Phân loại | Bằng chứng và phần còn lại |
| --- | --- | --- |
| P0-1 Dự báo hụt tiền giả | Đã xử lý | `tests/predictive.test.ts` tái tạo sổ QA từ số dư đầu 3,5 triệu. Số dư hiện tại 6,5 triệu, kỳ lương dự kiến 01/01 và dự báo giữ dương. Có hồi quy loại khoản bất thường, nhận diện chu kỳ từ hai lần, chu kỳ khai báo và độ tin cậy thấp khi lịch sử ngắn. Dashboard, mục tiêu và mô phỏng dùng cùng logic dự báo. |
| P0-2 Copilot, sổ mẫu và sổ cá nhân | Một phần | 8/8 kịch bản Cloudflare thật từ bản build localhost, cùng Supabase và Upstash thật. Khả năng nhập câu hỏi mua hàng tiếng Việt giới hạn theo hợp đồng Cloudflare tại localhost. Gemini Preview chỉ nhận câu hỏi mẫu và chưa được kiểm trên deployment mới. AI sổ cá nhân hoãn theo yêu cầu. |
| P1-1 Định dạng số tiền | Một phần | Hồi quy parser chấp nhận dấu chấm, khoảng trắng, ký hiệu đồng và từ chối chuỗi sai. Form có xem trước, định dạng lại khi rời ô. Test xác nhận viết tắt `k`/`tr`. Chưa chèn dấu phân cách trong lúc gõ. |
| P1-2 Mục tiêu | Đã xử lý | Chrome bản build kiểm tra ngày quá khứ bị chặn và mục tiêu đủ tiền hiển thị hoàn thành. Server action xử lý ngày cũ trên mục tiêu đã có, kiểm thử dùng dự báo để đánh giá khả năng đạt hạn. |
| P1-3 Vỏ app sau đăng xuất | Đã xử lý | Bản build trả 307 tới login ở `/transactions?mode=account` khi chưa có phiên. `src/proxy.ts` kiểm tra phiên cho route account. Cần lặp lại trên host đích. |
| P1-4 Hướng dẫn và tháng mặc định | Một phần | Dashboard có số dư đầu, khoản thu/hóa đơn lặp và khoản chi đầu tiên, biểu đồ chọn tháng hiện tại khi có dữ liệu. PostgreSQL cục bộ kiểm tra mặc định, quyền ghi và một số dư đầu mỗi tài khoản. Chưa chạy trọn luồng trên hosted với schema mới. |
| P1-5 Tải và lưu chậm | Một phần | `vercel.json` đặt `sin1`. Trang sổ vẫn có bước tải phía client và lưu chờ server xác nhận. Chưa đo dưới 1 giây qua mạng Việt Nam hoặc xác nhận miền DB đủ gần. |
| P2-1 Hero có số dư dương và đủ tháng | Một phần | Chrome hiển thị 6.220.000 ₫. Biểu đồ có đủ sáu nhãn tháng nhưng chỉ 8/12 cột thu/chi khác 0, còn hai tháng trống trên bản build. |
| P2-2 Điện thoại 375 px | Đã xử lý | Các breakpoint 375/768/1440 đã kiểm tra trên Chrome. Có thanh dưới, nút thêm nhanh và bộ lọc thu gọn. Dòng giao dịch đầu bắt đầu ở y=579 px trên viewport 375×850; nút thêm nhanh mở dialog và nút lọc mở/đóng đúng. |
| P2-3 Ngày mua an toàn | Một phần | Kiểm thử phân biệt mua được và cần chờ, có tìm ngày sớm hơn trong cửa sổ tối đa 60 ngày. Ví dụ dự báo yêu cầu thêm khoảng quan sát 7 ngày, nên có thể bỏ ngày ở cuối cửa sổ. Số dư 0 được chấp nhận ở một số kịch bản. |
| P2-4 Thông báo riêng tư Copilot | Đã xử lý | `copilot-chat.tsx` phân biệt nguồn dữ liệu mẫu và sổ cá nhân, giải thích AI cá nhân tắt. Hosted dùng câu hỏi do server sở hữu, đồng ý riêng và không đọc sổ cá nhân. |
| P2-5 Hoàn tác xóa trong 5 giây | Hoãn | Có xác nhận trước xóa. Chưa có hoàn tác. |
| P3-1 Nhãn hoặc tooltip sidebar | Một phần | Navigation có nhãn truy cập và tiêu đề cho biểu tượng. Chưa xác minh tooltip nhìn thấy bằng focus và trên mọi breakpoint. |
| P3-2 Giả định của dự báo và mục tiêu | Một phần | Dự báo nêu chi/ngày và khoản lặp. Mục tiêu chia sẻ dữ liệu dự báo, chưa đặt đầy đủ giả định dưới từng con số. |
| P3-3 HTTP headers | Một phần | `next.config.ts` tắt `X-Powered-By` và cấu hình hạn chế framing, referrer, permissions, CSP. HEAD domain cũ trả 200 và HSTS nhưng vẫn trả `X-Powered-By`, thiếu `Permissions-Policy`. Cần xác minh deployment RC. |

## Bảng chức năng và đề xuất mở rộng

| Hạng mục | Phân loại | Bằng chứng và phần còn lại |
| --- | --- | --- |
| Đăng nhập, đăng xuất | Đã xử lý | Phiên Supabase thật trên build local, route account chuyển hướng sau khi mất phiên. Signup/recovery đánh giá riêng bên dưới. |
| CRUD giao dịch và lưu qua reload | Đã xử lý | Bản DOCX ghi nhận CRUD/lưu trên deployment cũ. Bản build kiểm tra giao dịch mẫu qua reload. Hosted mới vẫn phải kiểm CRUD với migration. |
| Tổng dashboard | Đã xử lý | Totals của sổ cũ trong DOCX khớp. Hồi quy mới xác nhận số dư đầu tính một lần, không cộng vào lịch sử thu nhập. |
| Toast và từ chối `-5000abc` | Đã xử lý | Hành vi xác thực đã được QA ghi nhận. Parser có kiểm thử riêng cho giá trị/định dạng sai. |
| Dự báo, insight | Đã xử lý | Hồi quy P0-1 và nguồn tính toán dùng chung được xác nhận trong mã. |
| Mô phỏng, mục tiêu, Copilot, onboarding | Một phần | Kết quả tính đã sửa. Theo dõi phần còn lại tại P2-3, P1-2, P0-2 và P1-4. |
| Đánh dấu lặp/hàng tháng và khoản một lần | Một phần | Form, phép tính và migration có hỗ trợ. Hosted chưa xác minh sau migration. |
| Ngân sách theo nhóm, cảnh báo vượt | Hoãn | Chưa có. |
| Copilot chạy mô phỏng khoản mua | Một phần | Cloudflare localhost chạy công cụ bó hẹp với dữ liệu giả lập. Hosted Gemini dùng preset. |
| Thêm nhanh mobile, viết tắt số tiền | Đã xử lý | Chrome 375 px mở form từ nút nhanh. Test parser xác nhận `45k`, `1tr` và `1,5TR`. |
| Nhập CSV hoặc mô phỏng nhập từ MoMo | Hoãn | Chưa có. Sản phẩm không quảng bá kết nối MoMo. |
| Nhắc lịch hóa đơn và lương | Hoãn | Chưa có. |
| Định vị dự báo thay cho nhập liệu tự động | Một phần | Dự báo và mô phỏng đã hoạt động với dữ liệu đã nhập, nhưng chưa có nghiên cứu người dùng hoặc bằng chứng để chấm lại điểm phù hợp thị trường, khác biệt hay chất lượng tổng thể. |

## Bảo mật, kiểm tra còn thiếu và tiêu chí quay demo

| Hạng mục | Phân loại | Bằng chứng và phần còn lại |
| --- | --- | --- |
| Cookie, logout, HSTS và 404 | Một phần | DOCX đã quan sát các hành vi này trên domain cũ. Mã RC đặt cookie HttpOnly, SameSite và Secure trên HTTPS. HEAD xác nhận HSTS ở domain cũ. Kiểm đủ trên deployment RC. |
| Hạn mức Copilot | Đã xử lý | Upstash thật trả 429 và `Retry-After: 60` trong Phase 6.4. Khi giới hạn dùng chung lỗi, Copilot hosted từ chối. |
| Hạn mức đăng nhập | Một phần | Auth dùng Supabase. Chưa có limiter riêng ở app, chưa đo hạn mức Auth của dự án đích. |
| Khóa Gemini chỉ trên server | Đã xử lý | Route server đọc `GEMINI_API_KEY`, biến không có tiền tố `NEXT_PUBLIC_`. Kiểm tra gói client và log đích trong smoke test. |
| Giới hạn prompt injection | Đã xử lý | Test request từ chối trường tùy ý, preset hosted chỉ định bên server, luồng Cloudflare giới hạn câu hỏi và đối số công cụ. Chưa red-team ngoài quy trình hiện có. |
| RLS và lọc theo người dùng | Một phần | SQL có policy theo `auth.uid()`, server lọc theo owner. Hai tài khoản Supabase thật đã dùng để kiểm tra cách ly trước migration mới, và PostgreSQL cục bộ kiểm tra RLS/grants sau migration. Cần lặp lại hai tài khoản trên host đích. |
| Signup, email chưa xác nhận, reset mật khẩu | Một phần | Test đơn vị từ chối reviewer chưa xác nhận. Chưa chứng minh đăng ký/recovery qua hộp thư thật trên deployment RC. Review chỉ cấp tài khoản riêng, dùng khôi phục mật khẩu sau xác minh email. |
| Mã hóa khi lưu | Chưa xử lý | Chưa kiểm chứng cấu hình thực tế dự án đích hoặc kiểm thử quy trình backup/restore. |
| Xóa bản ghi QA còn lại | Hoãn | Mục DOCX yêu cầu xử lý sáu giao dịch và một mục tiêu thử. Chưa thay đổi DB hosted. Khi quay, dùng dự án mẫu tách biệt và tài khoản sạch. |
| Điều kiện video và phát hành | Một phần | Dự báo P0-1 đã đạt, số dư hero đã dương và thao tác mobile đã kiểm. Câu hỏi tự do, thời gian tải dưới một giây ở Việt Nam, P1-5 và thử AI online vẫn chưa đạt hoặc chưa đo. |

## Nguồn bằng chứng

- Phase 6.5 chạy lại `npm test` đạt 48/48. ESLint, kiểm tra TypeScript và production build đều hoàn tất với mã thoát 0.
- Phase 6.4 dùng `scripts/verify-copilot-live.ts` trên production build localhost. Lượt cuối 8/8 với Cloudflare Workers AI, Upstash và Supabase thật. Một lượt trước gặp 503 nhà cung cấp. Không dùng kết quả này để suy ra Gemini Preview hoặc deployment đích đã đạt.
- `tests/predictive.test.ts`, `tests/finance.test.ts`, `tests/copilot-release.test.ts` và `tests/cloudflare.test.ts` lưu các hồi quy tự động. Kiểm tra trình duyệt và HTTP được báo riêng; không dùng tổng unit test thay cho bằng chứng UX.


- Phase 6.5 chạy Chrome tại 375×850, 768×850 và 1440×850. Dòng giao dịch đầu ở y=579, 472 và 427 px. Không có lỗi console hoặc lỗi trang. HTTP cục bộ trả năm header bảo vệ đã cấu hình, không trả X-Powered-By, khách bị từ chối Copilot (403) và chuyển hướng sổ account (307).
