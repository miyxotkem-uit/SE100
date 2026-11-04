# ADR-0001 — Hệ thống là một khối phân tầng trên Supabase: luật nghiệp vụ thuần ở `domain`, giao diện gọi thẳng Supabase, CSDL giữ các bất biến có nhiều người ghi

**Ngày:** 2026-11-03  
**Trạng thái:** đề xuất

## Bối cảnh

Nhóm cần chốt kiến trúc cho Gói 5 theo đúng mã đang có trên `main`. Hiện tại:

- `src/domain/` (TypeScript, chỉ dùng decorator NestJS `@Injectable`/`@Module`, không gọi CSDL hay mạng) chứa luật đặt, hủy, lễ tân, quản lý: `chinh-sach-dat-phong.ts`, `luat-huy-phong.service.ts`, `luat-nhan-vien.service.ts`, `luat-quan-ly.core.ts`. Test trong `tests/luat/` chạy trên lớp này, không cần CSDL.
- `src/app/` có use case (`DatPhongUseCase`, `huy-phong.service.ts`) và interface repository; `src/infra/` cài các repository bằng `@supabase/supabase-js`, cùng `xuLyDonQuaHan.js` làm điểm vào cho scheduler.
- `src/ui/` (React + Vite) import luật từ `src/domain/` (`staff-operations.js`, `manager-operations.js`, `App.jsx`) rồi gọi thẳng Supabase REST bằng publishable key (`staff-client.js`, `refund-account.js`, `App.jsx`).
- Supabase là nơi lưu duy nhất: bảng `rooms`, `bookings`, bucket `guest-identification`, Auth với `app_metadata.role`. Quyền và một số bất biến nằm trong RLS và trigger (`src/infra/migrations/`).

Ràng buộc: NFR-04 nhắm 100 CCU trên kiến trúc nguyên khối, một CSDL quan hệ; NFR-05 yêu cầu 0% overbooking; BR-04 đặt việc chống trùng lịch ở tầng CSDL; nhóm sinh viên, thời gian theo gói, chỉ dùng gói miễn phí của Supabase, chưa có server riêng chạy liên tục.

## Các phương án đã cân nhắc

| Phương án | Được | Mất |
|---|---|---|
| A. Khối phân tầng `domain` / `app` / `infra` / `ui`; UI dùng chung luật `domain` và gọi thẳng Supabase; RLS + trigger giữ các bất biến mà nhiều vai trò cùng ghi | Không phải dựng và trả tiền cho server. Một nguồn luật cho cả UI lẫn use case, test `tests/luat/` không cần CSDL. Trigger chặn cả đường ghi trực tiếp từ trình duyệt (duyệt chuyển khoản, khóa phòng, tài khoản hoàn tiền). Hợp NFR-04 và cách kho đang chạy. | Luật kiểm ở trình duyệt có thể bị bỏ qua; chỉ phần có trigger/RLS mới thật sự an toàn. Có hai đường ghi song song (`App.jsx` POST `/rest/v1/bookings` và `DatPhongUseCase`) nên một luật mới phải sửa nhiều chỗ (ADR-0002 đếm 6 lớp). Policy `bookings` còn mở cho mọi người. Luật nào cần chặn ở CSDL phải viết hai lần: TypeScript và PL/pgSQL. |
| B. Thêm server API riêng (NestJS, vì `domain` đã dùng decorator NestJS) chạy `src/app` + `src/infra`; UI chỉ gọi API, khóa Supabase chỉ nằm ở server | Một đường ghi duy nhất, luật chạy ở nơi khách không sửa được. Siết được RLS `bookings` về chỉ cho server. Dễ thêm transaction/khóa dòng cho BR-04. | Phải dựng, triển khai và giữ một server luôn chạy (tốn chi phí hoặc dính giới hạn ngủ của gói miễn phí, ảnh hưởng NFR-02). Viết lại toàn bộ chỗ UI đang gọi Supabase và luồng đăng nhập nhân viên/quản lý. Không kịp trong Gói 5. |
| C. Dồn toàn bộ luật vào CSDL (hàm RPC, trigger); UI chỉ gọi RPC | Bất biến được giữ ở một nơi, kể cả khi ghi đồng thời. Không cần server. | Luật viết bằng PL/pgSQL nên `tests/luat/` không chạy được nếu không có PostgreSQL, trái quy ước kiểm thử của kho. Nhóm ít kinh nghiệm PL/pgSQL, khó review và gỡ lỗi. Lớp `domain` hiện có thành thừa. |

## Quyết định

Chọn **A**. Vì đây là kiến trúc mã đang chạy, không cần server, giữ được `tests/luat/` chạy không cần CSDL, và trigger đã chặn những thao tác rủi ro nhất mà trình duyệt có thể ghi thẳng. Nhóm chấp nhận cái mất: luật kiểm ở UI chỉ là hướng dẫn, không phải hàng rào; còn hai đường tạo đơn; policy `bookings` còn rộng; BR-04/NFR-05 hiện chưa có trigger chống trùng lịch nên hai yêu cầu đặt cùng lúc vẫn có thể cùng ghi. Các điểm này ghi ở `docs/du-lieu.md` mục 5, 6, 8.

## Hệ quả

- Từ nay phải: viết luật nghiệp vụ mới vào `src/domain/` dưới dạng hàm thuần, có test trong `tests/luat/`; UI và use case gọi cùng hàm đó. Luật mà người dùng có thể vượt bằng cách gọi REST trực tiếp thì thêm trigger/policy trong một tệp `src/infra/migrations/` mới và ghi vào `docs/du-lieu.md`. Mọi cập nhật trạng thái đơn ghi có điều kiện trạng thái cũ (`conditionalBookingUpdate`, `expectedStatus`).
- Từ nay không được: để `src/domain/` import Supabase, React hay bất cứ thứ gì có I/O; đặt khóa service role của Supabase vào mã UI; coi vai trò lưu trong `localStorage`/`sessionStorage` là bằng chứng quyền (phải xác minh qua `/auth/v1/user` và RLS); sửa migration đã áp dụng thay vì thêm migration mới.
- Vì chưa có scheduler chạy liên tục: đơn `cho_thanh_toan` quá 15 phút không tự sang `da_huy`, trong khi hạn mức TD-02 (ADR-0002, `xu-ly-phieu-dot-1`) đếm theo trạng thái nên khách bỏ dở 3 đơn sẽ bị chặn oan. Trigger `expire_holds_before_open_limit` (`20261104_booking_expire_holds.sql`) chạy trước trigger hạn mức và hủy các đơn quá hạn chưa có biên nhận của đúng số điện thoại đang tạo hoặc mở lại đơn; đơn có biên nhận giữ nguyên để quản lý còn duyệt. Nhóm chấp nhận cái mất: mốc 15 phút viết ở ba nơi (`THOI_GIAN_GIU_MS`, `DatPhongRepository`, PL/pgSQL) và phải đổi cùng lúc; đơn quá hạn của số khác vẫn giữ `cho_thanh_toan` tới khi có scheduler gọi `xuLyDonQuaHan()`, nên trigger này không thay thế scheduler. Có scheduler rồi thì trigger vẫn giữ được, chỉ ít khi phải hủy.
- Nếu sau này đổi ý: sang B thì `src/domain/` và `src/app/` giữ nguyên, phải dựng server, chuyển mọi lời gọi Supabase trong `src/ui/` sang API và siết RLS `bookings`; sang C thì phải viết lại luật bằng PL/pgSQL và đổi cách chạy test sang cần PostgreSQL.
