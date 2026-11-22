# ADR-0001 — Hệ thống là một khối phân tầng trên Supabase: luật nghiệp vụ thuần ở `domain`, giao diện gọi thẳng Supabase, CSDL giữ các bất biến có nhiều người ghi

**Ngày:** 2026-11-03

**Trạng thái:** đề xuất

**Cập nhật đối chiếu:** N02-A, 12/11/2026. Giữ quyết định A và số ADR của bản đề xuất; bổ sung hiện trạng đánh giá/TD-02 và liên kết C4 khi gộp hai nhánh tài liệu. Đây không phải một quyết định thay thế cần ADR-0003.

## Bối cảnh

Nhóm cần chốt kiến trúc cho Gói 5 theo đúng mã đang có trên `main`. Hai sơ đồ [C4 context](../diagrams/c4-context.mmd) và [C4 container](../diagrams/c4-container.mmd), [AGENTS.md](../AGENTS.md) và [thiết kế dữ liệu](../docs/du-lieu.md) cùng mô tả hiện trạng sau PR #116 và các bản sửa đã vào main:

- `src/domain/` (TypeScript, một số lớp còn decorator NestJS, không gọi CSDL hay mạng) chứa luật đặt, hủy, lễ tân, quản lý, đánh giá và hạn mức: `chinh-sach-dat-phong.ts`, `luat-huy-phong.service.ts`, `luat-nhan-vien.service.ts`, `luat-quan-ly.core.ts`, `luat-danh-gia.service.ts`, `luat-han-muc-don.ts`. Test luật không cần CSDL. NestJS decorator không có nghĩa kho đã triển khai HTTP server riêng.
- `src/app/` có use case (`DatPhongUseCase`, `huy-phong.service.ts`) và interface repository; `src/infra/` cài các repository bằng `@supabase/supabase-js`, cùng `xuLyDonQuaHan.js` làm điểm vào cho scheduler.
- `src/ui/` (React + Vite) dùng luật tương thích trình duyệt ở domain và gọi Supabase qua `guest-booking-client.js`, `staff-client.js`, `manager-repository.js`, `refund-account.js`, `review-rpc.js`. `App.jsx` điều phối form và client khách; `booking-submit.js` chặn gửi lặp và dùng lại mã khi thử lại. PR #114 đã gom URL/key khách về biến Vite.
- Website chính chứa cả `CancellationPage` cho hủy phòng/hoàn cọc và tuyến đánh giá. `App.jsx` nhận URL `#/dat-phong/<mã>/huy` hoặc `#cancellation`, dựng trang hủy trong cùng entry `main.jsx`; `CancellationPage.jsx` hiện đọc/PATCH `bookings` trực tiếp qua REST, còn `refund-account.js` nhận tài khoản hoàn. Không có entry/config build hủy phòng riêng trong main. `vite.reviews.config.js` tạo thêm bản build chỉ có đánh giá, có thể triển khai riêng; đó là lý do C4 tách ô đánh giá tùy chọn nhưng ghi hủy/hoàn cọc trong ô website chính. Hai bản frontend phải trỏ cùng nguồn dữ liệu. `domain/app/infra/ui` là module mã, không phải bốn container chạy độc lập.
- Supabase là hệ thống ngoài do nhà cung cấp vận hành: PostgreSQL giữ `rooms`, `bookings`, `reviews`, `review_invitations`, `booking_override_grants`; Storage giữ ảnh trong bucket `guest-identification`; Auth xác minh tài khoản nhân viên/quản lý. Phiên trong trình duyệt là bản lưu để đăng nhập, không phải nguồn cấp quyền.
- Đánh giá đọc/ghi qua RPC xác minh lời mời và trạng thái đơn, `UNIQUE(booking_id)` chặn gửi trùng. TD-02 dùng RPC quản lý cấp mã và trigger khóa theo SĐT/tiêu mã trong giao dịch. C4 giữ Supabase ở dạng hệ thống ngoài; không mô hình hóa tiến trình nội bộ nhà cung cấp như server của nhóm.

Ràng buộc: NFR-04 nhắm 100 CCU trên kiến trúc nguyên khối, một CSDL quan hệ; NFR-05 yêu cầu 0% overbooking; BR-04 đặt việc chống trùng lịch ở tầng CSDL; nhóm sinh viên, thời gian theo gói, chưa có server riêng chạy liên tục. Đây là mục tiêu thiết kế, không phải kết quả tải hoặc cạnh tranh đã được nghiệm thu.

## Các phương án đã cân nhắc

