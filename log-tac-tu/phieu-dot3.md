# Log phiên tạo phiếu thay đổi — Đợt 3 · N02

- Người điều khiển: N02-A
- Người review dự kiến: N02-C
- Công cụ agent: Codex
- Thời điểm: 2026-11-20, từ khoảng 11:34 đến 11:37:10 (UTC+07:00)
- Nhánh: `codex/phieu-thay-doi-dot3`
- Commit kho: `bae4a8c20e6278650f32fdc8caad9d5286e68fda`
- `git status --short --branch` trước khi sinh: `## codex/phieu-thay-doi-dot3...origin/main`, worktree sạch. Checkout đang làm việc trước đó có tệp chưa theo dõi, được giữ riêng.

## Tóm tắt phiên

### 1. Đầu vào và các nguồn đã đọc

Yêu cầu điều khiển: chạy Agent 1 cho nhóm N02, đợt 3, mã 6X38. Người điều khiển xác nhận N02-A, reviewer N02-C. Nhóm yêu cầu đưa phiếu và log qua PR, mở Issue TD-13, lập ADR rồi hiện thực theo quy trình.

Đọc `.se100/README.md`, `.se100/01_mo_phong_thay_doi.md`, mục TD-13 trong `.se100/01a_danh_muc_phieu.md`, `AGENTS.md`, `README.md`, `docs/yeu-cau.md`, `docs/dac-ta-UC-01.md`, `docs/dac-ta-UC-03.md`, `docs/du-lieu.md`, `diagrams/use-case.mmd`, `diagrams/state.mmd`, `diagrams/class.mmd`, `adr/0000-mau-xu-ly-phieu.md`, log đợt 1–2, `package.json`, các tệp `.env.example`, các đường checkout/đơn quá hạn/đánh giá/báo cáo trong `src/` theo mục 3. Đọc mẫu Issue và danh sách Issue có nhãn `phieu-thay-doi` cùng các PR gần nhất để lấy bối cảnh. Issue và PR không tham gia băm hoặc lập hồ sơ.

### 2. Mã phiếu và giá trị trung gian

- g = 2. Cụm = floor((2 − 1) / 5) + 1 = 1. Vị trí = ((2 − 1) mod 5) + 1 = 2. Ô đợt 3, vị trí 2 là TD-13.
- K = `N02-6X38`. S = 78 + 48 + 50 + 45 + 54 + 88 + 51 + 56 = 470. Đối chiếu tổng mã ký tự bằng Node và bộ mã ASCII của PowerShell, cả hai cho 470.
- H6.1 lấy trực tiếp `bookings`, không dùng S_0. S_1 = 471. Danh sách Ô 1 có n = 1: 1. `da_tra_phong`. Chọn trực tiếp vị trí 1. `no_show` ở nhánh vắng mặt ngoài luồng chính, `da_huy` kết thúc không thành công.

### 3. Hồ sơ kho H1–H12

