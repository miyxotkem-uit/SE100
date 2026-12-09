# Đặc tả use case — UC-10 Báo cáo doanh thu và lấp đầy theo kỳ

Phụ trách: N02-B · Chốt ngày 09/12/2026 theo quyết định người điều khiển (#222).

| | |
|---|---|
| **Tác nhân chính** | Chủ / Quản lý |
| **Tác nhân phụ** | Supabase cung cấp dữ liệu đơn và bản sao phòng |
| **Điều kiện trước** | Quản lý đã đăng nhập; danh sách đơn và bản sao phòng đọc qua quyền quản lý hiện hành. |
| **Điều kiện sau (thành công)** | Kỳ đã áp dụng hiện rõ; thẻ, bảng, số đơn và CSV cùng kỳ; lấp đầy đúng đêm giao kỳ. Không ghi CSDL. |
| **Truy vết** | FR-10, #222; luật no_show #160 và thu/hoàn TD-13 giữ nguyên. |

## Luồng chính

| Bước | Tác nhân làm | Hệ thống đáp |
|---|---|---|
| 1 | Mở tab báo cáo | Mặc định từ ngày đầu đến ngày cuối tháng hiện tại theo UTC+07:00. |
| 2 | Nhập ngày A, B và bấm Áp dụng | Kiểm ngày, tính cả A/B, đổi nội bộ sang [A, B+1). A=B là một ngày. |
| 3 | Xem doanh thu và chi tiết | Chọn đơn có check_in trong kỳ, tính toàn bộ tiền; thẻ, bảng, số đơn và CSV cùng tập đơn. Đơn lỗi tiền hiện ở danh sách cần đối chiếu, không cộng tổng/CSV. |
| 4 | Xem tỷ lệ lấp đầy | Lấy mọi đơn giao kỳ da_dat, da_nhan_phong, da_tra_phong kể cả đơn nhận trước A; chỉ tính đêm trong kỳ, không tính ngày checkout. Mỗi phòng-đêm duy nhất kể cả combo, chỉ phòng đang mở bán. |
| 5 | Bấm một trong hai nút CSV | Giữ cột cũ, xuất đúng dữ liệu doanh thu đã áp dụng, tên tệp chứa A/B. |
| 6 | Tải lại dữ liệu hoặc đổi tab | Giữ kỳ đã áp dụng; tổng quan và tab nghiệp vụ giữ cách tính hiện hành. |

## Luồng thay thế

**3a. Kỳ không có đơn doanh thu.**
- 3a.1. Hiển thị doanh thu 0, bảng rỗng; vẫn tính lấp đầy từ đêm giao kỳ.
- 3a.2. Khi xuất CSV, giữ thông báo không có dữ liệu hiện hành. Tiếp tục bước 4.

**4a. Không có phòng đang mở bán.**
- 4a.1. Hiển thị 0% và giải thích 0 đêm-phòng khả dụng. Tiếp tục bước 5.

## Luồng lỗi

**2e. Thiếu/ngày không tồn tại hoặc A>B.**
- 2e.1. Báo lỗi tại bộ chọn, giữ kết quả và nhãn kỳ cũ; không tính lại.
- 2e.2. Quay về bước 2; điều kiện sau cho kỳ nháp chưa đạt.

**4e. Dữ liệu đơn dùng tính lấp đầy không hợp lệ.**
- 4e.1. Chỉ đưa đơn giao kỳ vào core; đơn lỗi ngày ngoài khoảng không chặn lấp đầy. Đơn giao kỳ vẫn bị core kiểm, không tự sửa hay bỏ qua lỗi.
- 4e.2. Nếu tính kỳ nháp thất bại, báo lỗi dữ liệu riêng ngoài form, giữ kỳ/kết quả đã áp dụng. Quay về bước 2 hoặc đối soát dữ liệu; không coi lỗi này là lỗi nhập ngày.

## Ràng buộc liên quan

- FR-10: doanh thu theo ngày nhận, không phải dòng tiền theo ngày thanh toán; không phân bổ tiền theo đêm. Giữ no_show, thu gốc, phải hoàn, thực hoàn, thu ròng theo luật hiện hành tại bước 3.
- Số đơn chờ thanh toán cọc bao gồm cho_thanh_toan và cho_duyet_coc, thống nhất với tổng tiền chờ tại bước 3.
- Lấp đầy ở bước 4 không tính giữ chỗ/chờ duyệt/hủy/no_show/hoàn tác. Mẫu số = số phòng đang mở bán lúc tính × số ngày kỳ; không dựng lịch sử mở bán.
- Kỳ nháp tách kỳ áp dụng. Không đổi RPC/migration/đường báo cáo Node hoặc thẻ goi-6; không ghi CSDL trong use case.
