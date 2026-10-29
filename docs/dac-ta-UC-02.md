# Đặc tả use case — UC-02 Hủy phòng và nhận hoàn cọc

Phụ trách: N02-B

| | |
|---|---|
| **Tác nhân chính** | Khách hàng |
| **Tác nhân phụ** | Hệ thống Ngân hàng / Cổng hoàn tiền |
| **Điều kiện trước** | Đơn đặt phòng đang ở trạng thái xác nhận ("da_dat") và chưa tới ngày nhận phòng. |
| **Điều kiện sau (thành công)** | Đơn chuyển sang trạng thái "da_huy", số tiền cọc được tính tỷ lệ hoàn tự động theo BR-01, thông tin tài khoản nhận tiền hoàn được lưu lại và lịch phòng được mở lại cho khách khác. |
| **Truy vết** | FR-05, BR-01 |

## Luồng chính

| Bước | Tác nhân làm | Hệ thống đáp |
|---|---|---|
| 1 | Khách hàng mở trang tra cứu đơn đặt phòng bằng mã đơn, chọn mục "Hủy phòng". | Kiểm tra trạng thái đơn. Áp dụng quy tắc BR-01 tính toán tỷ lệ hoàn cọc (100%, 50% hoặc 0%) dựa trên khoảng thời gian còn lại đến giờ check-in. Hiển thị bảng tóm tắt chi phí và số tiền cọc được hoàn dự kiến. |
| 2 | Khách hàng đọc chính sách hoàn tiền, chọn lý do hủy và bấm "Xác nhận hủy phòng". | Cập nhật trạng thái đơn thành "da_huy", giải phóng lịch phòng. Chuyển sang màn hình cung cấp tài khoản ngân hàng để nhận tiền hoàn. |
| 3 | Khách hàng nhập tên ngân hàng, số tài khoản và họ tên chủ tài khoản thụ hưởng, nhấn "Gửi thông tin nhận tiền". | Kiểm tra tài khoản hợp lệ và tiền hoàn dương. Chỉ cập nhật đơn đã hủy, chưa nhận tài khoản; CSDL ghi `refund_status = 'da_tiep_nhan_tai_khoan'` và thời điểm tiếp nhận. Chỉ sau khi CSDL xác nhận đúng một đơn được cập nhật mới hiển thị màn hình tiếp nhận. |

## Luồng thay thế

**2a. Khách hàng đổi ý không muốn hủy phòng:**
- 2a.1. Khách hàng nhấn nút "Quay lại chi tiết đơn đặt phòng".
- 2a.2. Hệ thống giữ nguyên trạng thái đơn là "da_dat", kết thúc use case mà không có thay đổi nào.

**3a. Khách hàng chưa muốn nhập tài khoản hoàn tiền ngay:**
- 3a.1. Khách hàng bấm "Để sau" hoặc đóng trình duyệt.
- 3a.2. Hệ thống vẫn lưu trạng thái đơn đã hủy ("da_huy") và cho phép khách hàng tra cứu lại mã đơn để bổ sung số tài khoản nhận tiền hoàn sau.

## Luồng lỗi

**1e. Đơn đặt phòng đã qua giờ check-in hoặc ở trạng thái đã nhận phòng:**
- 1e.1. Hệ thống hiển thị thông báo lỗi: "Đơn đặt phòng đã ở trạng thái nhận phòng hoặc đã quá hạn, không thể thực hiện hủy phòng trực tuyến."
- 1e.2. Khóa chức năng hủy. Kết thúc use case, điều kiện sau **không** đạt.

**3e. Thông tin tài khoản ngân hàng không hợp lệ hoặc thiếu thông tin:**
- 3e.1. Hệ thống báo lỗi: "Vui lòng nhập đầy đủ tên ngân hàng, số tài khoản và họ tên chủ tài khoản hợp lệ."
- 3e.2. Khách hàng nhập lại thông tin tại bước 3.

**3f. Gửi lại tài khoản hoặc lưu thất bại:**
- 3f.1. Nếu đơn đã có bất kỳ thông tin tài khoản hoặc thời điểm tiếp nhận nào, lần gửi tiếp theo, dù cùng hay khác tài khoản, bị từ chối; tài khoản đã lưu không đổi.
- 3f.2. Nếu CSDL báo lỗi hoặc không cập nhật đúng một đơn, hiển thị lỗi tại form, không chuyển sang màn hình đã tiếp nhận. Khách hàng tải lại để xem trạng thái thực tế trước khi thử tiếp.

## Ràng buộc liên quan

- BR-01: Chính sách hủy và hoàn cọc:
  + Hủy trước ≥ 72 giờ (3 ngày) trước giờ nhận phòng: hoàn 100% tiền cọc.
  + Hủy từ 24 giờ đến 72 giờ trước giờ nhận phòng: hoàn 50% tiền cọc.
  + Hủy trong vòng < 24 giờ trước giờ nhận phòng hoặc vắng mặt (No-show): hoàn 0% tiền cọc.
  + Bảo vệ tại bước 1 và bước 2.
