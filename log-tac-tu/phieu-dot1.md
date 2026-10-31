# Log phiên tạo phiếu thay đổi — Đợt 1 · Nhóm N02

- Người điều khiển: N02-C
- Thời điểm: 2026-10-31 22:22:15 → 2026-10-31 22:32:15
- Công cụ agent: Antigravity
- Commit kho: `05814b5b01623befafa8a83b7bedd78d5eb6b71a`
- Nhánh: `phieu-thay-doi-dot1`

---

## Tóm tắt phiên

### 1. Đầu vào đã nhận
- Mã nhóm: `N02` (g = 2)
- Số đợt: `1`
- Mã đợt: `6ALT`
- Mã người chạy: `N02-C`
- Ghi chú người chạy: `N02 (cụm 2)`

### 2. Các tệp đã đọc
- `.se100/README.md`
- `.se100/01_mo_phong_thay_doi.md`
- `.se100/01a_danh_muc_phieu.md`
- `README.md`
- `docs/yeu-cau.md`
- `diagrams/use-case.mmd`
- `diagrams/class.mmd`
- `diagrams/state.mmd`
- `diagrams/seq-dat-phong.mmd`
- `diagrams/seq-huy-phong.mmd`
- `docs/dac-ta-UC-01.md`
- `docs/dac-ta-UC-02.md`
- `docs/dac-ta-UC-03.md`
- `docs/luong-loi.md`
- `docs/chinh-sach-dat-phong.md`
- `docs/mo-hinh-lop.md`
- `src/infra/schema.sql`
- `src/domain/luat-dat-phong.service.ts`
- `src/domain/luat-huy-phong.service.ts`
- `src/domain/chinh-sach-dat-phong.ts`
- `src/domain/luat-nhan-vien.service.ts`
- `src/domain/luat-quan-ly.core.ts`
- `src/app/dat-phong.service.ts`
- `src/app/huy-phong.service.ts`
- `src/infra/datPhongRepository.js`
- `src/infra/huyPhongRepository.js`
- `src/infra/nhanVienRepository.js`
- `src/infra/quanLyRepository.js`
- `src/ui/App.jsx`
- `package.json`
- `.env.example`

### 3. Mã phiếu và đường đi ở bước 2
- Với số nhóm g = 2:
  + Cụm: `floor((2 - 1) / 5) + 1 = 1` (Cụm 1: N01–N05; theo ma trận vị trí đợt 1, vị trí 2 ở mọi cụm đều là TD-02)
  + Vị trí: `((2 - 1) mod 5) + 1 = 2`
  + Ma trận vị trí đợt 1, vị trí 2: **TD-02 · Giới hạn trên nhiều đối tượng**

### 4. Mười hai mục hồ sơ kho (H1 – H12)
- **H1. Tên hệ thống:** `Quản lý homestay vài phòng` (`README.md:1`)
- **H2. Tác nhân:** `docs/yeu-cau.md:7-11`: A01: Khách hàng/ Quản lý; A02: Chủ homestay; A03: Nhân viên lễ tân. Tác nhân chính: **Khách hàng** (có 6 yêu cầu chức năng FR-01 đến FR-06).
- **H3. Use case:** `diagrams/use-case.mmd:10-16`: UC1, UC2, UC3, UC4, UC5, UC6, UC7. Use case của Khách hàng: UC1, UC2, UC3, UC4 (`diagrams/use-case.mmd:19-22`). Use case chính: **UC-01** (có `docs/dac-ta-UC-01.md`).
- **H4. Luật:** `docs/yeu-cau.md:56-59`: BR-01, BR-02, BR-03, BR-04.
- **H5. Lớp:** Lấy từ `diagrams/class.mmd:3-79`: `LuatDatPhongModule`, `LuatDatPhongService`, `DatPhongUseCase`, `IPhongRepository`, `IDatPhongRepository`, `PhongRepository`, `DatPhongRepository`, `LuatHuyPhongService`, `HuyPhongUseCase`, `IHuyPhongRepository`, `HuyPhongRepository`, `Supabase`. Các dòng quan hệ: `diagrams/class.mmd:81-93`. Lớp của tác nhân: không có lớp trùng tên với tác nhân Khách hàng.
- **H6. Đối tượng trung tâm (ĐTTT):** `Đơn đặt phòng (bookings)` được khai báo trực tiếp tại dòng 3 của `diagrams/state.mmd` (`%% Đối tượng trung tâm: một đơn đặt phòng (bookings).`) theo quy tắc H6.1.
- **H7. Trạng thái của ĐTTT:** Lấy từ `diagrams/state.mmd:4-10`: `ChoThanhToan` (cho_thanh_toan), `ChoDuyetCoc` (cho_duyet_coc), `DaXacNhan` (da_dat), `DangO` (da_nhan_phong), `HoanThanh` (da_tra_phong), `DaHuy` (da_huy), `VangMat` (no_show). Luồng chính: `cho_thanh_toan` -> `da_dat` -> `da_nhan_phong` -> `da_tra_phong`. Trạng thái kết thúc thành công: `da_tra_phong`. Trạng thái kết thúc không thành công: `da_huy`. Trạng thái kết thúc khác: `no_show`. Trạng thái đang mở (trừ các trạng thái kết thúc): `cho_thanh_toan`, `cho_duyet_coc`, `da_dat`, `da_nhan_phong`.
- **H8. Dịch vụ ngoài:** Supabase (CSDL đám mây / BaaS, `@supabase/supabase-js`, `package.json:11`, `.env.example:2-3`, URL `https://canlufoxuqllcbjquyjo.supabase.co` trong `src/ui/App.jsx:326`), VNPAY (cổng thanh toán, `docs/yeu-cau.md:21`, `src/app/dat-phong.service.ts:47`).
- **H9. Chỗ gửi thông báo:** Kho chưa có hàm gọi gửi thông báo tới dịch vụ ngoài (chỉ có yêu cầu FR-14 trong `docs/yeu-cau.md:32`).
- **H10. Dữ liệu cá nhân:** Bảng `bookings` trong `src/infra/schema.sql:149-175`: `guest_name`, `guest_phone`, `guest_email`, `refund_account_holder`, `refund_account_number`. Storage bucket `guest-identification`: ảnh CCCD/hộ chiếu (`src/infra/migrations/20261028_staff_identity_storage.sql:11`).
- **H11. Đường tạo ĐTTT:**
  1. Use case `UC2` (Đặt phòng và thanh toán cọc) — `diagrams/use-case.mmd:11`, `docs/dac-ta-UC-01.md:1`
  2. `DatPhongUseCase.datPhong` — `src/app/dat-phong.service.ts:194`
  3. `DatPhongRepository.luuDonDatPhong` — `src/infra/datPhongRepository.js:12`
  4. `saveBookingToDatabase` (gọi REST API Supabase `POST /rest/v1/bookings`) — `src/ui/App.jsx:296, 326`
  5. Các hàm tạo đơn mẫu: `HuyPhongRepository.khoiTaoDonMauHuyPhong` (`src/infra/huyPhongRepository.js:257`), `NhanVienRepository.khoiTaoDonMau` (`src/infra/nhanVienRepository.js:369`), `QuanLyRepository.khoiTaoDonMau` (`src/infra/quanLyRepository.js:537`).
