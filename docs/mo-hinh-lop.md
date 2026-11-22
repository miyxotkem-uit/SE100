# Mô hình lớp triển khai

Sơ đồ lớp trong `diagrams/class.mmd` phản ánh các thành phần xử lý nghiệp vụ hiện có trong hệ thống:

- `DatPhongUseCase` điều phối tìm phòng, tạo đơn đặt phòng, ghi nhận thanh toán và duyệt cọc.
- `bookings` là bản ghi đơn có `room_id` cho phòng chính và `room_ids` cho tổ hợp phòng; `room_id` hiện là khóa ngoại có thể rỗng tới `rooms.id`, còn các phần tử `room_ids` chưa có khóa ngoại SQL riêng.
- `rooms` là bản ghi danh mục phòng với mã, tên, giá, sức chứa tiêu chuẩn (`standard_guests`), sức chứa tối đa (`max_guests`) và trạng thái hoạt động; bảng `rooms` của Supabase là bản sao chỉ đọc của hệ thống phòng ngoài (TD-07), `fetched_at` ghi lần đồng bộ thành công gần nhất.
- `LuatDatPhongService` kiểm tra ngày nhận/trả, sức chứa, thời hạn giữ phòng và trùng lịch.
- `LuatHanMucDonTD02` trên sơ đồ là module hàm thuần `luat-han-muc-don.ts`, chuẩn hóa số điện thoại và cung cấp `kiemTraTaoDonTheoHanMuc(soDienThoai, soDonMo, adminOverrideCode?)`. Khi đã có ít nhất 3 đơn mở, hàm yêu cầu mã không rỗng và trả mã đã cắt khoảng trắng; CSDL xác minh, tiêu mã và lưu dấu duyệt trong giao dịch ghi đơn.
- `IPhongRepository` và `IDatPhongRepository` là các interface mô tả các thao tác dữ liệu mà tầng use case cần.
- `PhongRepository` đọc danh sách và chi tiết phòng từ cơ sở dữ liệu.
- `DatPhongRepository` đọc, lưu, cập nhật trạng thái và xóa đơn đặt phòng.
- `LuatDatPhongModule` đăng ký các service và provider của NestJS.
- `HuyPhongUseCase` điều phối quy trình tra cứu, tính toán tỷ lệ hoàn tiền và hủy đơn đặt phòng.
- `LuatHuyPhongService` kiểm tra điều kiện được phép hủy, tính tỷ lệ hoàn cọc và xác thực thông tin tài khoản hoàn tiền.
- `LuatDanhGiaService` kiểm tra đơn đã hoàn thành và chưa được đánh giá, chuẩn hóa số sao cùng bình luận theo FR-06, rồi tính số lượng, điểm trung bình và phân bố sao từ danh sách đánh giá.
- `ReviewOperations` điều phối trang đánh giá, danh sách phòng và cổng nhân viên qua `LuatDanhGiaService` và `ReviewRpcAdapter`. Adapter gọi RPC Supabase; luật phía trình duyệt chỉ kiểm tra sớm, còn RPC xác minh lời mời và chặn ghi trùng.
- `DanhGiaRepository` ở Node cũng gọi RPC đã bảo vệ, không ghi trực tiếp vào bảng `reviews`.
- `RoomReviews` hiển thị điểm và nhận xét thật của phòng chính trên thẻ kết quả và hộp chi tiết.
- `ReviewPage` là giao diện để khách xem lời mời và gửi số sao, bình luận cho đơn đã trả phòng.
- `StaffPortal` là cổng nhân viên hỗ trợ tạo và xem trước liên kết mời khách đánh giá.
- `IHuyPhongRepository` là interface thao tác dữ liệu cho các nghiệp vụ hủy đơn.
- `HuyPhongRepository` hiện thực các thao tác đọc và cập nhật dữ liệu hủy đơn vào CSDL.
- `CancellationPage` đại diện cho màn hình hủy phòng trên giao diện, hỗ trợ khách hàng gửi thông tin tài khoản ngân hàng để hoàn tiền trực tiếp.
- `Supabase` lưu `rooms`, `bookings`, `reviews`, `review_invitations` và thực thi RPC đánh giá.

Các lời gọi trong các sơ đồ tuần tự `diagrams/seq-dat-phong.mmd` và `diagrams/seq-huy-phong.mmd` sử dụng đúng tên lớp và các phương thức đã được định nghĩa trên sơ đồ lớp.

TD-02: `DatPhongUseCase` nhận `adminOverrideCode`, chuẩn hóa số điện thoại, gọi `IDatPhongRepository.demDonMoTheoSoDienThoai(phone)` rồi kiểm hạn mức bằng `LuatHanMucDonTD02` trước khi lưu. `DatPhongRepository` loại hold `cho_thanh_toan` hết 15 phút chưa có biên nhận khỏi số đếm, chuyển mã duyệt tới CSDL. Lỗi đọc số đếm hoặc lỗi ghi được trả về, không mặc định cho phép. Hàm `laDonDangMo` chỉ xét trạng thái; repository và trigger xử lý thêm điều kiện thời gian/biên nhận. UI vẫn gọi REST trực tiếp qua `guest-booking-client.js`; trigger là điểm bảo vệ mọi đường ghi, gồm tạo mẫu, đổi số điện thoại và mở lại đơn kết thúc. Kiểm sớm ở Domain không thay thế khóa và đếm lại trong transaction CSDL.

## TD-07 — đồng bộ bản sao phòng

- `dongBoPhong` (`src/infra/dongBoPhong.js`) đọc API ngoài qua `apiPhongClient` rồi ghi cả ảnh chụp danh sách phòng vào `rooms` cùng `fetched_at` qua RPC `sync_rooms_snapshot`. API lỗi hoặc trả rỗng thì giữ nguyên bản sao. Chưa có lịch chạy (#131).
- `apiPhongClient` là bộ chuyển API phòng ngoài, chuẩn hóa và từ chối bản ghi thiếu id, tên, giá. `apiPhongGia` là bản giả theo tham số phiếu, dùng khi `API_PHONG_URL` trỏ tới nó.
- `boGioiHanGoi` giới hạn 60 lệnh/phút; bộ đếm chỉ dùng chung trong một tiến trình, không đặt trong trình duyệt.
- Bốn đơn vị này là module hàm của Node, không phải lớp; sơ đồ lớp dùng đúng tên module để truy được về mã.
