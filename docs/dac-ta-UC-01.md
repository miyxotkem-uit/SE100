# Đặc tả use case — UC-01 Đặt phòng và thanh toán cọc

Phụ trách: N02-C

| | |
|---|---|
| **Tác nhân chính** | Khách hàng |
| **Tác nhân phụ** | Cổng thanh toán trực tuyến (VNPAY / Ngân hàng) |
| **Điều kiện trước** | Khách hàng đã truy cập hệ thống và chọn khoảng ngày lưu trú cùng số lượng khách. |
| **Điều kiện sau (thành công)** | Đơn đặt phòng được tạo ở trạng thái đã xác nhận ("da_dat"), lịch phòng được khóa (chống Overbooking), tiền cọc được ghi nhận. |
| **Truy vết** | FR-01, FR-02, FR-03, BR-02, BR-03, BR-04 |

## Luồng chính

| Bước | Tác nhân làm | Hệ thống đáp |
|---|---|---|
| 1 | Khách hàng chọn ngày nhận phòng, ngày trả phòng và số khách, bấm "Tìm kiếm". | Kiểm tra tính hợp lệ của ngày, lọc danh sách phòng còn trống không trùng lịch (BR-04) và thỏa sức chứa (BR-03). Hiển thị danh sách kết quả. |
| 2 | Khách hàng chọn một phòng muốn đặt và nhấn "Đặt ngay". | Tự động giữ phòng tạm thời trong 15 phút (BR-02), chuyển sang màn hình điền thông tin người đặt. |
| 3 | Khách hàng nhập họ tên, số điện thoại, email và chọn phương thức thanh toán cọc. | Kiểm tra định dạng thông tin liên lạc hợp lệ, hiển thị chi tiết số tiền cọc cần thanh toán và mã QR / thông tin cổng thanh toán. |
| 4 | Khách hàng thực hiện thanh toán cọc trực tuyến. | Nhận tín hiệu thanh toán thành công, lưu đơn đặt phòng vào cơ sở dữ liệu với trạng thái "da_dat", cập nhật lịch phòng, hiển thị thông báo thành công và mã đơn đặt phòng. |

## Luồng thay thế

**1a. Không có phòng nào khả dụng theo tiêu chí tìm kiếm:**
- 1a.1. Hệ thống hiển thị thông báo: "Không tìm thấy phòng phù hợp cho khoảng ngày đã chọn. Vui lòng chọn ngày khác."
- 1a.2. Quay về bước 1 để khách hàng điều chỉnh lại ngày hoặc số khách.

**3a. Khách hàng muốn thay đổi phòng trước khi thanh toán:**
- 3a.1. Khách hàng nhấn "Chọn lại phòng".
- 3a.2. Hệ thống giải phóng lượt giữ phòng tạm thời và quay về bước 1.

## Luồng lỗi

**3e. Định dạng số điện thoại hoặc email không hợp lệ:**
- 3e.1. Hệ thống báo: "Số điện thoại phải từ 10-11 chữ số và bắt đầu bằng số 0. Vui lòng kiểm tra lại."
- 3e.2. Khách hàng chỉnh sửa thông tin tại bước 3.

**4e. Hết thời gian giữ phòng (15 phút) mà khách chưa hoàn tất thanh toán cọc:**
- 4e.1. Hệ thống thông báo: "Thời gian giữ phòng (15 phút) đã hết hạn. Đơn đặt phòng đã tự động bị hủy để nhả lịch cho khách hàng khác."
- 4e.2. Kết thúc use case, điều kiện sau **không** đạt (Áp dụng BR-02).

**4f. Phòng bị xung đột lịch trong lúc xử lý:**
- 4f.1. Hệ thống phát hiện xung đột và báo: "Phòng này vừa được khách hàng khác hoàn tất thanh toán trước. Vui lòng chọn phòng khác."
- 4f.2. Kết thúc use case, điều kiện sau **không** đạt (Áp dụng BR-04).

## Ràng buộc liên quan

- BR-02: Giữ phòng chờ thanh toán trong vòng 15 phút. Bảo vệ tại bước 2 và bước 4.
- BR-03: Kiểm tra sức chứa tối đa và tính phụ thu. Bảo vệ tại bước 1.
- BR-04: Chống trùng lịch (Overbooking). Bảo vệ tại bước 1 và bước 4.
