# Log phiên tạo phiếu thay đổi — Đợt 1 · Nhóm N02

- Người điều khiển: N02-B
- Thời điểm: 2026-10-31 20:03:47 → 2026-10-31 20:06:00
- Công cụ agent: Antigravity
- Commit kho: `248d1732112667483f3a0286c93a922456c6ef31`
- Nhánh: `phieu-thay-doi-dot1`

---

## Tóm tắt phiên

### 1. Đầu vào đã nhận
- Mã nhóm: `N02` (g = 2)
- Số đợt: `1`
- Mã đợt: `6ALT`
- Mã người chạy: `N02-B`

### 2. Các tệp đã đọc
- `.se100/01_mo_phong_thay_doi.md`
- `.se100/01a_danh_muc_phieu.md`
- `README.md`
- `docs/yeu-cau.md`
- `diagrams/use-case.mmd`
- `diagrams/class.mmd`
- `diagrams/state.mmd`
- `diagrams/seq-dat-phong.mmd`
- `diagrams/seq-huy-phong.mmd`
- `docs/dac-ta-UC-01.md`, `docs/dac-ta-UC-02.md`, `docs/dac-ta-UC-03.md`, `docs/luong-loi.md`, `docs/mo-hinh-lop.md`
- `src/infra/schema.sql`
- `src/domain/luat-dat-phong.service.ts`, `src/domain/luat-huy-phong.service.ts`, `src/domain/chinh-sach-dat-phong.ts`, `src/domain/luat-nhan-vien.service.ts`, `src/domain/luat-quan-ly.core.ts`
- `src/app/dat-phong.service.ts`, `src/app/huy-phong.service.ts`
- `src/infra/datPhongRepository.js`, `src/infra/huyPhongRepository.js`, `src/infra/nhanVienRepository.js`, `src/infra/quanLyRepository.js`
- `src/ui/App.jsx`
- `package.json`

### 3. Mã phiếu và đường đi ở bước 2
- Với số nhóm g = 2:
  + Cụm: `floor((2 - 1) / 5) + 1 = 1` (Cụm 1: N01–N05)
  + Vị trí: `((2 - 1) mod 5) + 1 = 2`
  + Ma trận vị trí đợt 1, vị trí 2: **TD-02 · Giới hạn trên nhiều đối tượng**

### 4. Mười hai mục hồ sơ kho (H1 – H12)
- **H1. Tên hệ thống:** `Quản lý homestay vài phòng` (`README.md:1`)
- **H2. Tác nhân:** `docs/yeu-cau.md:7-11`: A01: Khách hàng/ Quản lý; A02: Chủ homestay; A03: Nhân viên lễ tân. Tác nhân chính: **Khách hàng** (có 6 yêu cầu chức năng FR-01 đến FR-06).
- **H3. Use case:** `diagrams/use-case.mmd:10-16`: UC1, UC2, UC3, UC4, UC5, UC6, UC7. Use case của Khách hàng: UC1, UC2, UC3, UC4 (`diagrams/use-case.mmd:19-22`). Use case chính: **UC-01** (có `docs/dac-ta-UC-01.md`).
- **H4. Luật:** `docs/yeu-cau.md:56-59`: BR-01, BR-02, BR-03, BR-04.
- **H5. Lớp:** Lấy từ `diagrams/class.mmd:3-79`: `LuatDatPhongModule`, `LuatDatPhongService`, `DatPhongUseCase`, `IPhongRepository`, `IDatPhongRepository`, `PhongRepository`, `DatPhongRepository`, `LuatHuyPhongService`, `HuyPhongUseCase`, `IHuyPhongRepository`, `HuyPhongRepository`, `Supabase`. Lớp của tác nhân: không có lớp trùng tên với tác nhân Khách hàng.
- **H6. Đối tượng trung tâm (ĐTTT):** `Đơn đặt phòng (bookings)` được khai báo trực tiếp tại dòng 3 của `diagrams/state.mmd` (`%% Đối tượng trung tâm: một đơn đặt phòng (bookings).`) theo quy tắc H6.1.
- **H7. Trạng thái của ĐTTT:** Lấy từ `diagrams/state.mmd:4-10`: `ChoThanhToan` (cho_thanh_toan), `ChoDuyetCoc` (cho_duyet_coc), `DaXacNhan` (da_dat), `DangO` (da_nhan_phong), `HoanThanh` (da_tra_phong), `DaHuy` (da_huy), `VangMat` (no_show). Luồng chính: `cho_thanh_toan` -> `da_dat` -> `da_nhan_phong` -> `da_tra_phong`. Trạng thái kết thúc thành công: `da_tra_phong`. Trạng thái kết thúc không thành công: `da_huy`. Trạng thái kết thúc khác: `no_show`. Trạng thái đang mở (trừ các trạng thái kết thúc): `cho_thanh_toan`, `cho_duyet_coc`, `da_dat`, `da_nhan_phong`.
- **H8. Dịch vụ ngoài:** Supabase (CSDL đám mây / BaaS, `@supabase/supabase-js`, `package.json:12`, URL `https://canlufoxuqllcbjquyjo.supabase.co` trong `src/ui/App.jsx:270`), VNPAY (cổng thanh toán, `docs/yeu-cau.md:21`, `src/app/dat-phong.service.ts:47`).
- **H9. Chỗ gửi thông báo:** Kho chưa có hàm gọi gửi thông báo tới dịch vụ ngoài (chỉ có yêu cầu FR-14 trong `docs/yeu-cau.md:32`).
- **H10. Dữ liệu cá nhân:** Bảng `bookings` trong `src/infra/schema.sql:149-172`: `guest_name`, `guest_phone`, `guest_email`, `refund_account_holder`, `refund_account_number`.
- **H11. Đường tạo ĐTTT:**
  1. Use case `UC2` (Đặt phòng và thanh toán cọc) — `diagrams/use-case.mmd:11`, `docs/dac-ta-UC-02.md:1`
  2. `DatPhongUseCase.datPhong` — `src/app/dat-phong.service.ts:191`
  3. `DatPhongRepository.luuDonDatPhong` — `src/infra/datPhongRepository.js:12`
  4. `saveBookingToDatabase` (gọi REST API Supabase `POST /rest/v1/bookings`) — `src/ui/App.jsx:237, 270`
  5. Các hàm tạo đơn mẫu: `HuyPhongRepository.khoiTaoDonMauHuyPhong` (`src/infra/huyPhongRepository.js:279`), `NhanVienRepository.khoiTaoDonMau` (`src/infra/nhanVienRepository.js:372`), `QuanLyRepository.khoiTaoDonMau` (`src/infra/quanLyRepository.js:537`).
