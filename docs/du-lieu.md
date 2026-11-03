# Thiết kế dữ liệu

Tài liệu mô tả dữ liệu đúng theo mã trên nhánh `main`: `src/infra/schema.sql`, các tệp trong `src/infra/migrations/`, repository ở `src/infra/` và chỗ UI ghi thẳng vào Supabase (`src/ui/`). Chính sách nghiệp vụ chi tiết nằm ở `docs/chinh-sach-dat-phong.md`.

## 1. Nơi lưu trữ

| Nơi lưu | Nội dung | Ai đọc/ghi |
|---|---|---|
| Supabase PostgreSQL, bảng `rooms` | 9 phòng Nook 1–9 (dữ liệu mẫu trong `schema.sql`) | Khách đọc; quản lý cập nhật |
| Supabase PostgreSQL, bảng `bookings` | Đơn đặt phòng, vòng đời, hoàn tiền, phụ thu | Khách tạo/đọc; nhân viên, quản lý cập nhật |
| Supabase Storage, bucket `guest-identification` | Ảnh CCCD/hộ chiếu lúc check-in | Chỉ tài khoản Auth có `app_metadata.role` là `staff` hoặc `manager` |
| Supabase Auth | Tài khoản nhân viên, quản lý; vai trò ở `app_metadata.role` | Đăng nhập ở `StaffLoginPage`, `ManagerLoginPage` |
| Trình duyệt (`localStorage`/`sessionStorage`) | Phiên đăng nhập `knock_staff_session`, `knock_manager_session` | `staff-client.js`, `manager-repository.js`; vai trò luôn xác minh lại qua `/auth/v1/user`, không tin bản lưu cục bộ |