- **H1:** Quản lý homestay vài phòng, `README.md:1`.
- **H2:** A01 Khách hàng/Quản lý, A02 Chủ homestay, A03 Nhân viên lễ tân, `docs/yeu-cau.md:9–11`. Khách hàng là tác nhân chính, FR-01–FR-06, dòng 19–24.
- **H3:** Nút trong hệ thống theo thứ tự: UC1 tìm phòng, UC2 đặt phòng/cọc, UC3 hủy/hoàn, UC4 đánh giá, UC6 check-in/check-out (`diagrams/use-case.mmd:10–16`). UC5 quản lý phòng/giá và UC7 khóa bảo trì ở hệ thống ngoài (dòng 23–28). Khách hàng nối UC1–UC4 (dòng 18–21), lễ tân nối UC6 (dòng 31). Use case chính UC-01 (`docs/dac-ta-UC-01.md:1`), ứng với UC2.
- **H4:** BR-01, BR-02, BR-03, BR-04 theo `docs/yeu-cau.md:56–59`. Chép nguyên văn ở mục 5.
- **H5:** Các lớp và thuộc tính theo thứ tự tại `diagrams/class.mmd:3–176`, quan hệ có bản số ở dòng 178–179. Sơ đồ không khai báo lớp trùng tên tác nhân hoặc lớp tài khoản người dùng. Trích khai báo ở mục 6.
- **H6:** `bookings` theo H6.1, `diagrams/state.mmd:3` và `diagrams/class.mmd:5`.
- **H7:** Bảy trạng thái ở `diagrams/state.mmd:4–10`. Thứ tự chuyển (dòng 12–30, 52–54): bắt đầu → `cho_thanh_toan`, từ đó → `da_huy` (hai chuyển), → `da_dat`, → `cho_duyet_coc`. Từ `cho_duyet_coc` → `da_dat`, → `da_huy` (hai chuyển), → `no_show`, → `da_tra_phong`. Từ `da_dat` → `da_huy`, → `da_nhan_phong`, → `no_show`, → `da_tra_phong`. Từ `da_nhan_phong` → `da_tra_phong`. Ba trạng thái cuối đều có cạnh vào nút kết thúc. Luồng chính đi theo các cạnh đầu tiên hợp lệ: `cho_thanh_toan → da_dat → da_nhan_phong → da_tra_phong`.
- **H8:** Supabase (CSDL/Auth/Storage), `package.json:12`, `.env.example:2`, `src/ui/.env.example:3`. VNPAY được nhắc trong FR-03 và UI, chưa thấy client gọi cổng VNPAY thật. Dịch vụ phòng ngoài TD-07 có hợp đồng và bản giả `src/infra/apiPhongGia.js`.
- **H9:** Chưa tìm thấy điểm gọi gửi email, SMS hoặc push ra ngoài từ nghiệp vụ checkout trong `src/`. FR-14 ở `docs/yeu-cau.md:32` là yêu cầu. Lời mời đánh giá do nhân viên chủ động tạo sau checkout, RPC ghi lời mời.
- **H10:** `bookings.guest_name`, `guest_phone`, `guest_email`, `refund_account_number`, `refund_account_holder` (`src/infra/schema.sql:149–151,174–175`). `bookings.identity_path` dẫn đến ảnh giấy tờ (`src/ui/staff-operations.js:69`, `src/infra/migrations/20261028_staff_identity_storage.sql:11`). `reviews.author_name` (`src/infra/migrations/20261106_reviews.sql:12`). Chỉ ghi tên trường.
- **H11:** UC2 tại `diagrams/use-case.mmd:12`. `DatPhongUseCase.datPhong` gọi `DatPhongRepository.luuDonDatPhong` (`src/app/dat-phong.service.ts:219,340`, `src/infra/datPhongRepository.js:26`). Ba đường tạo dữ liệu mẫu `khoiTaoDonMauHuyPhong`, `khoiTaoDonMau` (`src/infra/huyPhongRepository.js:248`, `src/infra/nhanVienRepository.js:339`, `src/infra/quanLyRepository.js:436`). UI gọi `saveBookingToDatabase` rồi `guestBookingClient.save` với `create` (`src/ui/App.jsx:303,327`, `src/ui/guest-booking-client.js:87,107`).
- **H12:** `diagrams/class.mmd:2` N02-A, `diagrams/state.mmd:2` và `diagrams/use-case.mmd:2` N02-C. `docs/dac-ta-UC-01.md:3` N02-C, `docs/dac-ta-UC-02.md:3` N02-B, `docs/dac-ta-UC-03.md:3` N02-A, `docs/du-lieu.md:3` N02-C. `docs/yeu-cau.md` không ghi người phụ trách.

### 4. May đo, giới hạn và tự kiểm

- Đối chiếu checkout UI, hai repository, tác vụ hết hạn, báo cáo và RPC đánh giá. Tách các thay đổi được ghi khi checkout khỏi hệ quả suy ra từ trạng thái và dữ liệu phát sinh khi có thao tác tiếp theo. Phiếu ghi từng nguồn.
- Chưa có hoàn tác sau khi hoàn tất, cấu hình cửa sổ hoàn tác, thông báo checkout gửi ra ngoài hoặc dấu hiệu giao dịch hoàn tiền ở thời điểm hoàn tất. Đường checkout cũ có thể thiếu mốc hoàn tất. Không suy ra số liệu thật từ hồ sơ mã.
- Kiểm lại mã, commit, tên trạng thái và các tham số 7 ngày, 1–30 ngày, 0 hệ quả bị bỏ sót và một lần hoàn tác. Tình huống may đo 121 chữ theo cách tách khoảng trắng. Không có yêu cầu giảm tham số hoặc đổi mã phiếu.
- Đầu ra Agent 1 gồm `phieu-thay-doi/dot3_N02_TD-13.md` và log này. Lưu bản xuất toàn bộ cuộc hội thoại cùng tóm tắt nếu giảng viên đối chiếu phiên gốc.
- Bước sau phiên: mở Issue nhãn `phieu-thay-doi`, đưa phiếu và log qua PR tài liệu cùng ADR phần 1–4, rồi hiện thực qua PR riêng và điền ADR phần 5 trong Gói 6. Hạn nộp 23:59 Chủ nhật 13/12/2026.

