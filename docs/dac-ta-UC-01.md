# Đặc tả use case — UC-01 Đặt phòng và thanh toán cọc

Phụ trách: N02-C

| | |
|---|---|
| **Tác nhân chính** | Khách hàng |
| **Tác nhân phụ** | VNPAY / Ngân hàng, Chủ / Quản lý |
| **Điều kiện trước** | Khách đã chọn ngày lưu trú và số khách. |
| **Điều kiện sau** | VNPAY thành công hoặc chủ duyệt: da_dat. Tiếp nhận biên nhận: cho_duyet_coc, đã đặt và giữ lịch nhưng chưa duyệt. |
| **Truy vết** | FR-01, FR-02, FR-03, FR-08, FR-15, BR-02, BR-03, BR-04, TD-02 đợt 1, ADR-0002, #82, TD-07 đợt 2, ADR-0003, #117 |

## Luồng chính

| Bước | Tác nhân làm | Hệ thống đáp |
|---|---|---|
| 1 | Chọn ngày và số khách, tìm phòng. | Lọc theo sức chứa và lịch còn trống. |
| 2 | Chọn phòng, mở form thông tin. | Chưa giữ phòng. |
| 3 | Điền đủ họ tên, SĐT, email, mã duyệt nếu được cấp và bấm đặt. | Kiểm tra dữ liệu, sức chứa, lịch và hạn mức TD-02 theo SĐT chuẩn hóa; tạo đơn cho_thanh_toan thành công rồi giữ 15 phút từ thời điểm tạo. |
| 4 | Chọn phương thức, cọc 30% hoặc trả 100%. | Trả đủ được chọn một quyền lợi (radio tại bước thanh toán): nhận 13:00 hoặc trả 13:00. Cọc 30% không có quyền lợi. |
| 5 | Thanh toán VNPAY. | Tín hiệu thành công trong hạn giữ → da_dat, ghi số tiền đã trả, giữ lịch chính thức. |

## Luồng thay thế

- **5a. Chuyển khoản (#129):** khách tải biên nhận lên Storage riêng tư trong hạn. Đơn chuyển `cho_duyet_coc` sau khi lưu được đường dẫn tệp, tiếp tục chiếm lịch và giữ `deposit_paid = 0`. Nhân viên và quản lý mở được tệp theo quyền. Chỉ quản lý duyệt và ghi số tiền đã đối chiếu (30% hoặc 100% tổng đơn) để chuyển `da_dat`. Từ chối biên nhận thì đơn chuyển `da_huy`, ghi lý do, nhả lịch và không hoàn tiền chưa xác minh.
- **2a. Chọn lại phòng trước tạo đơn:** quay về tìm kiếm, chưa có lượt giữ cần giải phóng.
- **3a. Hủy đơn chờ thanh toán trước 14:00 ngày nhận:** da_huy, nhả lịch, không phát sinh hoàn vì chưa trả tiền.
- **3b. Duyệt vượt TD-02:** quản lý có `app_metadata.role=manager` cấp mã qua `issue_booking_override(p_guest_phone, p_reason)` cho đúng SĐT, lý do phải có nội dung. Khách nhập mã khi tạo đơn; nếu đã có ít nhất 3 đơn mở thì CSDL xác minh và tiêu mã để thêm đúng một đơn, lưu người duyệt, lý do, thời điểm. Mã không được coi là hợp lệ chỉ vì Domain/UI chấp nhận; không gửi lại mã khi cập nhật thanh toán.

## Luồng lỗi

- Thiếu thông tin, SĐT không phải 10–11 chữ số bắt đầu bằng 0 hoặc email sai: báo lỗi, không tạo đơn giữ phòng.
- Xung đột lịch hoặc vượt sức chứa khi xác nhận: từ chối, chọn lại phòng.
- Đủ 15 phút chưa thanh toán hoặc gửi biên nhận: da_huy, nhả lịch. Đúng 15 phút đã hết hạn.
- Thanh toán thất bại: vẫn cho_thanh_toan trong hạn, thử lại không gia hạn.
- Tải biên nhận thất bại: báo lỗi, đơn vẫn `cho_thanh_toan` trong hạn và khách có thể gửi lại.
- TD-07, bản sao phòng trống hoặc phòng thiếu `fetched_at`: báo "Không tải được dữ liệu phòng", không giữ phòng, không tạo đơn.
- TD-07, bản sao phòng cũ hơn 1 giờ: vẫn cho xem phòng kèm cảnh báo tuổi dữ liệu, nhưng chặn giữ phòng và tạo đơn mới ("Dữ liệu phòng đã cũ hơn 1 giờ, chưa thể xác nhận đơn"). Ngoại lệ: khách đang có lượt giữ còn hạn với đúng phòng và ngày đó thì tiếp tục được; đổi phòng hoặc ngày thì phải có dữ liệu không quá 1 giờ (#136, PR #152).
- TD-02: đã có 3 đơn mở mà thiếu mã → thông báo giới hạn tối đa 3, không tạo đơn thứ 4. Mã sai/đã dùng/sai SĐT → `TD02_INVALID_CODE`, không ghi đơn và giữ dữ liệu form để sửa. Lỗi đọc số đếm hoặc ghi CSDL không được báo thành công.

## Ràng buộc liên quan

- DatPhongUseCase điều phối; LuatDatPhongService bảo vệ lịch, sức chứa và giá.
- BR-04: cho_thanh_toan còn hạn, cho_duyet_coc, da_dat và da_nhan_phong đều chiếm lịch.
- TD-02: `chuanHoaSoDienThoai` và `kiemTraTaoDonTheoHanMuc` (`luat-han-muc-don.ts`) chịu trách nhiệm kiểm sớm luật trên tập đơn, tách với luật của từng đơn. Use Case đọc số đếm từ repository; trạng thái `da_tra_phong`, `da_huy`, `no_show` không tính, hold hết 15 phút chưa có biên nhận được dọn khi ghi đơn. Trigger khóa theo SĐT, đếm lại và tiêu mã cùng giao dịch để bảo vệ cả REST trực tiếp và các đường tạo mẫu; mở lại đơn/đổi SĐT cũng bị kiểm. Có mã chỉ cho một lượt, không miễn hạn mức cho các lần sau.
- Chính sách chi tiết: docs/chinh-sach-dat-phong.md. Mốc hủy cố định 14:00 ngày nhận.