- **H12. Người phụ trách:** `diagrams/class.mmd`: `N02-A`; `diagrams/state.mmd`: `N02-C`; `diagrams/use-case.mmd`: `N02-C`; `diagrams/seq-dat-phong.mmd`: `N02-C`; `diagrams/seq-huy-phong.mmd`: `N02-A`; `docs/dac-ta-UC-01.md`: `N02-C`; `docs/dac-ta-UC-02.md`: `N02-B`; `docs/dac-ta-UC-03.md`: `N02-A`; `docs/luong-loi.md`: `N02-C`; `docs/yeu-cau.md`: tệp không ghi người phụ trách.

### 5. Giá trị trung gian bước 3
- Chuỗi khoá: `K = N02-6ALT`
- Mã ASCII: `N`=78, `0`=48, `2`=50, `-`=45, `6`=54, `A`=65, `L`=76, `T`=84
- Tổng băm: `S = 78 + 48 + 50 + 45 + 54 + 65 + 76 + 84 = 500`
- Phiếu TD-02 không có ô băm ngẫu nhiên.

### 6. Các yêu cầu đã từ chối
- Không có.

### 7. Chỗ không đủ dữ liệu / kho thiếu / kho đã có
- Kho đã có sơ đồ lớp `diagrams/class.mmd` và sơ đồ trạng thái `diagrams/state.mmd`.
- Kho chưa có lớp tài khoản khách hàng riêng.
- Kho có đường tạo đơn trực tiếp từ giao diện lên REST API Supabase (`src/ui/App.jsx:270`) song song với Use Case backend (`DatPhongUseCase.datPhong`).

---

## Ba việc nhóm phải làm tiếp theo

1. **Tạo Hạng mục trên tab Issues:**
   - Nhãn: `phieu-thay-doi`
   - Ô Truy vết: ghi `TD-02`
   - Given–When–Then: dùng đúng các con số trong mục Tham số cố định (tối đa 3 đơn đang mở, lần thứ 4 bị từ chối; quản trị viên duyệt cho phép tạo thêm đúng 1 đơn có ghi lý do, người cho phép và thời điểm).
2. **Viết một ADR `adr/NNNN-xu-ly-TD-02.md`:**
   - Theo khuôn `adr/0000-mau-xu-ly-phieu.md` (NNNN là số kế tiếp trong `adr/`).
   - Hoàn thành đủ 5 phần (phần 1–4 nộp cùng Gói 4; phần 5 điền ở Gói 5 sau khi có PR hiện thực).
3. **Mở PR hiện thực:**
   - PR có dòng `Đóng #<số hạng mục>` và thực hiện bởi agent, hoàn thành trước hạn Gói 6.

## Gói nộp
- **Gói 4 (hạn cuối tuần 9, Chủ nhật 08/11/2026):** nộp kèm tệp phiếu `phieu-thay-doi/dot1_N02_TD-02.md`, tệp log phiên này `log-tac-tu/phieu-dot1.md`, và ADR phần 1–4.

