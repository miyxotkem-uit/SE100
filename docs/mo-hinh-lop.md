# Mô hình lớp triển khai

Sơ đồ lớp trong `diagrams/class.mmd` phản ánh các thành phần xử lý nghiệp vụ hiện có trong hệ thống:

- `DatPhongUseCase` điều phối tìm phòng, tạo đơn đặt phòng, ghi nhận thanh toán và duyệt cọc.
- `LuatDatPhongService` kiểm tra ngày nhận/trả, sức chứa, thời hạn giữ phòng và trùng lịch.
- Module hàm thuần `luat-han-muc-don.ts` chuẩn hóa số điện thoại và cung cấp `kiemTraTaoDonTheoHanMuc(soDienThoai, soDonMo, adminOverrideCode?)`. Khi đã có ít nhất 3 đơn mở, hàm yêu cầu mã không rỗng và trả mã đã cắt khoảng trắng; CSDL sẽ xác minh, tiêu mã và lưu dấu duyệt.
- `IPhongRepository` và `IDatPhongRepository` là các interface mô tả các thao tác dữ liệu mà tầng use case cần.
- `PhongRepository` đọc danh sách và chi tiết phòng từ cơ sở dữ liệu.
- `DatPhongRepository` đọc, lưu, cập nhật trạng thái và xóa đơn đặt phòng.
- `LuatDatPhongModule` đăng ký các service và provider của NestJS.
- `HuyPhongUseCase` điều phối quy trình tra cứu, tính toán tỷ lệ hoàn tiền và hủy đơn đặt phòng.
- `LuatHuyPhongService` kiểm tra điều kiện được phép hủy, tính tỷ lệ hoàn cọc và xác thực thông tin tài khoản hoàn tiền.
- `IHuyPhongRepository` là interface thao tác dữ liệu cho các nghiệp vụ hủy đơn.
- `HuyPhongRepository` hiện thực các thao tác đọc và cập nhật dữ liệu hủy đơn vào CSDL.
- `CancellationPage` đại diện cho màn hình hủy phòng trên giao diện, hỗ trợ khách hàng gửi thông tin tài khoản ngân hàng để hoàn tiền trực tiếp.
- `Supabase` là dịch vụ cơ sở dữ liệu lưu trữ các bảng `rooms`, `bookings`.

Các lời gọi trong các sơ đồ tuần tự `diagrams/seq-dat-phong.mmd` và `diagrams/seq-huy-phong.mmd` sử dụng đúng tên lớp và các phương thức đã được định nghĩa trên sơ đồ lớp.

TD-02 hiện chỉ có luật thuần trên nhánh `ph2-luat-TD-02`. `DatPhongUseCase` chưa nhận `adminOverrideCode`, còn `IDatPhongRepository` và `DatPhongRepository` chưa có `demDonMoTheoSoDienThoai(phone)`. Hàm `laDonDangMo` chỉ xét trạng thái; việc loại đơn `cho_thanh_toan` đã hết 15 phút khi đếm cần được triển khai cùng điều kiện ở repository và trigger trong nhánh ghép.
