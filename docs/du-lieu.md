# Thiết kế dữ liệu — Gói 5

Phụ trách: N02-C

Đối chiếu tích hợp: N02-A; đối chiếu schema, migrations và các đường gọi trong mã.

Tài liệu đối chiếu dữ liệu với `src/infra/schema.sql`, các migration, repository ở `src/infra/` và các adapter Supabase ở `src/ui/` trên main. Các chỗ mã/schema chưa khớp được ghi riêng ở mục 8. Chính sách nghiệp vụ chi tiết nằm ở `docs/chinh-sach-dat-phong.md`.

## 1. Nơi lưu trữ

Supabase PostgreSQL lưu `rooms`, `bookings`, `reviews` (mỗi đơn một đánh giá) và `review_invitations` (lời mời/token được RPC xác minh), xem migrations `20261106_reviews.sql` và `20261107_review_rpc.sql`. Đối tượng trung tâm của sơ đồ trạng thái là một bản ghi `bookings`; combo phòng dùng `room_ids`, phòng chính là `room_id`.

TD-02 bổ sung bảng `booking_override_grants`: một mã UUID gắn với số điện thoại đã chuẩn hóa, lý do, ID tài khoản quản lý và thời điểm duyệt; `used_booking_id`/`used_at` ghi lần sử dụng. Bảng này không mở quyền đọc/ghi trực tiếp cho khách. `bookings` nhận mã ở `admin_override_code` trong yêu cầu tạo, trigger xóa mã sau khi kiểm và lưu `admin_override_by`, `admin_override_reason`, `admin_override_at` cho đơn được duyệt vượt.