### 5. Bản chép nguyên văn H4

```markdown
| BR-01                                                                                                                                                  | **Chính sách hủy & hoàn cọc:** So với 14:00 ngày nhận (UTC+07:00), trên số tiền đã trả:<br>\- Trên 72h: 100%.<br>\- Từ 24h đến 72h, gồm hai đầu: 50%.<br>\- Trên 0 đến dưới 24h: 30%.<br>\- Từ 14:00 hoặc đã nhận phòng: không hủy, 0%.<br>\- Sau 18:00 chỉ đơn đã đặt cọc 30% chưa check-in chuyển no_show, nhả lịch; trả đủ 100% giữ đến checkout.                               | **Tầng Logic Nghiệp vụ (Service Layer):** Xử lý tính toán tỷ lệ hoàn tiền khi nhận API Request hủy đơn.<br>**Tầng Background Job:** Chạy lịch trình tự động chuyển trạng thái thành No-show khi quá giờ.                              |
| BR-02                                                                                                                                                  | **Giữ phòng chờ thanh toán:**<br>Sau khi điền đủ thông tin, bấm đặt và tạo đơn thành công, giữ lịch 15 phút. Đúng 15 phút chưa thanh toán hoặc gửi biên nhận: hủy và nhả lịch. Tiếp nhận biên nhận trong hạn: cho_duyet_coc, tiếp tục chiếm lịch không áp dụng hạn 15 phút; biên nhận sai hủy ngay.                                                   | **Tầng Background Job / Message Queue:** Sử dụng Delayed Queue (ví dụ: RabbitMQ/Redis) hoặc Scheduler để tự động kích hoạt tiến trình giải phóng phòng sau đúng 15 phút.                                                              |
| BR-03                                                                                                                                                  | **Phụ thu phí:**<br>\- Vượt số khách tiêu chuẩn: Phụ thu 100 000 VNĐ/người (không vượt tối đa).<br>\- Check-in sớm (\< 14:00) / Check-out trễ (\> 12:00), theo UTC+07:00: Phụ thu 30% \- 50% giá phòng; đúng giờ chuẩn không phụ thu. Trả đủ 100% đã chọn nhan_som: miễn phụ thu nhận từ 13:00 ngày nhận; đã chọn tra_muon: miễn phụ thu trả đến 13:00 ngày trả. Chỉ áp dụng đúng chiều quyền lợi đã chọn, cọc 30% không có quyền lợi. | **Tầng Giao diện (Frontend/UI Layer):** Chặn không cho người dùng chọn vượt quá số khách tối đa.<br>**Tầng Logic Nghiệp vụ (Pricing Service):** Thực hiện tính toán lại tổng tiền dựa trên giờ check-in/out và số người thực tế.      |
| BR-04                                                                                                                                                  | **Chống trùng lịch (Overbooking):**<br>Không tồn tại hai đơn trùng lịch cho một phòng ở trạng thái cho_thanh_toan còn hạn, cho_duyet_coc, da_dat hoặc da_nhan_phong. da_huy, no_show, da_tra_phong không chiếm lịch.                                        | **Tầng Cơ sở dữ liệu (Database Layer):** Áp dụng cơ chế khóa Database (Pessimistic Locking / Row-level lock) và Transaction để chặn thao tác ghi đè đồng thời.<br>**Tầng Logic Nghiệp vụ:** Check trạng thái phòng trước khi tạo đơn. |
```

### 6. Khai báo và quan hệ có bản số của H5