- **H12. Người phụ trách:**
  - `diagrams/state.mmd:2`: `%% Phụ trách: N02-C`
  - `diagrams/use-case.mmd:2`: `%% Phụ trách: N02-C`
  - `diagrams/class.mmd:2`: `%% Phụ trách: N02-A`
  - `docs/dac-ta-UC-01.md:3`: `Phụ trách: N02-C`
  - `docs/dac-ta-UC-02.md:3`: `Phụ trách: N02-B`
  - `docs/dac-ta-UC-03.md:3`: `Phụ trách: N02-A`
  - `docs/luong-loi.md:3`: `Phụ trách: N02-C`
  - `docs/chinh-sach-dat-phong.md:3`: `Phụ trách: N02-C`
  - `docs/yeu-cau.md`: tệp không ghi người phụ trách
  - `docs/mo-hinh-lop.md`: tệp không ghi người phụ trách

### 5. Mọi giá trị trung gian ở bước 3
- K = `N02-6ALT`
- S = tổng ASCII = 78 ('N') + 48 ('0') + 50 ('2') + 45 ('-') + 54 ('6') + 65 ('A') + 76 ('L') + 84 ('T') = **500**
- Kiểm tra bằng lệnh python: `sum(map(ord, 'N02-6ALT')) == 500`
- Đối tượng trung tâm H6 xác định trực tiếp từ `diagrams/state.mmd:3` theo quy tắc H6.1, không có hoà, không dùng S_0.
- Phiếu TD-02 không có ô băm may đo (n/a).

### 6. Các yêu cầu đã từ chối
- Không có (người điều khiển tuân thủ đúng định dạng và không yêu cầu làm nhẹ phiếu).

### 7. Chỗ không đủ dữ liệu, kho thiếu hoặc kho đã có
- Kho đã có sơ đồ lớp `diagrams/class.mmd` và sơ đồ trạng thái `diagrams/state.mmd`.
- Kho chưa có lớp người dùng/tài khoản khách hàng riêng (thông tin khách hàng lưu theo từng đơn đặt phòng qua `guest_phone`/`guest_email`/`guest_name`).
- Kho có đường tạo đơn trực tiếp từ giao diện lên REST API Supabase (`src/ui/App.jsx:296, 326`) song song với Use Case backend (`DatPhongUseCase.datPhong`).

### 8. Ba việc nhóm phải làm tiếp theo
1. Tạo một hạng mục trên tab Issues của GitHub, gắn nhãn `phieu-thay-doi`, ô Truy vết ghi `TD-02`. Given–When–Then dùng đúng các con số trong tham số cố định (tối đa 3 đơn mở, từ chối đơn thứ 4, admin duyệt vượt đúng 1 đơn kèm lý do).
2. Viết một ADR `adr/0002-xu-ly-TD-02.md` theo khuôn `adr/0000-mau-xu-ly-phieu.md` gồm năm phần (phần 1–4 nộp cùng Gói 4; phần 5 kết quả thực tế điền ở Gói 5).
3. Hiện thực bằng PR có dòng `Đóng #<số hạng mục>` do agent viết mã, hoàn thành trước hạn Gói 6.

### 9. Gói nộp và thời hạn
- Nộp cùng Gói 4, hạn cuối tuần 9 (Chủ nhật 08/11/2026).
- Hồ sơ nộp kèm: tệp phiếu `phieu-thay-doi/dot1_N02_TD-02.md`, log phiên `log-tac-tu/phieu-dot1.md`, ADR phần 1–4.
- Đưa vào nhánh chính thông qua một PR tài liệu: tiêu đề rõ ràng, dòng đầu ghi `Agent: Antigravity · Điều khiển: N02-C · Review: N02-A` (hoặc thành viên khác người điều khiển), không cần `Đóng #`.