| Phương án | Được | Mất |
|---|---|---|
| A. Khối phân tầng `domain` / `app` / `infra` / `ui`; UI gọi Supabase qua adapter; bảo vệ phía dữ liệu bằng RLS/trigger/RPC | Chưa cần triển khai server API riêng. Có thể tái sử dụng luật domain ở UI/use case, test luật không cần CSDL. Trigger và RPC bảo vệ các thao tác quản lý, hoàn tiền, đánh giá và hạn mức ở nơi ghi dữ liệu. | Kiểm trình duyệt có thể bị bỏ qua; vẫn còn đường UI (`guest-booking-client.js`) song song app/repository, phải đối chiếu nhiều nơi khi đổi luật. Policy bookings còn rộng; TypeScript và PL/pgSQL cần giữ đồng bộ. Trigger hiện có không bảo đảm mọi bất biến đã được hiện thực. |
| B. Thêm server API riêng chạy `src/app` + `src/infra`; UI chỉ gọi API | Có thể gom đường ghi về server, đặt luật ở nơi khách không sửa được và siết quyền truy cập bảng. Có một chỗ điều phối giao dịch/khóa khi thiết kế bảo vệ BR-04. | Phải bổ sung endpoint, xác thực và triển khai một tiến trình mới; chuyển adapter UI và kiểm lại các luồng. Tăng công vận hành; chỉ thêm server chưa tự tạo bảo vệ cạnh tranh nếu thiếu transaction/ràng buộc đúng. |
| C. Dồn các thao tác nghiệp vụ ghi vào CSDL (hàm RPC, trigger); UI chỉ gọi RPC | Có thể gom bảo vệ giao dịch gần dữ liệu, không cần server API của nhóm. | Phải chuyển các đường REST hiện có sang RPC và thiết kế lại quyền. Test luật TypeScript vẫn hữu ích nhưng không chứng minh PL/pgSQL/RLS; cần thêm môi trường kiểm CSDL và tăng lượng migration cần review. |

## Quyết định

Giữ đề xuất chọn **A**: ghi nhận kiến trúc đang chạy, chưa thêm server API riêng, giữ được test luật không cần CSDL và bảo vệ thêm ở RLS/trigger/RPC. Chấp nhận cái mất là còn đường UI trực tiếp song song app/repository, cần giữ luật đồng bộ và policy `bookings` còn rộng. BR-04/NFR-05: migration `20261118_booking_no_overlap.sql` (PR #137) chặn trùng lịch ở CSDL theo phòng chính `room_id`; các phòng còn lại trong `room_ids` của combo chưa được CSDL chặn, chờ RPC ở #132. Trigger hạn mức SĐT của TD-02 không thay bảo vệ đó. Các điểm này ghi ở `docs/du-lieu.md` mục 5, 6, 8. Trạng thái ADR vẫn là đề xuất để nhóm review, không ghi thay một quyết định chấp nhận chưa được xác nhận.

## Hệ quả

- Từ nay phải: đặt luật dùng chung vào domain và tái sử dụng ở UI/use case phù hợp; giữ test luật do nhóm viết trong `tests/luat/`, agent chỉ thêm test ngoài thư mục đó. Thao tác cần quyền hoặc bất biến nhiều người ghi phải được kiểm phía dữ liệu bằng migration/RPC/policy tương ứng, không chỉ kiểm form. Cập nhật trạng thái ghi có điều kiện trạng thái cũ (`conditionalBookingUpdate`, `expectedStatus`).
- Từ nay không được: để `src/domain/` import Supabase, React hay bất cứ thứ gì có I/O; đặt khóa service role của Supabase vào mã UI; coi vai trò lưu trong `localStorage`/`sessionStorage` là bằng chứng quyền (phải xác minh qua `/auth/v1/user` và RLS); sửa migration đã áp dụng thay vì thêm migration mới.
- TD-02 đã vào main qua PR #116, truy vết `phieu-thay-doi/dot1_N02_TD-02.md` và ADR-0002. `DatPhongUseCase` đã đếm đơn và chuyển mã duyệt xuống repository; UI chỉ gửi mã khi INSERT; trigger khóa, đếm lại, xác minh/tiêu mã và lưu dấu duyệt. `expire_holds_before_open_limit` dọn hold quá hạn chưa có biên nhận cho đúng SĐT giao dịch đang chạm tới. Chưa có scheduler toàn hệ thống; đơn của số khác vẫn cần tác vụ quá hạn. Mốc 15 phút ở mã TypeScript, repository và SQL phải được đối chiếu cùng nhau.
- Migration `20261108_td02_kiem_chuoi_trang.sql` thống nhất lý do duyệt và biên nhận trắng của TD-02; `20261109_kiem_chuoi_trang.sql` sửa bình luận đánh giá và biên nhận duyệt chuyển khoản chỉ có tab/xuống dòng. Đây là SQL trong kho, chưa xác nhận mọi môi trường thật đã áp dụng. Danh sách sai lệch mã/schema được duy trì tại [`docs/du-lieu.md` mục 8](../docs/du-lieu.md#8-lệch-giữa-mã-và-schema-cần-xử-lý); test giả không chứng minh các phần tích hợp này đã chạy đúng.
- VNPAY còn mô phỏng, lời mời đánh giá chưa gửi email thật, mã khóa chưa là tích hợp thiết bị. Vì vậy C4 không thêm các hệ thống ngoài chưa được mã gọi. Supabase lỗi thì frontend tĩnh đã tải có thể còn hiển thị nhưng không xác nhận giao dịch mới; lỗi Auth chặn thao tác đặc quyền, lỗi Storage chặn lưu/đọc ảnh. Không có failover tự động được cấu hình trong kho.
- Nếu sau này đổi ý: sang B thì `src/domain/` và `src/app/` giữ nguyên, phải dựng server, chuyển mọi lời gọi Supabase trong `src/ui/` sang API và siết RLS `bookings`; sang C thì phải viết lại luật bằng PL/pgSQL và đổi cách chạy test sang cần PostgreSQL.