```mermaid
classDiagram
  class LuatDatPhongModule
  class bookings {
    +id
    +room_id
    +room_ids
    +check_in
    +check_out
    +status
  }
  class rooms {
    +id
    +name
    +price
    +standard_guests
    +max_guests
    +is_active
    +fetched_at : TD-07 dự kiến
  }
  class DongBoPhongTD07 {
    <<dự kiến>>
    +dongBoPhong()
  }
  class BoGioiHanTD07 {
    <<dự kiến>>
    +kiemTra60YeuCauMoiPhut()
  }
  class LuatDatPhongService {
    +kiemTraNgay(ngayNhan, ngayTra, homNay)
    +kiemTraSucChua(soKhach, sucChuaToiDa)
    +conTrongHanGiuPhong(batDauGiu, hienTai)
    +coTrungLich(maPhong, ngayNhan, ngayTra, cacDon, hienTai)
  }
  class chinh-sach-dat-phong {
    +gioNhanPhong(tyLe, quyenLoi, tien)
    +gioTraPhong(tyLe, quyenLoi, tien)
    <<module>>
    +donConChiemLich(trangThai, createdAt, now) boolean
  }
  class LuatHanMucDonTD02 {
    <<module>>
    +chuanHoaSoDienThoai(soDienThoai)
    +kiemTraTaoDonTheoHanMuc(soDienThoai, soDonMo, adminOverrideCode)
  }
  class LuatTuoiDuLieuPhong {
    <<module>>
    +danhGiaTuoiDuLieuPhong(fetchedAt, now)
  }
  class DatPhongUseCase {
    -anhXaDonHienCo(records)
    +timKiemPhongTrong(ngayNhan, ngayTra, soKhach)
    +datPhong(thongTinDayDu)
    +ghiNhanThanhToan(bookingCode, receiptUrl)
    +duyetCoc(bookingCode, hopLe)
  }
  class IPhongRepository {
    +docDanhSachPhong()
    +docPhongTheoId(id)
  }
  class IDatPhongRepository {
    +demDonMoTheoSoDienThoai(phone)
    +docDatPhongTheoPhong(roomId)
    +luuDonDatPhong(don)
    +docDatPhongTheoMa(bookingCode)
    +capNhatTrangThai(bookingCode, status, extra, condition)
  }
  class PhongRepository {
    +docDanhSachPhong()
    +docPhongTheoId(id)
  }
  class DatPhongRepository {
    +demDonMoTheoSoDienThoai(phone)
    +luuDonDatPhong(don)
    +docDanhSachDatPhong()
    +docDatPhongTheoId(id)
    +docDatPhongTheoPhong(roomId)
    +docDatPhongTheoMa(bookingCode)
    +capNhatTrangThai(bookingCode, status, extra, condition)
    +xoaDonDatPhong(id)
  }
  class LuatHuyPhongService {
    +kiemTraDuocPhepHuy(trangThai, thoiDiem, ngayNhan)
    +tinhTiLeHoanCoc(ngayNhan, thoiDiem)
    +huyDon(don, lyDo, thoiDiem)
    +kiemTraTaiKhoanHoan(thongTinTK)
  }
  class LuatDanhGiaService {
    +kiemTraDuocPhepDanhGia(trangThai, daCoDanhGia)
    +kiemTraHopLeYeuCau(yeuCau)
    +tinhThongKeDanhGia(danhSachDanhGia)
  }
  class HuyPhongUseCase {
    +layThongTinHuy(bookingCode)
    +xacNhanHuy(bookingCode, reason)
    +xacNhanHuyPhong(bookingCode, lyDo)
    +capNhatTaiKhoanHoan(bookingCode, thongTinTK)
  }
  class IHuyPhongRepository {
    +docThongTinHuyPhong(bookingCode)
    +xacNhanHuyPhong(bookingCode, duLieuHuy)
    +capNhatTaiKhoanHoanTien(bookingCode, thongTinTK)
  }
  class HuyPhongRepository {
    +docThongTinHuyPhong(bookingCode)
    +xacNhanHuyPhong(bookingCode, duLieuHuy)
    +capNhatTaiKhoanHoanTien(bookingCode, thongTinTK)
  }
  class DanhGiaRepository {
    +luuDanhGia(bookingCode, token, rating, comment)
    +docDanhGiaTheoPhong(roomId, trang, boLoc)
  }
  class ReviewRpcAdapter {
    +getContext(bookingCode, token)
    +list(roomId, boLoc, trang)
    +submit(bookingCode, token, rating, comment)
    +createInvitation(bookingId, accessToken)
  }
  class ReviewOperations {
    +getContext(bookingCode, token)
    +list(roomId, boLoc, trang)
    +submit(bookingCode, token, rating, comment)
    +createInvitation(bookingId, accessToken)
  }
  class ReviewPage
  class RoomReviews
  class StaffPortal
  class StaffOperations {
    +checkIn(id, file, earlyRate)
    +checkoutQuote(booking, options)
    +checkOut(id, options)
  }
  class LuatNhanVienService {
    +xacNhanCheckIn(thongTin)
    +tinhPhuThuCheckOutTre(gia, thoiDiem, ngayTra, tiLe, thanhToan)
    +xacNhanCheckOut(thongTin)
  }
  class ManagerPortal
  class CancellationPage {
    +guiThongTinTaiKhoan(bookingCode, thongTinTK)
  }
  class Supabase {
    +select(bang, dieuKien)
    +insert(bang, banGhi)
    +update(bang, duLieu, dieuKien)
  }
  bookings "0..*" --> "0..1" rooms : room_id (phong chinh)
  bookings "0..*" --> "0..*" rooms : room_ids (to hop)
```