Kết nối: phía Node dùng `src/infra/supabaseClient.js` (`SUPABASE_URL`, `SUPABASE_KEY` hoặc `SUPABASE_ANON_KEY` trong `.env`); phía trình duyệt dùng `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (`src/ui/staff-client.js`). Không có biến cấu hình thì `supabase = null` và repository ném lỗi "Chưa kết nối CSDL Supabase".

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
| is_active | BOOLEAN | TRUE (migration manager đổi thành NOT NULL) | Phòng đang mở bán; `false` là quản lý khóa phòng |
| created_at | TIMESTAMPTZ | NOW() | |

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
| receipt_url | TEXT | | Biên nhận chuyển khoản; bản UI hiện tại chỉ lưu tên tệp minh họa |
| deposit_percent | INT | NULL | 30 hoặc 100 do khách chọn; repository ghi 100 nếu không truyền; NULL ở dữ liệu cũ chưa xác minh |
| deposit_paid | NUMERIC | 0 | Tiền đã trả; 0 khi chờ thanh toán/chờ duyệt |
| benefit | TEXT | NULL | `nhan_som` hoặc `tra_muon`, chỉ một giá trị, chỉ với đơn trả đủ 100% |
| additional_fee | NUMERIC NOT NULL | 0 | Phụ thu phát sinh khi quyết toán check-out (migration `20261028_booking_additional_fee.sql`) |
| smart_lock_code | TEXT | | Mã khóa cửa do quản lý cấp (`QuanLyRepository.capPhatSmartLock`) |

### Vòng đời

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| status | TEXT | `'da_dat'` (repository ghi `cho_thanh_toan` khi tạo) | Xem mục 4 |
| created_at | TIMESTAMPTZ | NOW() | Bắt đầu hạn giữ 15 phút của đơn chờ thanh toán |
| actual_check_in, actual_check_out | TIMESTAMPTZ | | Thời điểm thực tế do lễ tân xác nhận |
| completed_at | TIMESTAMPTZ | | Kết thúc giữ phòng của đơn trả đủ mà khách không đến; không giả tạo `actual_check_in` |
| cancelled_at, cancellation_reason | TIMESTAMPTZ, TEXT | | Thời điểm, lý do hủy / hết hạn / no-show / quản lý từ chối chuyển khoản |

### Hoàn tiền

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| refund_amount, refund_deduction | NUMERIC | 0 | Tiền hoàn và phần giữ lại |
| refund_status | TEXT | `'chua_yeu_cau'` | Theo dõi hoàn tiền tách khỏi `status` (mục 4) |
| refund_bank, refund_account_number, refund_account_holder | TEXT | | Tài khoản khách nhận hoàn; chỉ ghi được **một lần** |
| refund_received_at | TIMESTAMPTZ | | Lúc tiếp nhận tài khoản (trigger tự đặt) |
| refund_completed_at, refund_transaction_code | TIMESTAMPTZ, TEXT | | Lúc chuyển hoàn xong và mã giao dịch |

## 4. Giá trị trạng thái

`status` (kiểu `TrangThaiDatPhong` trong `src/domain/chinh-sach-dat-phong.ts`):

| Giá trị | Ý nghĩa | Chiếm lịch phòng |
|---|---|---|
| cho_thanh_toan | Vừa tạo, chờ trả tiền/biên nhận, giữ 15 phút | Có, khi còn hạn |
| cho_duyet_coc | Khách chuyển khoản, chờ chủ xác minh | Có |
| da_dat | Đã xác nhận thanh toán/cọc | Có |
| da_nhan_phong | Đã check-in | Có |
| da_tra_phong | Đã check-out, hoặc đơn trả đủ không đến (kèm `completed_at`) | Không |
| da_huy | Đã hủy hoặc hết hạn giữ | Không |
| no_show | Đơn cọc 30% không đến sau 18:00 ngày nhận | Không |

`refund_status`: `chua_yeu_cau` → `cho_cap_nhat_tai_khoan` (đơn hủy có tiền hoàn) → `da_tiep_nhan_tai_khoan` → `da_hoan_tien`; `khong_hoan` khi không có tiền hoàn. Mã còn đọc giá trị cũ `da_nhan_tai_khoan` và `refunded` để tương thích dữ liệu trước đây.

## 5. Bất biến và chỗ thực thi

| Bất biến | Thực thi ở |
|---|---|
| Đơn chờ thanh toán còn hạn, chờ duyệt, đã đặt, đã nhận phòng đều chiếm lịch; không giao ngày cho cả combo (BR-04) | Tầng domain/app (`dat-phong.service.ts`, `chinh-sach-dat-phong.ts`). **Không có trigger CSDL** bảo vệ việc trùng lịch; hai yêu cầu đặt cùng lúc vẫn có thể cùng ghi |
| Chỉ quản lý đổi `rooms.is_active`; không khóa phòng đang có đơn hiệu lực chưa trả | Trigger `guard_manager_room_status` + policy `manager_rooms_update` (`20261029_manager_access.sql`) |
| Chỉ quản lý duyệt chuyển khoản `cho_thanh_toan` → `da_dat`, đơn phải có biên nhận, `deposit_paid` cũ là 0, tiền cọc mới bằng 30% (làm tròn) hoặc 100% tổng; ngoài thao tác này không ai sửa `deposit_paid` | Trigger `guard_manager_transfer` |
| Từ chối chuyển khoản chỉ khi đơn đang `cho_thanh_toan`, chưa trả cọc, và chuyển sang `da_huy` | Trigger `guard_manager_transfer` |
| Tài khoản nhận hoàn ghi đúng một lần, chỉ cho đơn `da_huy` có `refund_amount > 0`; số tài khoản 6–20 chữ số | Trigger `guard_refund_account_once` (`20261029_refund_account_once.sql`), đồng thời kiểm ở UI `refund-account.js` |
| Ảnh CCCD chỉ JPG/PNG/WEBP, đặt tên `<booking id>/<uuid>.<đuôi>`, không ghi đè | `luat-nhan-vien.service.ts`, `staff-client.js`, policy Storage `20261028_staff_identity_storage.sql` |
| `no_show` lưu riêng, không xóa bản ghi; đơn trả đủ không bị chuyển no-show | `DatPhongUseCase.xuLyDonQuaHan()` |
| Cập nhật đơn có điều kiện trạng thái cũ (tránh hai người sửa cùng lúc) | `conditionalBookingUpdate` (`staff-client.js`), tham số `expectedStatus` của `DatPhongRepository.capNhatTrangThai` |

Dữ liệu hủy kiểu cũ: một số đơn lưu JSON (`bank`, `accountNumber`, `accountHolder`, `receivedAt`, `refundStatus`…) sau chuỗi `[CANCEL_META]:` trong `guest_note`. `huyPhongRepository.js`, `refund-account.js` và trigger hoàn tiền vẫn đọc phần này; đơn mới ghi vào các cột `refund_*`.

## 6. Quyền truy cập (RLS)

| Đối tượng | Quyền |
|---|---|
| `rooms` | SELECT công khai; UPDATE chỉ `authenticated` có vai trò `manager` (sau migration manager) |
| `bookings` | SELECT, INSERT, UPDATE, DELETE đều `USING (true)` cho mọi người |
| `storage.objects` bucket `guest-identification` | INSERT, SELECT, DELETE cho `staff`/`manager`; không có UPDATE |

Giới hạn đã biết: policy của `bookings` còn mở rộng vì luồng khách ghi trực tiếp qua REST. Các trigger chỉ chặn những thao tác quản lý và hoàn tiền nêu trên, không thay việc siết quyền toàn bảng.

## 7. Truy cập dữ liệu trong mã

| Tệp | Vai trò |
|---|---|
| `src/infra/phongRepository.js` | Đọc phòng |
| `src/infra/datPhongRepository.js` | Tạo, đọc (theo id, mã, phòng), cập nhật trạng thái, check-in/out, xóa đơn |
| `src/infra/huyPhongRepository.js` | Hủy đơn, tính hoàn, tiếp nhận tài khoản, ghi hoàn xong; đọc cả `[CANCEL_META]` |
| `src/infra/nhanVienRepository.js` | Nghiệp vụ lễ tân, upload/đọc ảnh CCCD (signed URL 300 giây) |
| `src/infra/quanLyRepository.js` | Quản lý phòng, danh sách đơn, báo cáo doanh thu/lấp đầy, smart lock |
| `src/infra/xuLyDonQuaHan.js` | Điểm vào cho scheduler: chạy `xuLyDonQuaHan()` để ghi hết hạn, no-show, hoàn thành đơn trả đủ không đến. Cần `dist/` đã build; chưa có scheduler nối vào |
| `src/ui/App.jsx`, `staff-client.js`, `staff-operations.js`, `manager-operations.js`, `refund-account.js` | UI gọi thẳng Supabase REST bằng publishable key |
| `tests/support/supabase-memory.cjs` | Bộ đôi Supabase trong bộ nhớ cho test; không kiểm chứng PostgreSQL, RLS hay trigger |

## 8. Lệch giữa mã và schema (cần xử lý)

- `staff-operations.js` ghi các cột `identity_path`, `early_checkin_fee`, `late_checkout_fee`, `additional_paid` nhưng `schema.sql` và migrations **chưa tạo** các cột này. Trên CSDL dựng từ kho, check-in/check-out qua cổng nhân viên sẽ bị PostgREST từ chối. Cần thêm migration hoặc sửa mã; nhóm quyết định.
- `nhanVienRepository.js` lưu ảnh CCCD ở đường dẫn cố định `<id>/identity-card`, khác `staff-client.js` (`<id>/<uuid>.<đuôi>`). Hai luồng cùng tồn tại.
- `src/ui/App.jsx` có URL Supabase viết cứng thay cho `VITE_SUPABASE_URL`.
- Mặc định CSDL `status = 'da_dat'` khác giá trị repository ghi khi tạo (`cho_thanh_toan`); bản ghi INSERT thiếu `status` sẽ vào thẳng `da_dat`.

## 9. Di trú

Thứ tự áp dụng trên dự án Supabase (chủ dự án tự chạy trong SQL Editor sau khi review, agent không chạy):

1. `src/infra/schema.sql` — chỉ phần CREATE TABLE và RLS khi dựng mới; với bảng đang có thì chỉ chạy khối `ALTER TABLE … ADD COLUMN IF NOT EXISTS` ở cuối, không chạy lại phần nạp dữ liệu mẫu.
2. `migrations/20261028_booking_additional_fee.sql`
3. `migrations/20261028_staff_identity_storage.sql` (migration chỉ tạo policy, không tạo bucket `guest-identification`)
4. `migrations/20261029_manager_access.sql`
5. `migrations/20261029_refund_account_once.sql`

Đơn đã thanh toán mà `deposit_percent` không phải 30 hoặc 100 (dữ liệu tạo trước khi có cột) bị `xuLyDonQuaHan()` bỏ qua kèm cảnh báo "Thiếu tỷ lệ thanh toán, cần quản lý xác minh"; mã không suy tỷ lệ từ số tiền.
