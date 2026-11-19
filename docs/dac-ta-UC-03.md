# Đặc tả use case — UC-03 Xác nhận nhận phòng và cấp mã khóa cửa

Phụ trách: N02-A

| | |
|---|---|
| **Tác nhân chính** | Nhân viên lễ tân |
| **Tác nhân phụ** | Khách hàng, Hệ thống khóa thông minh (Smart Lock) |
| **Điều kiện trước** | Đơn đặt phòng đang ở trạng thái xác nhận ("da_dat") và khách hàng đã đến homestay hoặc đã đến khung giờ check-in hợp lệ. |
| **Điều kiện sau (thành công)** | Trạng thái đơn được chuyển thành "da_nhan_phong", thông tin căn cước công dân (CCCD) của khách được lưu trữ, mã khóa cửa được kích hoạt và gửi đến khách hàng. |
| **Truy vết** | FR-09, FR-12, BR-03 |

## Luồng chính

| Bước | Tác nhân làm | Hệ thống đáp |
|---|---|---|
| 1 | Nhân viên lễ tân tra cứu mã đơn đặt phòng của khách hoặc tìm theo số điện thoại khách hàng. | Hiển thị thông tin chi tiết đơn đặt phòng, phòng đã đặt, số lượng khách đăng ký và trạng thái thanh toán. |
| 2 | Nhân viên kiểm tra và nhập thông tin giấy tờ tùy thân (CCCD / Hộ chiếu) của khách, kiểm tra số người thực tế. | Kiểm tra tính hợp lệ của số CCCD/Hộ chiếu. Nếu có khách phát sinh vượt tiêu chuẩn nhưng trong giới hạn tối đa, hệ thống tự động tính thêm phụ thu theo BR-03. |
| 3 | Nhân viên bấm "Xác nhận nhận phòng". | Cập nhật trạng thái đơn thành "da_nhan_phong", ghi nhận giờ nhận phòng thực tế, tạo mã mở cửa Smart Lock và tự động gửi tin nhắn/email thông báo mã khóa cho khách. |

## Luồng thay thế

**2a. Khách hàng đến sớm hơn giờ check-in quy định (trước 14:00, UTC+07:00):**
- 2a.1. Hệ thống tính phí phụ thu nhận phòng sớm (lễ tân chọn 30% hoặc 50% tiền phòng) theo BR-03. Đơn trả đủ 100% đã chọn `nhan_som` được miễn phụ thu nhận từ 13:00 ngày nhận; `tra_muon` không miễn phụ thu nhận sớm. Đúng 14:00 không phụ thu.
- 2a.2. Nhân viên lễ tân thu phí bổ sung, sau đó tiếp tục bước 3.

**3a. Hệ thống khóa thông minh gặp sự cố kết nối:**
- 3a.1. Hệ thống hiển thị cảnh báo không thể gửi mã tự động qua khóa thông minh.
- 3a.2. Lễ tân chuyển sang hình thức bàn giao chìa khóa vật lý thủ công cho khách và hoàn tất xác nhận nhận phòng.

## Luồng lỗi

**1e. Không tìm thấy mã đơn đặt phòng hoặc đơn đã bị hủy trước đó:**
- 1e.1. Hệ thống thông báo lỗi: "Mã đơn đặt phòng không tồn tại hoặc đơn đã bị hủy."
- 1e.2. Kết thúc use case, điều kiện sau **không** đạt.

**2e. Số lượng khách thực tế vượt quá sức chứa tối đa của phòng:**
- 2e.1. Hệ thống từ chối và báo lỗi: "Số lượng khách thực tế vượt quá sức chứa tối đa cho phép của phòng (vi phạm BR-03). Vui lòng đổi phòng hoặc đặt thêm phòng mới."
- 2e.2. Khóa xác nhận nhận phòng. Kết thúc use case, điều kiện sau **không** đạt.

## Giờ nhận/trả và quyền lợi trả đủ

- Chuẩn nhận 14:00, trả 12:00, giờ Việt Nam (UTC+07:00). BR-03 thu nhận trước 14:00, trả sau 12:00; đúng các mốc này không phụ thu.
- Khi trả phòng: lễ tân chọn phụ thu 30% hoặc 50% nếu trả trễ. Đơn trả đủ 100% đã chọn `tra_muon` được miễn phụ thu trả đến 13:00 ngày trả; `nhan_som` không miễn phụ thu trả trễ. Ngoài mốc quyền lợi tương ứng vẫn phụ thu.
- Trả đủ 100% chọn một quyền lợi tại bước thanh toán: nhận 13:00 hoặc trả 13:00; cọc 30% không có quyền lợi. Lễ tân đối chiếu trường benefit.
- Mốc hủy và hoàn cọc luôn là 14:00, không đổi theo quyền lợi. Đã nhận phòng thực tế thì không được hủy dù chưa tới 14:00.
- Sau 18:00 chỉ đơn cọc 30% chưa nhận phòng chuyển no_show. Trả đủ giữ đến checkout; nếu không đến, kết thúc thành da_tra_phong khi đến giờ checkout, không tạo actual_check_in giả.

## Ràng buộc liên quan

- BR-03: Phụ thu phí khi vượt khách tiêu chuẩn hoặc nhận phòng sớm. Bảo vệ tại bước 2.
