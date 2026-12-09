# Mô hình lớp triển khai

Sơ đồ lớp trong `diagrams/class.mmd` phản ánh các thành phần xử lý nghiệp vụ hiện có trong hệ thống:

- `DatPhongUseCase` điều phối tìm phòng, tạo đơn đặt phòng, ghi nhận thanh toán và duyệt cọc.
- `bookings` là bản ghi đơn có `room_id` cho phòng chính và `room_ids` cho tổ hợp phòng; `room_id` hiện là khóa ngoại có thể rỗng tới `rooms.id`, còn các phần tử `room_ids` chưa có khóa ngoại SQL riêng.
- `rooms` là bản ghi danh mục phòng với mã, tên, giá, sức chứa tiêu chuẩn (`standard_guests`), sức chứa tối đa (`max_guests`) và trạng thái hoạt động; bảng `rooms` của Supabase là bản sao chỉ đọc của hệ thống phòng ngoài (TD-07), `fetched_at` ghi lần đồng bộ thành công gần nhất.
- `LuatDatPhongService` kiểm tra ngày nhận/trả, sức chứa, thời hạn giữ phòng và trùng lịch.
- `chuanHoaSoDienThoai` và `kiemTraTaoDonTheoHanMuc` (`src/domain/luat-han-muc-don.ts`, TD-02) là hai hàm thuần, sơ đồ vẽ mỗi hàm một nút: hàm thứ nhất chuẩn hóa số điện thoại, hàm thứ hai nhận `(soDienThoai, soDonMo, adminOverrideCode?)`. Khi đã có ít nhất 3 đơn mở, hàm yêu cầu mã không rỗng và trả mã đã cắt khoảng trắng; CSDL xác minh, tiêu mã và lưu dấu duyệt trong giao dịch ghi đơn.
- `IPhongRepository` và `IDatPhongRepository` là các interface mô tả các thao tác dữ liệu mà tầng use case cần.
- `PhongRepository` đọc danh sách và chi tiết phòng từ cơ sở dữ liệu.
- `DatPhongRepository` đọc, lưu, cập nhật trạng thái và xóa đơn đặt phòng.
- `LuatDatPhongModule` đăng ký các service và provider của NestJS.
- `HuyPhongUseCase` điều phối quy trình tra cứu, tính toán tỷ lệ hoàn tiền và hủy đơn đặt phòng.
- `LuatHuyPhongService` kiểm tra điều kiện được phép hủy, tính tỷ lệ hoàn cọc và xác thực thông tin tài khoản hoàn tiền.
- `LuatDanhGiaService` kiểm tra đơn đã hoàn thành và chưa được đánh giá, chuẩn hóa số sao cùng bình luận theo FR-06, rồi tính số lượng, điểm trung bình và phân bố sao từ danh sách đánh giá.
- `danhGiaTuoiDuLieuPhong` (`src/domain/luat-tuoi-du-lieu-phong.ts`, TD-07) là hàm thuần xét `fetched_at` của bản sao phòng: trả tuổi dữ liệu và `conDungDuoc` khi không quá 1 giờ, ném lỗi khi thời điểm không hợp lệ; được gọi ở `DatPhongUseCase`, `guestBookingClient.save` và `RoomReplicaNotice`.
- `createReviewOperations` (`src/ui/review-operations.js`, FR-06) là hàm tạo đối tượng điều phối trang đánh giá, danh sách phòng và cổng nhân viên qua `LuatDanhGiaService` và `createReviewRpcApi`. Luật phía trình duyệt chỉ kiểm tra sớm, còn RPC xác minh lời mời và chặn ghi trùng.
- `createReviewRpcApi` (`src/ui/review-rpc.js`, FR-06) là hàm tạo adapter gọi các RPC `review_context`, `review_list`, `review_submit`, `review_create_invitation` của Supabase.
- `LuatNhanVienService` (`src/domain/luat-nhan-vien.service.ts`, FR-12, BR-03) xác nhận check-in/check-out và tính phụ thu trả phòng trễ.
- `checkIn`, `checkoutQuote`, `checkOut` (`src/ui/staff-operations.js`, FR-12, BR-03) là ba hàm xuất rời mà `StaffPortal` gọi để nhận phòng, báo giá trả phòng và trả phòng; cả ba đều gọi `LuatNhanVienService`: `checkIn` gọi `xacNhanCheckIn`, `checkoutQuote` gọi trực tiếp `tinhPhuThuCheckOutTre`, còn `checkOut` gọi `xacNhanCheckOut`, hàm này tự tính lại phụ thu trễ qua `tinhPhuThuCheckOutTre`. Sơ đồ vẽ mỗi hàm một nút vì tệp không có định danh chung.
- `ManagerPortal` (`src/ui/pages/ManagerPortal.jsx`, FR-08, FR-10, TD-02) là cổng quản lý duyệt hoặc từ chối biên nhận chuyển khoản, xem tổng hợp doanh thu và cấp mã vượt hạn mức; gọi Supabase qua `manager-operations.js` và `manager-repository.js`.
- `DanhGiaRepository` ở Node cũng gọi RPC đã bảo vệ, không ghi trực tiếp vào bảng `reviews`.
- `RoomReviews` hiển thị điểm và nhận xét thật của phòng chính trên thẻ kết quả và hộp chi tiết.
- `ReviewPage` là giao diện để khách xem lời mời và gửi số sao, bình luận cho đơn đã trả phòng.
- `StaffPortal` là cổng nhân viên hỗ trợ tạo và xem trước liên kết mời khách đánh giá.
- `IHuyPhongRepository` là interface thao tác dữ liệu cho các nghiệp vụ hủy đơn.
- `HuyPhongRepository` hiện thực các thao tác đọc và cập nhật dữ liệu hủy đơn vào CSDL.
- `CancellationPage` đại diện cho màn hình hủy phòng trên giao diện, hỗ trợ khách hàng gửi thông tin tài khoản ngân hàng để hoàn tiền trực tiếp.
- `Supabase` lưu `rooms`, `bookings`, `reviews`, `review_invitations` và thực thi RPC đánh giá.

