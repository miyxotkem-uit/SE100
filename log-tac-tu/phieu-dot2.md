# Log phiên tạo phiếu thay đổi — Đợt 2 · N02

- Người chạy: N02-B
- Thời điểm: 2026-11-13 22:28 → 22:30 (UTC+07:00)
- Công cụ agent: Codex
- Nhánh: `phieu-thay-doi-dot2-lam-lai`
- Commit nền đã chốt trước khi sinh: `868c083dbe58a4d56ec06cfe872b2d6759dc4711` (PR #119 đã merge); `git status --short --branch` chỉ ghi tên nhánh, không có thay đổi.
- Đầu ra duy nhất của phiên: `phieu-thay-doi/dot2_N02_TD-07.md` và log này. Không sửa mã, sơ đồ, ADR, CSDL; không commit/merge trong phiên.

## Tóm tắt phiên

### 1. Đầu vào và tệp đã đọc

Yêu cầu: “Đọc `.se100/01_mo_phong_thay_doi.md` và làm theo. Mã nhóm N02, đợt 2, mã đợt 5KFB, người chạy N02-B.” N02 thuộc 1–20; đợt 2 thuộc 1–3; `5KFB` hợp lệ; `docs/yeu-cau.md` tồn tại.

Đọc `.se100/01_mo_phong_thay_doi.md`, `.se100/01a_danh_muc_phieu.md`, `AGENTS.md`, `README.md`, `docs/yeu-cau.md`, `docs/dac-ta-UC-01.md`, `docs/du-lieu.md`, `diagrams/use-case.mmd`, `diagrams/class.mmd`, `diagrams/state.mmd`, `src/infra/schema.sql`, `.env.example`, `src/ui/.env.example`, `package.json`. Tìm đường đọc/ghi phòng, đường tạo đơn và thông báo trong `src/` theo nội dung tệp; GitHub Issues/PR chỉ để đọc bối cảnh, không dùng lập danh sách hay băm.

### 2. Mã phiếu và giá trị trung gian

- g = 2 ⇒ cụm = floor((2−1)/5)+1 = **1**; vị trí = ((2−1) mod 5)+1 = **2**; đợt 2 vị trí 2 ⇒ **TD-07 · Dữ liệu từ hệ thống ngoài**.
- K = `N02-5KFB`; S = 78+48+50+45+53+75+70+66 = **485**. Tính lại: 78+48+50+45 = 221; 53+75+70+66 = 264; 221+264 = **485**.
- H6.1 chọn `bookings` từ `diagrams/state.mmd:3` và `diagrams/class.mmd:5`; không hoà, không dùng S_0. Ô 1 có S_1 = **486**; n = **1**, ứng viên 1. `rooms` (`diagrams/class.mmd:14,141-142`), chọn trực tiếp không băm. Hai quan hệ đều tới cùng một lớp. `PhongRepository ..> rooms` không phải quan hệ xuất phát từ ĐTTT.

### 3. Hồ sơ kho H1–H12

- **H1:** Quản lý homestay vài phòng · `README.md:1`.
- **H2:** A01 Khách hàng/Quản lý, A02 Chủ homestay, A03 Nhân viên lễ tân · `docs/yeu-cau.md:9-11`. Tác nhân chính Khách hàng, FR-01–FR-06 · `:19-24`.
- **H3:** UC1 tìm phòng; UC2 đặt phòng/cọc; UC3 hủy/hoàn; UC4 đánh giá; UC5 quản lý phòng/giá; UC6 check-in/out; UC7 khóa bảo trì · `diagrams/use-case.mmd:10-16`. Khách hàng nối UC1–UC4 · `:19-22`. UC-01 tại `docs/dac-ta-UC-01.md:1` là use case chính, tương ứng UC2.
- **H4:** BR-01 hủy/hoàn; BR-02 giữ 15 phút; BR-03 phụ thu; BR-04 chống trùng lịch · `docs/yeu-cau.md:56-59`. Các dòng nguồn không đổi ở commit nền; TD-07 không sửa tham số của BR.
- **H5:** 23 lớp theo thứ tự `diagrams/class.mmd:3-135`: `LuatDatPhongModule`, `bookings`, `rooms`, `LuatDatPhongService`, `LuatHanMucDonTD02`, `DatPhongUseCase`, `IPhongRepository`, `IDatPhongRepository`, `PhongRepository`, `DatPhongRepository`, `LuatHuyPhongService`, `LuatDanhGiaService`, `HuyPhongUseCase`, `IHuyPhongRepository`, `HuyPhongRepository`, `DanhGiaRepository`, `ReviewRpcAdapter`, `ReviewOperations`, `ReviewPage`, `RoomReviews`, `StaffPortal`, `CancellationPage`, `Supabase`. `bookings`: `id`, `room_id`, `room_ids`, `check_in`, `check_out`, `status` · `:5-12`; `rooms`: `id`, `name`, `price`, `standard_guests`, `max_guests`, `is_active` · `:14-21`. Quan hệ có bản số `bookings "0..*" --> "0..1" rooms : room_id`, `bookings "0..*" --> "0..*" rooms : room_ids` · `:141-142`; không có lớp tài khoản khách trùng tên tác nhân.
- **H6:** ĐTTT `bookings` theo H6.1 · `diagrams/state.mmd:3`, `diagrams/class.mmd:5`.
- **H7:** bảy trạng thái `cho_thanh_toan`, `cho_duyet_coc`, `da_dat`, `da_nhan_phong`, `da_tra_phong`, `da_huy`, `no_show` · `diagrams/state.mmd:4-10`. Luồng chính `cho_thanh_toan → da_dat → da_nhan_phong → da_tra_phong` · `:12-30,52-54`; `da_huy` kết thúc không thành công, `no_show` kết thúc khác.
- **H8:** Supabase là dịch vụ ngoài hiện có: `@supabase/supabase-js` · `package.json:12`, biến mẫu `SUPABASE_URL` · `.env.example:2`, `VITE_SUPABASE_URL` · `src/ui/.env.example:3`. VNPAY trong đặc tả nhưng chưa xác nhận client API thật trong `src/`; API ngoài TD-07 chưa tồn tại.
- **H9:** Không tìm thấy lời gọi gửi email/SMS/push từ nghiệp vụ trong `src/`. FR-14 mới là yêu cầu · `docs/yeu-cau.md:32`; thông báo tại chỗ trên UI không tính.
- **H10:** `bookings.guest_name`, `guest_phone`, `guest_email`, `refund_account_number`, `refund_account_holder` · `src/infra/schema.sql:149-151,174-175`; ảnh giấy tờ tại migration Storage nhân viên. Chỉ ghi tên trường, không ghi dữ liệu thật.
- **H11:** Đường tạo `bookings`: UC2 · `diagrams/use-case.mmd:11`; `DatPhongUseCase.datPhong` · `src/app/dat-phong.service.ts:197`; `DatPhongRepository.luuDonDatPhong` · `src/infra/datPhongRepository.js:26`; các hàm tạo đơn mẫu ở `huyPhongRepository.js:250`, `nhanVienRepository.js:369`, `quanLyRepository.js:558`; `saveBookingToDatabase` · `src/ui/App.jsx:284`.
- **H12:** `diagrams/class.mmd:2` N02-A; `diagrams/state.mmd:2` N02-C; `diagrams/use-case.mmd:2` N02-C; `docs/dac-ta-UC-01.md:3` N02-C; `docs/du-lieu.md:3` N02-C. `docs/yeu-cau.md`: tệp không ghi người phụ trách.

### 4. May đo, giới hạn và tự kiểm

Ô 1 là `rooms`; không chọn `bookings` (ĐTTT) hoặc repository (không phải lớp `bookings` tham chiếu). Các tệp `src/` truy cập trực tiếp, SQL tham chiếu và các tệp dùng dữ liệu phòng được liệt kê ở mục “Chi tiết may đo” của phiếu kèm vị trí. Kho đã có `rooms` và khóa ngoại của `room_id`, chưa có API ngoài/bản giả TD-07; `room_ids` là mảng ID không có khóa ngoại SQL. Không dùng dịch vụ thật. Không có yêu cầu đổi mã phiếu hoặc làm nhẹ tham số; không có yêu cầu bị từ chối.

Kiểm lại: N02/cụm 1/vị trí 2/đợt 2 đúng TD-07; S tính hai lần cùng bằng 485; S_1 = 486, n = 1; các tham số **0,2–3 giây, một lần/ngày trong 10 phút, 60 lệnh/phút, một giờ** khớp danh mục. Tình huống may đo dài trong khoảng 80–150 chữ theo cách tách khoảng trắng. Không chép họ tên, MSSV, tài khoản hoặc khóa. Nhóm cần lưu bản xuất toàn bộ phiên này nếu giảng viên yêu cầu; log tóm tắt không thay thế bản ghi đầy đủ.

Sau phiên: nhóm giữ Issue TD-07 #117, đối chiếu ADR phần 1–4 với phiếu làm lại, rồi hiện thực bằng PR riêng trước hạn Gói 6. Gói nộp đợt 2 là Gói 5, Chủ nhật 22/11/2026.

### 5. Bản chép nguyên văn H4

Các dòng `docs/yeu-cau.md:56-59` tại commit nền:

```markdown
| BR-01                                                                                                                                                  | **Chính sách hủy & hoàn cọc:** So với 14:00 ngày nhận (UTC+07:00), trên số tiền đã trả:<br>\- Trên 72h: 100%.<br>\- Từ 24h đến 72h, gồm hai đầu: 50%.<br>\- Trên 0 đến dưới 24h: 30%.<br>\- Từ 14:00 hoặc đã nhận phòng: không hủy, 0%.<br>\- Sau 18:00 chỉ đơn đã đặt cọc 30% chưa check-in chuyển no_show, nhả lịch; trả đủ 100% giữ đến checkout.                               | **Tầng Logic Nghiệp vụ (Service Layer):** Xử lý tính toán tỷ lệ hoàn tiền khi nhận API Request hủy đơn.<br>**Tầng Background Job:** Chạy lịch trình tự động chuyển trạng thái thành No-show khi quá giờ.                              |
| BR-02                                                                                                                                                  | **Giữ phòng chờ thanh toán:**<br>Sau khi điền đủ thông tin, bấm đặt và tạo đơn thành công, giữ lịch 15 phút. Đúng 15 phút chưa thanh toán hoặc gửi biên nhận: hủy và nhả lịch. Tiếp nhận biên nhận trong hạn: cho_duyet_coc, tiếp tục chiếm lịch không áp dụng hạn 15 phút; biên nhận sai hủy ngay.                                                   | **Tầng Background Job / Message Queue:** Sử dụng Delayed Queue (ví dụ: RabbitMQ/Redis) hoặc Scheduler để tự động kích hoạt tiến trình giải phóng phòng sau đúng 15 phút.                                                              |
| BR-03                                                                                                                                                  | **Phụ thu phí:**<br>\- Vượt số khách tiêu chuẩn: Phụ thu 100 000 VNĐ/người (không vượt tối đa).<br>\- Check-in sớm (\< 12:00) / Check-out trễ (\> 14:00): Phụ thu 30% \- 50% giá phòng. | **Tầng Giao diện (Frontend/UI Layer):** Chặn không cho người dùng chọn vượt quá số khách tối đa.<br>**Tầng Logic Nghiệp vụ (Pricing Service):** Thực hiện tính toán lại tổng tiền dựa trên giờ check-in/out và số người thực tế.      |
| BR-04                                                                                                                                                  | **Chống trùng lịch (Overbooking):**<br>Không tồn tại hai đơn trùng lịch cho một phòng ở trạng thái cho_thanh_toan còn hạn, cho_duyet_coc, da_dat hoặc da_nhan_phong. da_huy, no_show, da_tra_phong không chiếm lịch.                                        | **Tầng Cơ sở dữ liệu (Database Layer):** Áp dụng cơ chế khóa Database (Pessimistic Locking / Row-level lock) và Transaction để chặn thao tác ghi đè đồng thời.<br>**Tầng Logic Nghiệp vụ:** Check trạng thái phòng trước khi tạo đơn. |
```
