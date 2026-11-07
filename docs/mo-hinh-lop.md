# Mô hình lớp triển khai

Sơ đồ lớp trong `diagrams/class.mmd` phản ánh các thành phần xử lý nghiệp vụ hiện có trong hệ thống:

- `DatPhongUseCase` điều phối tìm phòng, tạo đơn đặt phòng, ghi nhận thanh toán và duyệt cọc.
- `LuatDatPhongService` kiểm tra ngày nhận/trả, sức chứa, thời hạn giữ phòng và trùng lịch.
- `IPhongRepository` và `IDatPhongRepository` là các interface mô tả các thao tác dữ liệu mà tầng use case cần.
- `PhongRepository` đọc danh sách và chi tiết phòng từ cơ sở dữ liệu.
- `DatPhongRepository` đọc, lưu, cập nhật trạng thái và xóa đơn đặt phòng.
- `LuatDatPhongModule` đăng ký các service và provider của NestJS.
- `HuyPhongUseCase` điều phối quy trình tra cứu, tính toán tỷ lệ hoàn tiền và hủy đơn đặt phòng.
- `LuatHuyPhongService` kiểm tra điều kiện được phép hủy, tính tỷ lệ hoàn cọc và xác thực thông tin tài khoản hoàn tiền.
- `LuatDanhGiaService` kiểm tra đơn đã hoàn thành và chưa được đánh giá, chuẩn hóa số sao cùng bình luận theo FR-06, rồi tính số lượng, điểm trung bình và phân bố sao từ danh sách đánh giá.
- `IHuyPhongRepository` là interface thao tác dữ liệu cho các nghiệp vụ hủy đơn.
- `HuyPhongRepository` hiện thực các thao tác đọc và cập nhật dữ liệu hủy đơn vào CSDL.
- `CancellationPage` đại diện cho màn hình hủy phòng trên giao diện, hỗ trợ khách hàng gửi thông tin tài khoản ngân hàng để hoàn tiền trực tiếp.
- `Supabase` là dịch vụ cơ sở dữ liệu lưu trữ các bảng `rooms`, `bookings`.

Các lời gọi trong các sơ đồ tuần tự `diagrams/seq-dat-phong.mmd` và `diagrams/seq-huy-phong.mmd` sử dụng đúng tên lớp và các phương thức đã được định nghĩa trên sơ đồ lớp.