Các lời gọi trong các sơ đồ tuần tự `diagrams/seq-dat-phong.mmd` và `diagrams/seq-huy-phong.mmd` sử dụng đúng tên lớp và các phương thức đã được định nghĩa trên sơ đồ lớp.

TD-02: `DatPhongUseCase` nhận `adminOverrideCode`, chuẩn hóa số điện thoại, gọi `IDatPhongRepository.demDonMoTheoSoDienThoai(phone)` rồi kiểm hạn mức bằng `kiemTraTaoDonTheoHanMuc` trước khi lưu. `DatPhongRepository` loại hold `cho_thanh_toan` hết 15 phút chưa có biên nhận khỏi số đếm, chuyển mã duyệt tới CSDL. Lỗi đọc số đếm hoặc lỗi ghi được trả về, không mặc định cho phép. Hàm `laDonDangMo` chỉ xét trạng thái; repository và trigger xử lý thêm điều kiện thời gian/biên nhận. UI vẫn gọi REST trực tiếp qua `guest-booking-client.js`; trigger là điểm bảo vệ mọi đường ghi, gồm tạo mẫu, đổi số điện thoại và mở lại đơn kết thúc. Kiểm sớm ở Domain không thay thế khóa và đếm lại trong transaction CSDL.

## TD-07 — đồng bộ bản sao phòng

- `dongBoPhong` (`src/infra/dongBoPhong.js`) đọc API ngoài qua `apiPhongClient` rồi ghi cả ảnh chụp danh sách phòng vào `rooms` cùng `fetched_at` qua RPC `sync_rooms_snapshot`. API lỗi hoặc trả rỗng thì giữ nguyên bản sao. Chưa có lịch chạy (#131).
- `apiPhongClient` là bộ chuyển API phòng ngoài, chuẩn hóa và từ chối bản ghi thiếu id, tên, giá. `apiPhongGia` là bản giả theo tham số phiếu, dùng khi `API_PHONG_URL` trỏ tới nó.
- `boGioiHanGoi` giới hạn 60 lệnh/phút; bộ đếm chỉ dùng chung trong một tiến trình, không đặt trong trình duyệt.
- Bốn đơn vị này là module hàm của Node, không phải lớp; sơ đồ lớp dùng đúng tên module để truy được về mã.

## TD-13 — hoàn tác đơn đã hoàn tất

- `kiemTraHoanTac` (`src/domain/luat-hoan-tac.ts`) là hàm thuần kiểm vai trò quản lý, lý do, trạng thái `da_tra_phong`, khung 1–30 ngày và mốc hoàn tất. Test luật gọi hàm này; RPC `undo_completed_booking` kiểm lại cùng điều kiện và là điểm cưỡng chế.
- `undoRefundAmounts` (`src/domain/booking-refund-amounts.js`) trả khoản phải hoàn và thực hoàn của đơn `da_hoan_tac`; thực hoàn chỉ khác 0 khi đã `da_hoan_tien` và có mã giao dịch. `ManagerPortal`, `manager-operations.js` và `QuanLyRepository` dùng chung hàm này cho màn hình, doanh thu và CSV.
- `UndoSettings` và `UndoBookingActions` (`src/ui/components/UndoBookingActions.jsx`) là hai thành phần của `ManagerPortal`: đổi thời hạn hoàn tác, hoàn tác đơn, xác nhận thực hoàn. Cả hai gọi RPC qua `manager-repository.js` (`setUndoWindow`, `undoCompletedBooking`, `confirmUndoRefund`).
- `CancelRefundActions` (`src/ui/components/CancelRefundActions.jsx`, #221) là thành phần của `ManagerPortal` cho đơn `da_huy` đã tiếp nhận tài khoản hoàn: quản lý nhập mã giao dịch, `save` gọi `confirmCancelRefund` trong `manager-repository.js`, tức RPC `confirm_booking_cancel_refund`.