| Nơi lưu | Nội dung | Ai đọc/ghi |
|---|---|---|
| Supabase PostgreSQL, bảng `rooms` | Bản sao chỉ đọc danh mục phòng của hệ thống ngoài (TD-07); dữ liệu mẫu 9 phòng Nook 1–9 trong `schema.sql` | Khách, nhân viên, quản lý chỉ đọc; anon/authenticated không có quyền ghi. `dongBoPhong.js` ghi bằng khóa `service_role` qua RPC `sync_rooms_snapshot` |
| Supabase PostgreSQL, bảng `bookings` | Đơn đặt phòng, vòng đời, hoàn tiền, phụ thu | Khách tạo/đọc; nhân viên, quản lý cập nhật |
| Supabase PostgreSQL, bảng `reviews` / `review_invitations` | Đánh giá và hash token lời mời | Khách/staff/manager gọi RPC theo quyền, không mở trực tiếp hai bảng |
| Supabase PostgreSQL, bảng `booking_override_grants` | Mã duyệt vượt hạn mức dùng một lần | RPC quản lý cấp mã; trigger kiểm và tiêu mã khi ghi đơn |
| Supabase Storage, bucket `guest-identification` | Ảnh CCCD/hộ chiếu lúc check-in | Chỉ tài khoản Auth có `app_metadata.role` là `staff` hoặc `manager` |
| Supabase Storage, bucket `booking-receipts` (riêng tư) | Một biên nhận hiện hành mỗi đơn, JPG/PNG/PDF, tối đa 10.485.760 byte (10 MB), đường dẫn mới `<booking_code>/receipt` (#173) | Khách (anon/authenticated) tải hoặc thay tệp cho đơn `cho_thanh_toan` còn hạn giữ chỗ; chỉ `staff`/`manager` đọc |
| Supabase Auth | Tài khoản nhân viên, quản lý; vai trò ở `app_metadata.role` | Đăng nhập ở `StaffLoginPage`, `ManagerLoginPage` |
| Trình duyệt (`localStorage`/`sessionStorage`) | Phiên đăng nhập `knock_staff_session`, `knock_manager_session` | `staff-client.js`, `manager-repository.js`; vai trò luôn xác minh lại qua `/auth/v1/user`, không tin bản lưu cục bộ |

Kết nối: phía Node dùng `src/infra/supabaseClient.js` (`SUPABASE_URL`, `SUPABASE_KEY` hoặc `SUPABASE_ANON_KEY` trong `.env`); phía trình duyệt dùng `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (`src/ui/guest-booking-client.js`, `staff-client.js`, `manager-repository.js`, `review-rpc.js` và `refund-account.js`). PR #114 đã bỏ URL/key ghi cứng trong `App.jsx`. Không có biến cấu hình thì `supabase = null` và repository ném lỗi "Chưa kết nối CSDL Supabase".

### TD-07 — bản sao phòng chỉ đọc

Theo ADR-0003 (T1–T4), hệ thống ngoài sở hữu danh mục, giá và khóa phòng; `rooms` ở Supabase N02 là bản sao **chỉ đọc** với cột `fetched_at` của lần đồng bộ thành công. Mã đã có trên main:

- `src/infra/apiPhongClient.js` là bộ chuyển API phòng (`API_PHONG_URL`), chuẩn hóa và từ chối bản ghi thiếu id, tên, giá. `src/infra/apiPhongGia.js` là bản giả: trả sau 0,2–3 giây, trả 429 từ lệnh thứ 61 trong một phút, ngừng (503) 10 phút mỗi ngày ở mốc ngẫu nhiên.
- `src/infra/boGioiHanGoi.js` giới hạn N02 tự gửi tối đa 60 lệnh/phút. Bộ đếm dùng chung cho mọi client **trong cùng một tiến trình**, không giữ qua nhiều tiến trình.
- `src/infra/dongBoPhong.js` gọi API rồi ghi cả ảnh chụp danh sách phòng qua RPC `sync_rooms_snapshot` trong một giao dịch. API lỗi hoặc trả rỗng thì bản sao và `fetched_at` giữ nguyên; phòng mất ở nguồn thành `is_active=false` và các đơn còn hiệu lực của phòng đó được báo kèm. **Chưa có scheduler gọi `dongBoPhong.js`** (#131).
- Migration `20261118_rooms_ban_sao.sql` thêm `fetched_at`, bỏ policy UPDATE `rooms` và trigger `guard_manager_room_status`, thêm trigger `guard_booking_room_ids` (xem mục 5).
- Tuổi dữ liệu: `luat-tuoi-du-lieu-phong.ts` cho dùng khi không quá 1 giờ. `DatPhongUseCase` và `guestBookingClient.save` chặn tạo đơn khi bản sao cũ hơn 1 giờ; UI hiện cảnh báo tuổi dữ liệu (`RoomReplicaNotice`). Ở phía CSDL, RPC `create_booking_hold` (`20261128_booking_guest_rpc.sql`) tự đọc `rooms.fetched_at` và từ chối khi quá 1 giờ, bỏ qua thời điểm trình duyệt gửi; sau bước 20, luồng khách chỉ ghi qua RPC.

Giữ nguyên `rooms.id`, FK của `bookings.room_id`/`reviews.room_id`. Các migration trên là SQL trong kho; người phụ trách CSDL tự áp dụng, tài liệu này không xác nhận môi trường thật đã áp.

## 2. Bảng `rooms`

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| id | TEXT, khóa chính | | Mã phòng, `nook1` … `nook9` |
| name, type, description | TEXT | | Tên, nhãn loại, mô tả hiển thị |
| price | NUMERIC, bắt buộc | | Giá mỗi đêm dùng để tính tiền |
| price_min, price_max | NUMERIC | | Khoảng giá hiển thị |
| standard_guests | INT | 2 | Số khách tiêu chuẩn; vượt thì tính phụ thu khách |
| max_guests | INT | 3 | Sức chứa tối đa |
| amenities, photos | TEXT[] | `'{}'` | Tiện nghi, ảnh |
| image, area, bed | TEXT | | Ảnh chính, diện tích, giường |
| is_active | BOOLEAN | TRUE (migration manager đổi thành NOT NULL) | Phòng đang mở bán; `false` là hệ thống ngoài đã khóa hoặc xóa phòng |
| created_at | TIMESTAMPTZ | NOW() | |
| fetched_at | TIMESTAMPTZ | | Thời điểm đồng bộ thành công gần nhất từ hệ thống ngoài (TD-07, `20261118_rooms_ban_sao.sql`) |

Tuổi dữ liệu phòng tính từ `fetched_at`, không dùng `created_at`.

## 3. Bảng `bookings`

Mỗi bản ghi là một đơn, đối tượng trung tâm của sơ đồ trạng thái. Combo nhiều phòng lưu trong `room_ids`; `room_id` là phòng chính (phần tử đầu).

### Định danh và khách

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| id | UUID, khóa chính | `gen_random_uuid()` | |
| booking_code | TEXT | | Mã đơn cho khách, dạng `KNOCK-xxxx`; tra cứu đơn và trang hủy dùng mã này |
| room_id | TEXT → `rooms(id)` | | Phòng chính |
| room_ids | TEXT[] | `'{}'` | Mọi phòng của đơn (combo) |
| guest_name, guest_phone | TEXT, bắt buộc | | |
| guest_email | TEXT | | |
| guest_note | TEXT | | Ghi chú khách; dữ liệu cũ còn nhúng JSON hủy sau `[CANCEL_META]:` (xem mục 5) |
| guests_count | INT | 2 | |

### Lưu trú và tiền

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| check_in, check_out | DATE, bắt buộc | | Ngày lưu trú; mốc chính sách 14:00 ngày nhận theo UTC+07:00 |
| nights | INT | 1 | |
| room_price | NUMERIC | 0 | Giá mỗi đêm lúc đặt |
| total_price | NUMERIC | 0 | Tổng tiền đơn |
| payment_method | TEXT | `'vnpay'` | `vnpay`, `bank`, `chuyen_khoan` |
| receipt_url | TEXT | | Đường dẫn biên nhận trong bucket `booking-receipts`, dạng mới `<booking_code>/receipt`, vẫn đọc đường dẫn UUID cũ |
| receipt_upload_id | UUID | | Mã lượt tải tệp hiện hành; `NULL` với biên nhận cũ |
| deposit_percent | INT | NULL | 30 hoặc 100 do khách chọn; repository ghi 100 nếu không truyền; NULL ở dữ liệu cũ chưa xác minh; RPC `create_booking_hold` bắt buộc truyền, không có mặc định |
| deposit_paid | NUMERIC | 0 | Tiền đã trả; 0 khi chờ thanh toán/chờ duyệt |
| benefit | TEXT | NULL | `nhan_som` hoặc `tra_muon`, chỉ một giá trị, chỉ với đơn trả đủ 100% |
| early_checkin_fee | NUMERIC NOT NULL | 0 | Phụ thu nhận sớm theo BR-03 |
| late_checkout_fee | NUMERIC NOT NULL | 0 | Phụ thu trả trễ theo BR-03 |
| additional_paid | NUMERIC NOT NULL | 0 | Tiền đã thu thêm ngoài khoản trả trước |
| additional_fee | NUMERIC NOT NULL | 0 | Phụ thu phát sinh khi quyết toán check-out (migration `20261028_booking_additional_fee.sql`) |
| smart_lock_code | TEXT | | Mã khóa cửa do quản lý cấp (`QuanLyRepository.capPhatSmartLock`) |

### Vòng đời

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| status | TEXT | `'da_dat'` (repository ghi `cho_thanh_toan` khi tạo) | Xem mục 4 |
| created_at | TIMESTAMPTZ | NOW() | Bắt đầu hạn giữ 15 phút của đơn chờ thanh toán |
| actual_check_in, actual_check_out | TIMESTAMPTZ | | Thời điểm thực tế do lễ tân xác nhận |
| identity_path | TEXT | NULL | Đường dẫn đối tượng ảnh giấy tờ trong bucket riêng `guest-identification`; không lưu ảnh hay URL đã ký trong cột này |
| completed_at | TIMESTAMPTZ | | Trigger C3 ghi khi chuyển sang da_tra_phong; dữ liệu cũ được điền từ actual_check_out, xem mục TD-13 |
| cancelled_at, cancellation_reason | TIMESTAMPTZ, TEXT | | Thời điểm, lý do hủy / hết hạn / no-show / quản lý từ chối chuyển khoản |

### Hoàn tiền

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| refund_amount, refund_deduction | NUMERIC | 0 | Tiền hoàn và phần giữ lại |
| refund_status | TEXT | `'chua_yeu_cau'` | Theo dõi hoàn tiền tách khỏi `status` (mục 4) |
| refund_bank, refund_account_number, refund_account_holder | TEXT | | Tài khoản khách nhận hoàn; chỉ ghi được **một lần** |
| refund_received_at | TIMESTAMPTZ | | Lúc tiếp nhận tài khoản (trigger tự đặt) |
| refund_completed_at, refund_transaction_code | TIMESTAMPTZ, TEXT | | Lúc chuyển hoàn xong và mã giao dịch. Chỉ ghi qua RPC `confirm_booking_cancel_refund` (đơn `da_huy`, #221) hoặc `confirm_booking_undo_refund` (đơn `da_hoan_tac`); trigger `guard_refund_completion` chặn ghi thẳng (nhận diện theo chủ hàm, nên mọi hàm SECURITY DEFINER do `postgres` sở hữu cũng qua được) |

### Đánh giá, lời mời và duyệt vượt hạn mức

| Bảng / cột | Cấu trúc và ràng buộc | Chỗ bảo vệ |
|---|---|---|
| `reviews` | `id` UUID PK; `booking_id` UUID UNIQUE FK → bookings; `room_id` TEXT FK → rooms; `rating` INT CHECK 1–5; `title`, `comment`, `detail_ratings`, `author_name`, `created_at` | DDL `20261106_reviews.sql`; quyền đọc/ghi chuyển sang RPC ở `20261107_review_rpc.sql`; `20261109_kiem_chuoi_trang.sql` từ chối bình luận chỉ ký tự trắng |
| `review_invitations` | `booking_id` UUID PK/FK → bookings; `token_hash` TEXT; `created_by` UUID FK → auth.users; `created_at` TIMESTAMPTZ | RPC tạo lời mời kiểm staff/manager và đơn đã trả phòng; RPC đọc/gửi xác minh hash token; không mở quyền trực tiếp cho anon/authenticated |
| `booking_override_grants` | `code` UUID PK; `guest_phone` TEXT chuẩn hóa; `reason` có nội dung; `approved_by` UUID FK → auth.users; `approved_at`; `used_booking_id` UNIQUE FK → bookings; `used_at` | RPC `issue_booking_override` chỉ manager; trigger `guard_booking_open_limit` khóa và tiêu mã trong giao dịch, không tin dấu duyệt từ client |
| `bookings.admin_override_*` | `admin_override_code` UUID là đầu vào tạm, trigger đặt NULL sau khi kiểm; `admin_override_by`, `admin_override_reason`, `admin_override_at` lưu dấu duyệt | Migration TD-02; không cho client sửa dấu duyệt cũ |

### Ánh xạ mô hình sang nơi lưu

| Mô hình / trách nhiệm | Nơi lưu | Lý do |
|---|---|---|
| Phòng và các repository phòng | `rooms` | Thuộc tính danh mục, giá và trạng thái mở bán tồn tại qua các phiên |
| Đơn do `DatPhongUseCase`, `HuyPhongUseCase` điều phối | `bookings` | Một bản ghi cho vòng đời đơn; trạng thái hoàn tiền theo dõi riêng trong cùng bản ghi |
| Đánh giá do `LuatDanhGiaService` / `DanhGiaRepository` xử lý | `reviews`, liên kết đơn và phòng chính | Mỗi đơn tối đa một đánh giá; combo không nhân bản đánh giá |
| Lời mời đánh giá | `review_invitations` | Hash token tách khỏi dữ liệu đánh giá công khai, cấp lại thay token cũ |
| Lượt duyệt TD-02 | `booking_override_grants` và dấu duyệt trong bookings | Cần chứng minh cấp/tiêu một lần và truy vết người quyết |
| Khoảng ngày, lựa chọn trả tiền, quyền lợi | Cột trong `bookings`, không tạo bảng cho từng giá trị | Giá trị thuộc một đơn, không cần định danh độc lập |
| Ảnh giấy tờ | Storage `guest-identification`; đơn giữ tham chiếu | Không lưu bản sao ảnh trong frontend hoặc thêm bảng cho nội dung nhị phân |

## 4. Giá trị trạng thái

`status` (kiểu `TrangThaiDatPhong` trong `src/domain/chinh-sach-dat-phong.ts`). Dòng ghi TD-13 mô tả trạng thái đã chốt cho #147:

| Giá trị | Ý nghĩa | Chiếm lịch phòng |
|---|---|---|
| cho_thanh_toan | Vừa tạo, chờ trả tiền/biên nhận, giữ 15 phút | Có, khi còn hạn |
| cho_duyet_coc | Khách chuyển khoản, chờ chủ xác minh | Có |
| da_dat | Đã xác nhận thanh toán/cọc | Có |
| da_nhan_phong | Đã check-in | Có |
| da_tra_phong | Đã check-out, hoặc đơn trả đủ không đến (kèm `completed_at`) | Không |
| da_hoan_tac (TD-13) | Đơn `da_tra_phong` đã hoàn tác. Trạng thái kết thúc, không hoàn tất lại | Không, giữ nguyên lịch đã nhả và lịch đã cấp cho đơn khác |
| da_huy | Đã hủy hoặc hết hạn giữ | Không |
| no_show | Đơn cọc 30% không đến sau 18:00 ngày nhận | Không |

`refund_status`: `chua_yeu_cau` → `cho_cap_nhat_tai_khoan` (đơn hủy có tiền hoàn) → `da_tiep_nhan_tai_khoan` → `da_hoan_tien`; `khong_hoan` khi không có tiền hoàn. Mã còn đọc giá trị cũ `da_nhan_tai_khoan` và `refunded` để tương thích dữ liệu trước đây.

## 5. Bất biến và chỗ thực thi

| Bất biến | Thực thi ở |
|---|---|
| Đơn chờ thanh toán còn hạn, chờ duyệt, đã đặt, đã nhận phòng đều chiếm lịch; không giao ngày cho cả combo (BR-04) | Kiểm sớm ở tầng domain/app (`dat-phong.service.ts`, `chinh-sach-dat-phong.ts`). CSDL chặn theo **phòng chính**: exclude constraint `bookings_no_room_overlap` trên `room_id` và `daterange(check_in, check_out, '[)')` cho bốn trạng thái chiếm lịch; trigger `expire_holds_before_room_overlap` nhả hold quá 15 phút chưa có biên nhận trước khi kiểm (`20261118_booking_no_overlap.sql`). RPC `create_booking_hold` (`20261128_booking_guest_rpc.sql`) khóa các dòng `rooms` theo thứ tự mã phòng và kiểm giao ngày cho toàn bộ phòng trong `room_ids` (kể cả hai yêu cầu đồng thời); bước 20 chặn khách INSERT trực tiếp qua REST |
| Mã đơn không trùng | Ràng buộc `bookings_booking_code_key` UNIQUE (`20261118_booking_no_overlap.sql`; dữ liệu cũ trùng xử lý bằng `20261118_don_ma_trung.sql`) |
| `rooms` chỉ đọc với ứng dụng; mọi mã trong `room_id`/`room_ids` phải có trong bản sao, phòng `is_active=false` không nhận đơn mới | Không còn policy ghi `rooms` cho anon/authenticated; `dongBoPhong.js` ghi bằng `service_role` qua RPC `sync_rooms_snapshot` (`service_role` bỏ qua RLS nên việc chỉ ghi qua RPC là quy ước của mã, không do CSDL ép). Trigger `guard_booking_room_ids` chạy khi INSERT hoặc UPDATE `room_id`/`room_ids` (`20261118_rooms_ban_sao.sql`): `TD07_ROOM_UNKNOWN` khi bất kỳ mã nào trong `room_id`/`room_ids` mới không có trong bản sao, kể cả mã đã có trên đơn từ trước; `TD07_ROOM_INACTIVE` khi mã phòng có `is_active=false`, nhưng khi UPDATE bỏ qua các mã đã có trên đơn cũ, chỉ xét mã mới thêm. Policy `manager_rooms_update` và trigger `guard_manager_room_status` cũ đã bị bỏ |
| Không tạo đơn khi bản sao phòng cũ hơn 1 giờ (TD-07) | `luat-tuoi-du-lieu-phong.ts`, `DatPhongUseCase`, `guestBookingClient.save`; phía CSDL trong `create_booking_hold` (`20261128_booking_guest_rpc.sql`) tự đọc `rooms.fetched_at`. Bước 20 chặn khách INSERT trực tiếp qua REST |
| Đọc đơn theo mã + SĐT và tìm phòng theo lịch bận không lộ dữ liệu khách (C6, #132) | RPC `get_booking_for_guest` (yêu cầu đúng cặp `booking_code` + `guest_phone`, chỉ trả cột hiển thị, bỏ `room_price`, `payment_method`, `created_at`, `receipt_url`, `receipt_upload_id`, che `guest_email` và `refund_account_number`, giữ `refund_account_holder`, ẩn PII) và `get_rooms_availability` (chỉ trả `rooms` và mảng `{check_in, check_out}` bận) trong `20261128_booking_guest_rpc.sql`. Bước 20 bỏ policy mở (A7) |
| Gửi biên nhận: `cho_thanh_toan` → `cho_duyet_coc` chỉ trong 15 phút giữ chỗ, thanh toán `bank`/`chuyen_khoan`, `deposit_paid` = 0, `receipt_url` đúng mã đơn và tệp có thật trong bucket `booking-receipts`; không đổi giá, phòng, ngày, mã đơn | Trigger `guard_manager_transfer` (`20261118_transfer_receipts.sql`) |
| Đơn `cho_duyet_coc` không sửa được biên nhận, phòng, ngày, giá; chỉ chuyển sang `da_dat`, `da_huy`, `no_show` hoặc `da_tra_phong`. `no_show` (đơn 30% sau 18:00 ngày nhận) và `da_tra_phong` (đơn 100% sau 12:00 hoặc 13:00 khi `tra_muon` ngày trả) chỉ dành cho tác vụ nền (`service_role`) | Trigger `guard_manager_transfer` |
| Chỉ quản lý duyệt `cho_duyet_coc` → `da_dat`: biên nhận có thật, `deposit_paid` cũ là 0, tiền cọc mới bằng 30% (làm tròn) hoặc 100% tổng; trigger tự đặt `deposit_percent`. Ngoài thao tác này không ai sửa `deposit_paid`; đơn chờ duyệt không được ghi số hoàn | Trigger `guard_manager_transfer` |
| Từ chối chuyển khoản (lý do "Quản lý từ chối chuyển khoản" hoặc "Biên nhận không hợp lệ") chỉ do quản lý, từ `cho_duyet_coc` sang `da_huy`, tiền cọc vẫn 0 | Trigger `guard_manager_transfer` |
| Tài khoản nhận hoàn ghi đúng một lần, chỉ cho đơn `da_huy` có `refund_amount > 0`; số tài khoản 6–20 chữ số | Trigger `guard_refund_account_once` (`20261029_refund_account_once.sql`), đồng thời kiểm ở UI `refund-account.js` |
| Ảnh CCCD chỉ JPG/PNG/WEBP, đặt tên `<booking id>/<uuid>.<đuôi>`, không ghi đè | `luat-nhan-vien.service.ts`, `staff-client.js`, policy Storage `20261028_staff_identity_storage.sql` |
| Chỉ `staff`/`manager` (JWT `authenticated` có `app_metadata.role` tương ứng) hoặc vai trò `postgres`/`service_role` được đặt giá trị quyết toán `identity_path`, `early_checkin_fee`, `late_checkout_fee`, `additional_fee`, `additional_paid`. Khi INSERT chỉ chặn nếu có giá trị khác mặc định (`identity_path` khác NULL hoặc khoản phí khác 0), nên khách vẫn tạo đơn giữ chỗ bình thường; khi UPDATE chặn mọi thay đổi các trường này | Trigger `guard_staff_booking_settlement` (`20261118_staff_booking_settlement_guard.sql`), vì RLS `bookings` vẫn cho khách ghi đơn |
| `no_show` lưu riêng, không xóa bản ghi; đơn trả đủ không bị chuyển no-show | `DatPhongUseCase.xuLyDonQuaHan()` |
| Hạn mức TD-02: tối đa 3 đơn mở cho SĐT, vượt từng lần bằng mã đúng SĐT chưa dùng | `kiemTraTaoDonTheoHanMuc` trong `src/domain/luat-han-muc-don.ts` và use case kiểm sớm; trigger `guard_booking_open_limit` khóa theo SĐT và kiểm lại khi ghi; RPC `issue_booking_override` cấp mã |
| Hold quá hạn chưa có biên nhận không chặn oan hạn mức TD-02 | `expire_holds_before_open_limit` chạy trước trigger hạn mức, dọn cho SĐT giao dịch đang chạm; chưa thay scheduler toàn hệ thống |
| Cập nhật đơn có điều kiện trạng thái cũ (tránh hai người sửa cùng lúc) | `conditionalBookingUpdate` (`staff-client.js`), tham số `expectedStatus` của `DatPhongRepository.capNhatTrangThai` |

Dữ liệu hủy kiểu cũ: một số đơn lưu JSON (`bank`, `accountNumber`, `accountHolder`, `receivedAt`, `refundStatus`…) sau chuỗi `[CANCEL_META]:` trong `guest_note`. `huyPhongRepository.js`, `refund-account.js` và trigger hoàn tiền vẫn đọc phần này; đơn mới ghi vào các cột `refund_*`.

### TD-13 · Giao kèo dữ liệu đã chốt cho #147

Migration `20261128_booking_guest_ui.sql` đi cùng PR UI #132/#147. Sau mốc A7, quyền đọc và cập nhật trực tiếp `bookings` giới hạn cho phiên nhân viên/quản lý. Giao diện khách dùng mã đơn và số điện thoại cho các RPC đọc đơn, xem lần giữ chỗ hoặc xác minh biên nhận, cập nhật thông tin trong lượt giữ, gửi biên nhận, hủy và tiếp nhận tài khoản hoàn. Khi quay lại form, khách phải hủy lượt giữ chỗ và đặt lại nếu đổi phân bổ người lớn hoặc trẻ em theo từng phòng. RPC hủy tính số tiền theo BR-01 ở CSDL, chặn từ 14:00 ngày nhận và từ chối đơn đã đặt thiếu cọc dương hoặc đơn chờ thanh toán đã có cọc. Chỉ hiển thị chuyển khoản trên bản chính theo C7. B4 được chạy sau khi policy mới đã bật trên Supabase thử.

Áp `20261128_booking_undo.sql` sau các migration quyết toán, lời mời và phần CSDL #132. `booking_undo_settings` giữ khung hiện hành; `booking_undo_window_changes` lưu lịch sử đổi khung, `booking_undo_log` lưu một dấu vết cho mỗi đơn. Chỉ quản lý đọc cấu hình và dấu vết qua RLS. Các thay đổi đi qua `set_booking_undo_window`, `undo_completed_booking` và `confirm_booking_undo_refund`. Xác nhận thực hoàn lưu mã giao dịch, mốc xác nhận, khoản khấu trừ và lý do khi có khấu trừ.

| Dữ liệu hoặc bất biến | Thiết kế thực thi theo ADR-0004 |
|---|---|
| Mốc hoàn tất | Migration mới thêm `bookings.completed_at` kiểu `TIMESTAMPTZ` nếu thiếu, điền từ `actual_check_out` khi `completed_at` còn trống. Trigger `BEFORE UPDATE` ghi `now()` khi đơn chuyển sang `da_tra_phong` từ bất kỳ đường hoàn tất nào. Đơn cũ thiếu cả hai mốc bị từ chối hoàn tác và đưa vào đối soát. |
| Khung thời gian | Bảng cấu hình một dòng, mặc định 7 ngày, có `CHECK` từ 1 đến 30 ngày. Chỉ `manager` được đổi qua RPC kiểm `auth.uid()` và vai trò của phiên. Lưu mã người đổi, thời điểm và dùng giá trị mới ngay khi xử lý yêu cầu. |
| Trạng thái và dấu vết hoàn tác | RPC dành cho `manager` khóa đơn trong giao dịch, kiểm mốc, thời hạn và lý do rồi chuyển sang `da_hoan_tac`. Bảng dấu vết có `UNIQUE(booking_id)`, ghi người thực hiện, thời điểm, lý do và đơn từng được cấp lời mời hay chưa. CSDL từ chối hoàn tất lại hoặc ghi trực tiếp từ phiên khách để hủy hay ghi đè thông tin hoàn tiền. |
| Hoàn tiền và đối soát | Mở luồng hoàn tiền hiện có cho cả `da_huy` và `da_hoan_tac`. Khi hoàn tác, lưu toàn bộ tiền thực thu vào `refund_amount` và đặt `refund_status = cho_cap_nhat_tai_khoan`. Giữ quy tắc tiếp nhận tài khoản một lần theo đường hợp lệ. Lưu `refund_deduction` kèm lý do nếu có. Chỉ tính giảm thu ròng khi `refund_status = da_hoan_tien` và có `refund_transaction_code`. |

## 6. Quyền truy cập (RLS)

| Đối tượng | Quyền |
|---|---|
| `rooms` | SELECT công khai; không có policy ghi cho anon/authenticated sau `20261118_rooms_ban_sao.sql`; RPC `sync_rooms_snapshot` chỉ cấp cho `service_role`; từ `20261130_rooms_revoke_write.sql` anon/authenticated chỉ còn quyền bảng `SELECT` (cùng `REFERENCES`, `TRIGGER`), ghi qua REST bị từ chối 42501 |
| `bookings` | Sau bước 20, khách (kể cả phiên authenticated không có vai trò nhân viên/quản lý) thao tác qua RPC. Chỉ còn policy SELECT và UPDATE cho phiên đã xác thực có vai trò staff/manager. Các trigger nghiệp vụ vẫn kiểm thao tác cập nhật. |
| `reviews`, `review_invitations` | RLS bật, thu hồi quyền trực tiếp anon/authenticated; đọc/gửi qua RPC xác minh lời mời, tạo lời mời yêu cầu staff/manager |
| `booking_override_grants` | RLS bật, thu hồi quyền trực tiếp anon/authenticated; chỉ RPC quản lý và trigger truy cập theo thiết kế |
| `storage.objects` bucket `guest-identification` | INSERT, SELECT, DELETE cho `staff`/`manager`; không có UPDATE |
| `storage.objects` bucket `booking-receipts` | INSERT và UPSERT trong thao tác upload cho anon/authenticated trên đường dẫn cố định của đúng một đơn giữ chỗ còn hạn; chỉ `staff`/`manager` đọc nội dung; khách không có quyền DELETE |

Bảng quyền mô tả trạng thái sau khi áp đủ migration tới bước 23. Các policy mở cho SELECT, INSERT, UPDATE và DELETE trên `bookings` đã được gỡ. Khi kiểm một môi trường cụ thể, đối chiếu migration đã áp và policy hiện hành. Mục 10 ghi các sai lệch lịch sử.

## 7. Truy cập dữ liệu trong mã

| Tệp | Vai trò |
|---|---|
| `src/infra/phongRepository.js` | Đọc phòng |
| `src/infra/dongBoPhong.js` | TD-07: đồng bộ bản sao `rooms` qua RPC `sync_rooms_snapshot` bằng khóa `service_role`; chạy tay bằng `node`. Lịch #131 chạy qua Edge Function `dong-bo-phong` mỗi 15 phút |
| `src/infra/apiPhongClient.js`, `src/infra/boGioiHanGoi.js` | Bộ chuyển API phòng ngoài (`API_PHONG_URL`), chuẩn hóa bản ghi; giới hạn 60 lệnh/phút dùng chung trong một tiến trình |
| `src/infra/apiPhongGia.js` | Bản giả API phòng cho chạy thử và test; không gọi dịch vụ thật |
| `src/ui/room-replica-client.js` | Trình duyệt đọc bản sao `rooms` kèm `fetched_at` qua REST; không gọi API ngoài, không ghi phòng |
| `src/ui/booking-receipts.js` | Đường dẫn và URL đã ký (300 giây) cho biên nhận trong bucket `booking-receipts` |
| `src/infra/datPhongRepository.js` | Tạo, đọc (theo id, mã, phòng), cập nhật trạng thái, check-in/out, xóa đơn |
| `src/infra/huyPhongRepository.js` | Hủy đơn, tính hoàn, tiếp nhận tài khoản, ghi hoàn xong; đọc cả `[CANCEL_META]` |
| `src/infra/nhanVienRepository.js` | `NhanVienRepository` đọc và cập nhật đơn, tải lên và đọc ảnh CCCD (signed URL 300 giây) |
| `src/infra/quanLyRepository.js` | `QuanLyRepository` đọc phòng, danh sách đơn và báo cáo doanh thu/lấp đầy, cấp mã Smart Lock |
| `src/infra/danhGiaRepository.js`, `src/ui/review-rpc.js` | Gọi RPC tạo lời mời, đọc ngữ cảnh, gửi/đọc đánh giá; không INSERT trực tiếp bảng reviews |
| `src/ui/booking-submit.js` | Điều phối gửi đơn một lần, dùng lại mã đơn khi thử lại và chỉ chuyển bước sau phản hồi ghi thành công |
| `src/infra/xuLyDonQuaHan.js` | Điểm vào Node chạy tay, cần `dist/` đã build. Lịch #131 gọi hàm PostgreSQL `xu_ly_don_qua_han()` mỗi phút |
| `src/ui/App.jsx`, `src/ui/guest-booking-client.js` | `App.jsx` điều phối đặt phòng qua `guestBookingClient`; adapter gọi các RPC `get_guest_booking_attempt`, `create_booking_hold`, `update_guest_booking_hold` và `submit_guest_booking_receipt`; trang kết quả `RoomResultsPage` gọi `get_rooms_availability` qua `readResultRooms` (`src/ui/room-replica-client.js`) và `guestBookingClient.rpc` |
| `src/ui/pages/BookingLookupPage.jsx` | `BookingLookupPage` (`#tra-cuu-don`, FR-04) chỉ gọi `get_booking_for_guest` để khách xem đơn bằng mã đơn + SĐT |
| `src/ui/pages/CancellationPage/CancellationPage.jsx`, `src/ui/refund-account.js` | `CancellationPage` gọi `get_booking_for_guest` và `cancel_guest_booking`; `refund-account.js` gọi `submit_guest_refund_account` |
| `src/ui/staff-operations.js`, `src/ui/staff-client.js` | Operations điều phối nghiệp vụ nhân viên; client gọi Auth/REST và Storage |
| `src/ui/manager-operations.js`, `src/ui/manager-repository.js` | Operations dùng `LuatQuanLyCore` để áp dụng luật quản lý. Repository trình duyệt gọi Auth/REST/RPC |
| `src/domain/luat-quan-ly.service.ts` | `LuatQuanLyService` kế thừa `LuatQuanLyCore` và được `LuatDatPhongModule` đăng ký làm provider |
| `tests/support/supabase-memory.cjs` | Bộ đôi Supabase trong bộ nhớ cho test; không kiểm chứng PostgreSQL, RLS hay trigger |

## 8. Lệch giữa mã và schema (cần xử lý)

- #129 đồng bộ tiếp nhận và duyệt chuyển khoản thành `cho_duyet_coc`. Migration `20261118_transfer_receipts.sql` tạo bucket riêng tư `booking-receipts`, kiểm tệp và hạn giữ trong trigger, chỉ cho quản lý ghi tiền lúc duyệt. Cần áp dụng migration trên môi trường kiểm thử sau review để nghiệm thu quyền thật.
- Migration `20261128_booking_undo.sql` thêm `completed_at` cho bảng cũ và điền từ `actual_check_out` khi có dữ liệu. Đơn hoàn tất thiếu mốc xuất hiện trong view `booking_undo_reconciliation` dành cho quản lý.
- `staff-operations.js` cần các cột `identity_path`, `early_checkin_fee`, `late_checkout_fee`, `additional_paid`. Migration `20261118_staff_booking_settlement.sql` bổ sung chúng. CSDL kiểm thử và các CSDL đã dựng cần có migration này trước khi nghiệm thu nhận/trả phòng. Policy truy cập `bookings` và Storage vẫn theo cấu hình riêng của từng môi trường.
- **C15 / #173 (FR-12).** Cổng nhân viên và repository Node ghi `<id>/<uuid>.<đuôi>` (JPG/PNG/WEBP) vào `bookings.identity_path`. Khi đọc, cả hai ưu tiên đường dẫn đã lưu và dùng `<id>/identity-card` cho đơn cũ chưa lưu đường dẫn. Các ảnh cũ giữ nguyên tại chỗ. Khi PATCH bị từ chối xác định, xóa ảnh vừa tải nếu phiên còn quyền Storage. Khi chưa rõ PATCH đã ghi hay chưa, đọc lại `identity_path` trước khi xóa. Nếu chưa xác minh được, đối chiếu ảnh mồ côi với đường dẫn đã lưu và đường dẫn cố định của đơn cũ trước khi dọn qua Storage.
- PR #114 đã gom cấu hình Supabase: `App.jsx` dùng `guestBookingClient` và biến Vite, không còn URL/key ghi cứng. Vẫn cần kiểm cấu hình FE/Node trỏ cùng dự án ở từng môi trường.
- Mặc định CSDL `status = 'da_dat'` khác giá trị repository ghi khi tạo (`cho_thanh_toan`); bản ghi INSERT thiếu `status` trực tiếp vào bảng sẽ vào thẳng `da_dat`. RPC `create_booking_hold` (`20261128_booking_guest_rpc.sql`) luôn tạo đơn ở trạng thái `cho_thanh_toan`, tự tính `total_price` và tiền cọc từ `rooms.price` cùng phụ thu BR-03 theo từng phòng (bỏ qua giá client gửi), khóa và kiểm giao ngày mọi phòng trong `room_ids`, kiểm `rooms.fetched_at` <= 1 giờ. PR phần CSDL của #132 đã bổ sung RPC và sửa `DatPhongUseCase.datPhong` tính phụ thu BR-03 theo từng phòng khớp `guest-pricing.js`; PR UI #190 đã chuyển các thao tác khách sang RPC, còn bước 20 bỏ policy mở trên `bookings`.
- **C16 / #173.** Bucket riêng tư `booking-receipts` giới hạn một biên nhận hiện hành mỗi đơn, tối đa 10.485.760 byte (10 MB), MIME JPG/PNG/PDF. Trong thời gian giữ chỗ, tệp hợp lệ mới thay nội dung tại cùng đường dẫn qua Storage upsert. Khi đã gửi quản lý đối chiếu, khóa biên nhận theo #129.
- **#206.** Trên production tồn tại ba hàm không có trong kho (`public.validate_booking_claim()`, `public.release_booking_claims()`, `public.log_initial_booking()`), chưa rõ nguồn gốc (#170 A3 ghi chú 2, #180 mục 4.5); cả ba là hàm trigger nhưng không gắn trigger nào và các bảng được tham chiếu trong thân hàm không tồn tại. Migration `20261201_thu_hoi_ham_la.sql` thu hồi `EXECUTE` của `PUBLIC`/`anon`/`authenticated` và cố định `search_path = ''`, không xóa hay đổi thân hàm; `service_role` vẫn giữ `EXECUTE`.

## 9. Di trú

Thứ tự áp dụng trên dự án Supabase (chủ dự án tự chạy trong SQL Editor sau khi review, agent không chạy):

1. `src/infra/schema.sql` — chỉ phần CREATE TABLE và RLS khi dựng mới; với bảng đang có thì chỉ chạy khối `ALTER TABLE … ADD COLUMN IF NOT EXISTS` ở cuối, không chạy lại phần nạp dữ liệu mẫu.
2. Áp `migrations/20261028_booking_additional_fee.sql` và `migrations/20261118_staff_booking_settlement.sql` để bổ sung các cột nhận/trả phòng. Sau đó áp `migrations/20261118_staff_booking_settlement_guard.sql` để giới hạn ghi đường dẫn ảnh, phụ thu theo giờ, phụ thu phát sinh và tiền thu thêm cho staff/manager hoặc vai trò quản trị tin cậy.
3. `migrations/20261028_staff_identity_storage.sql` (migration chỉ tạo policy, không tạo bucket `guest-identification`)
4. `migrations/20261029_manager_access.sql`
5. `migrations/20261029_refund_account_once.sql`
6. `migrations/20261103_booking_open_limit.sql` (đọc preflight trước)
7. `migrations/20261104_booking_expire_holds.sql`
8. `migrations/20261106_reviews.sql`
9. `migrations/20261107_review_rpc.sql`
10. `migrations/20261108_td02_kiem_chuoi_trang.sql`
11. `migrations/20261109_kiem_chuoi_trang.sql` (sau manager access và review RPC)
12. `migrations/20261118_transfer_receipts.sql` (#129, sau bước 11)
13. `migrations/20261118_booking_no_overlap.sql` (#128, sau `20261104_booking_expire_holds.sql` và `20261108_td02_kiem_chuoi_trang.sql`; chỉ khi preflight báo `R128_PREFLIGHT_CODE`, đối chiếu dữ liệu, áp `20261118_don_ma_trung.sql` rồi chạy lại bước 13)
14. `migrations/20261118_rooms_ban_sao.sql` (#135, thêm `fetched_at`, trigger `guard_booking_room_ids` và RPC `sync_rooms_snapshot`)
15. `migrations/20261124_xu_ly_don_qua_han.sql` (#131, sau bước 12 và 14)
16. `migrations/20261124_lich_dong_bo_phong.sql` (#131, sau bước 15 và sau khi cấu hình Edge Function + Vault secrets)
17. `migrations/20261125_current_booking_receipt.sql` (#173, sau bước 12)
18. `migrations/20261128_booking_guest_rpc.sql` (#132 phần CSDL, sau bước 6, 10, 13, 14 và 17; giữ nguyên policy `bookings` cho tới bước 20)
19. `migrations/20261128_booking_undo.sql` (#147 phần CSDL, sau bước 2, 9 và 18; thêm `completed_at`, RPC `undo_completed_booking`)
20. `migrations/20261128_booking_guest_ui.sql` (#132/#147 phần UI, sau bước 19; bỏ các policy `bookings` mở cho mọi người, chỉ còn `bookings_staff_read`, `bookings_staff_update`. UI trên main từ PR #190 đã gọi RPC của bước 18–20, nên môi trường chưa áp ba bước này thì luồng khách lỗi)
21. `migrations/20261130_booking_guest_receipt_status.sql` (#171, sau bước 20 và trước khi triển khai trang tra cứu; thêm cờ `has_receipt` vào RPC đọc đơn, giữ hợp đồng trang hủy và không trả đường dẫn tệp)
22. `migrations/20261130_rooms_select_grant.sql` (#192, sau bước 14; chỉ cấp `SELECT` trên `rooms` cho `anon`, `authenticated`, không cấp quyền ghi)
23. `migrations/20261130_rooms_revoke_write.sql` (#192, sau bước 22; thu hồi `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE` trên `rooms` của `anon`, `authenticated` để REST từ chối ghi bằng 42501 thay vì trả 200 với 0 dòng; `sync_rooms_snapshot` là `security definer` nên không bị ảnh hưởng)
24. `migrations/20261130_guest_undo_refund_details.sql` (#193, PR #199, sau bước 19 và bước 21 của PR #197). Áp hai migration RPC theo đúng thứ tự bước 21 rồi bước 24 để giữ `has_receipt` kiểu boolean và bổ sung `additional_paid`, `refund_deduction_reason` cho đơn hoàn tác. RPC tiếp tục ẩn đường dẫn biên nhận và không đổi cách tính tiền hoàn.
25. `migrations/20261201_thu_hoi_ham_la.sql` (#206, độc lập với các bước khác; chỉ tác động khi ba hàm `validate_booking_claim`, `release_booking_claims`, `log_initial_booking` tồn tại, không có thì không làm gì; thu hồi `EXECUTE` của `PUBLIC`/`anon`/`authenticated`, cố định `search_path = ''`, không drop, không đổi thân hàm).
26. `migrations/20261209_confirm_cancel_refund.sql` (#221, sau bước 19). Thêm RPC `confirm_booking_cancel_refund(p_booking_id, p_transaction_code)` chỉ cho manager, ghi `da_hoan_tien`, `refund_completed_at`, `refund_transaction_code` cho đơn `da_huy` đã tiếp nhận tài khoản và có `refund_amount > 0`. Trigger `guard_refund_completion` từ chối (42501) mọi lần ghi thẳng ba cột này hoặc chuyển `refund_status` vào/ra trạng thái đã hoàn (`da_hoan_tien` hoặc giá trị cũ `refunded`) từ phiên `authenticated`/`anon`, kể cả qua policy `bookings_staff_update`. Trigger so `current_user` với chủ hai RPC xác nhận hoàn; trên Supabase chủ là `postgres`, nên mọi hàm SECURITY DEFINER do `postgres` sở hữu cũng ghi được ba cột này. Hiện chưa hàm nào khác ghi chúng; thêm RPC mới ghi các cột này thì phải xem lại trigger.

### Kiểm đồng bộ phòng sau bước 16 và trước bước 18

1. Trong SQL Editor của môi trường đang áp, xác nhận job `dong-bo-phong` trong `cron.job` đang bật và lịch là `*/15 * * * *`. Chờ một lượt theo lịch sau khi cấu hình.
2. Trong Supabase, mở log Edge Function `dong-bo-phong` và xác nhận request của lượt đó trả HTTP 200. Trạng thái thành công của `cron.job_run_details` chỉ xác nhận đã xếp yêu cầu HTTP vào hàng đợi.
3. Kiểm tra dấu thời gian của từng phòng đang hoạt động. Cần có ít nhất một phòng, tất cả phòng dự kiến bán có `fetched_at` được cập nhật bởi lượt đồng bộ vừa kiểm và còn trong một giờ.

```sql
select id, fetched_at,
       fetched_at is not null and fetched_at >= now() - interval '1 hour' as con_moi
from public.rooms
where is_active
order by id;
```

Ghi giờ lượt đồng bộ và kết quả kiểm. Nếu job chưa chạy, HTTP lỗi, thiếu phòng hoặc còn bản ghi không đạt, kiểm cấu hình Edge Function và Vault rồi lặp lại trước khi áp bước 18.

### Chuẩn bị dữ liệu cũ cho #129

Người phụ trách CSDL thực hiện trước khi áp migration, trong thời gian tạm dừng ghi đơn từ ứng dụng cũ:

1. Đối chiếu các đơn `cho_duyet_coc` với quản lý và lấy lại tệp gốc. Nếu có đơn cũ, lưu nguyên dữ liệu trước khi sửa đường dẫn bằng truy vấn dưới đây.
2. Tạo bucket **riêng tư** `booking-receipts` trong Storage Dashboard nếu chưa có. Tải tệp đã đối chiếu bằng Dashboard hoặc Storage API của người quản trị theo đường dẫn `<booking_code>/<uuid>.jpg|png|pdf`. PostgreSQL chỉ lưu đường dẫn. Dùng Storage để lưu và kiểm tra tệp.
3. Theo từng ID còn `cho_duyet_coc`, cập nhật `bookings.receipt_url` thành đường dẫn đã tải. Giữ nguyên trạng thái và các trường tiền. Nếu thiếu tệp gốc hoặc chưa đối soát được, tiếp tục xử lý đơn cũ trước khi áp.
4. Chạy migration chính trên môi trường kiểm thử và kiểm quản lý mở tệp, nhập số tiền đối chiếu, duyệt được đơn. Migration dừng toàn bộ nếu còn đơn chờ duyệt thiếu tệp hợp lệ.

```sql
select id, booking_code, receipt_url
from public.bookings where status = 'cho_duyet_coc';
```

```sql
begin;
lock table public.bookings in share row exclusive mode;
create table if not exists public.bookings_pre129_pending as
select id, booking_code, deposit_paid, refund_amount, refund_deduction, receipt_url
from public.bookings where status = 'cho_duyet_coc';
alter table public.bookings_pre129_pending enable row level security;
revoke all on table public.bookings_pre129_pending from public, anon, authenticated, service_role;
commit;
```

Migration giữ bản sao ban đầu nếu đã tạo, hoặc tự tạo khi chưa có. Sau bước kiểm biên nhận, migration đưa tiền cọc, số tiền hoàn và khấu trừ về 0. Quản lý duyệt và ghi tiền đã đối chiếu theo quy trình thường.

Trigger dành chuyển vắng mặt và kết thúc giữ lịch của đơn `cho_duyet_coc` cho tác vụ nền dùng quyền CSDL `service_role` hoặc kết nối trực tiếp dưới chủ hàm trigger. Theo BR-01, đơn chưa nhận phòng khai chuyển 30% chuyển `no_show` sau 18:00 ngày nhận. Đơn khai chuyển 100% kết thúc ở mốc 12:00 ngày trả hoặc 13:00 khi chọn `tra_muon`, theo giờ Việt Nam. Tiền đã xác minh vẫn bằng 0. Lịch chạy tác vụ thuộc #131.

Migration #129 cấp INSERT tệp vào hold còn hạn và SELECT cho nhân viên/quản lý. Schema `booking_receipts_private` chỉ chứa hàm nội bộ, giữ ngoài danh sách Exposed schemas của Data API. Trên môi trường đang có, người phụ trách kiểm các policy Storage đã cài để xác nhận quyền đọc và ghi của bucket.

### #173 — thay biên nhận và dọn tệp mồ côi

Áp `20261125_current_booking_receipt.sql` sau migration #129, trên phiên bản Storage có `storage.allow_only_operation` và hỗ trợ `x-metadata`. Migration giữ các biên nhận UUID đã được đơn tham chiếu. **Áp migration trước khi bật UI mới.** Trên môi trường cách ly, dừng bản UI cũ, chờ các hold đang mở hết hạn, áp migration rồi mới bật UI mới. UI mới cần cột `receipt_upload_id`. Giữ bucket ở chế độ không lưu lịch sử phiên bản. Storage upsert chỉ thay nội dung sau khi tệp mới được chấp nhận và Storage chịu trách nhiệm xóa nội dung cũ. Cột `receipt_upload_id` nhận diện lượt gửi để đối chiếu khi thử lại và ngăn một phiên xác nhận nhầm tệp vừa bị phiên khác thay.

Trước khi áp lên môi trường dùng thật, kiểm trực tiếp qua Storage API của Supabase cách ly: tải biên nhận mới, thay PNG bằng PDF, gửi từ hai tab đồng thời và thử tệp 10.485.761 byte. Xác nhận tệp hợp lệ mở được bằng tài khoản nhân viên, nội dung cũ được dọn và chỉ mã lượt hiện hành gửi được. Ghi kết quả vào log PR.

Để dọn tệp mồ côi, đối chiếu danh sách đối tượng trong bucket với toàn bộ `bookings.receipt_url`. Chỉ chọn tệp không được đơn nào tham chiếu và thuộc đơn đã hết hold hoặc không còn tồn tại. Kiểm lại điều kiện ngay trước khi xóa qua Storage Dashboard hoặc Storage API. Nếu Storage báo lỗi dọn nội dung phiên bản đã bị thay, người phụ trách đối chiếu nhật ký và xử lý qua công cụ Storage. Xóa bản ghi trong `storage.objects` bằng SQL sẽ để lại nội dung tệp.

Luồng hủy (FR-05, UC-02) đọc đơn theo mã và đọc tên, ảnh phòng từ bản sao `rooms`. Trang dùng dữ liệu đã lưu và chính sách hoàn cọc hiện hành. TD-07 dùng cùng câu báo bản sao quá một giờ ở use case và adapter khách.

Khi review migration thay đổi `bookings`, N02-A hoặc N02-C chạy harness PostgreSQL offline cùng với `npm test`. Thay đối số bằng đường dẫn đến package PGlite cài ngoài kho.

```powershell
node tests/support/transfer-receipts-postgres.cjs "<đường dẫn đến @electric-sql/pglite>"
```

Đơn đã thanh toán mà `deposit_percent` không phải 30 hoặc 100 (dữ liệu tạo trước khi có cột) bị `xuLyDonQuaHan()` bỏ qua kèm cảnh báo "Thiếu tỷ lệ thanh toán, cần quản lý xác minh"; mã không suy tỷ lệ từ số tiền.

Tác vụ cũng cảnh báo và bỏ qua từng đơn có quyền lợi hoặc ngày không hợp lệ để quản lý đối soát. Các đơn hợp lệ trong cùng lượt vẫn được xử lý.

## 10. Lưu ý preflight và hồ sơ môi trường từ main

Chủ dự án xem phần ALTER TABLE của `src/infra/schema.sql` và các migration riêng trước khi dùng UI cập nhật. Không chạy lại dữ liệu mẫu để nâng cấp bảng đang có. Agent không thực thi trên CSDL thật; test repository dùng bộ đôi trong bộ nhớ. Kiểm SQL TD-02 bằng PostgreSQL WASM trong bộ nhớ chỉ xác nhận trên bảng tối thiểu/JWT giả lập, chưa thay nghiệm thu toàn bộ schema/RLS của Supabase.

Dữ liệu cũ thiếu deposit_percent cần người quản lý xác minh, không suy đoán tỷ lệ chỉ từ số tiền. Sau bước 15, job `xu-ly-don-qua-han` của `pg_cron` gọi `public.xu_ly_don_qua_han()` mỗi phút để xử lý giữ chỗ hết hạn, no-show và hoàn thành đơn trả đủ không đến. Điểm vào Node chỉ dùng khi chạy tay.

Migration TD-02 ở `src/infra/migrations/20261103_booking_open_limit.sql` có bước kiểm trước: nếu số điện thoại cũ sai định dạng hoặc đã có hơn 3 đơn mở trên một số thì dừng toàn bộ transaction để người phụ trách CSDL đối chiếu dữ liệu. Kiểm hạn mức bỏ qua hold `cho_thanh_toan` đã đủ 15 phút chưa có biên nhận, kể cả biên nhận chỉ có ký tự trắng; hold thiếu `created_at`, còn hạn hoặc có biên nhận vẫn được tính. Bước này không tự thay đổi trạng thái dữ liệu cũ. Các số hợp lệ có khoảng trắng được chuẩn hóa trước khi tạo chỉ mục.

Người phụ trách CSDL cần áp lần lượt `20261103_booking_open_limit.sql` → `20261104_booking_expire_holds.sql` → `20261108_td02_kiem_chuoi_trang.sql` trước khi bật luồng tạo/cập nhật đơn; trigger chỉ dọn hold quá hạn cho SĐT được giao dịch liên quan chạm tới. Tệp cuối thống nhất cách kiểm biên nhận chứa tab hoặc xuống dòng với repository/UI. Nếu các migration đầu đã áp, việc sửa preflight trong kho không tự cập nhật CSDL và không yêu cầu chạy lại migration cũ; người phụ trách đối chiếu trạng thái từng môi trường và áp phần còn thiếu theo quy trình của nhóm. Hạng mục #82 chưa xác nhận migration 20261108 đã được áp trên dự án thật.

Ngày 2026-11-08, N02-C đã áp hai migration TD-02 lên project SE100, sau khi hủy 166 đơn thử vượt hạn mức. Trạng thái cũ của các đơn đó lưu ở bảng `td02_bookings_truoc_don`, bảng này không thuộc thiết kế và sẽ xóa khi nhóm không cần đối chiếu nữa. CSDL SE100 không có policy DELETE trên `bookings` dù `schema.sql` có khai báo, nên khóa anon không xóa được đơn.

Đoạn ghi ngày 08/11 là hồ sơ của nhóm được giữ từ main, không phải thao tác đã thực hiện trong phiên ghép tài liệu ngày 12/11. Không chạy lại migration đã áp chỉ vì nhánh tài liệu được cập nhật.
