# Phiếu thay đổi đã sinh — TD-07 · Dữ liệu từ hệ thống ngoài

| Ô | Nội dung |
|---|---|
| Nhóm | N02 (cụm 1, vị trí 2) |
| Hệ thống | Quản lý homestay vài phòng |
| Đợt | 2 |
| Mã đợt | 5KFB |
| Ngày chạy | 2026-11-13 · người chạy N02-B · công cụ Codex |
| Commit kho | `868c083dbe58a4d56ec06cfe872b2d6759dc4711` |
| Mã phiếu | TD-07 · theo ma trận: đợt 2, vị trí 2 |

## Hồ sơ kho dùng cho phiếu

- H1: Quản lý homestay vài phòng · `README.md:1`.
- H2: tác nhân chính Khách hàng (A01), có FR-01 đến FR-06 · `docs/yeu-cau.md:9,19-24`.
- H3: UC-01 Đặt phòng và thanh toán cọc (nút UC2) · `docs/dac-ta-UC-01.md:1`, `diagrams/use-case.mmd:11,19-22`.
- H5: `bookings` có `id`, `room_id`, `room_ids`, `check_in`, `check_out`, `status`; tham chiếu `rooms` qua hai quan hệ có bản số · `diagrams/class.mmd:5-12,141-142`. `rooms` có `id`, `name`, `price`, `standard_guests`, `max_guests`, `is_active` · `diagrams/class.mmd:14-21`.
- H6.1: đối tượng trung tâm `bookings`, vì `diagrams/state.mmd:3` nhắc đúng lớp tại `diagrams/class.mmd:5`.
- H7: trạng thái `cho_thanh_toan`, `cho_duyet_coc`, `da_dat`, `da_nhan_phong`, `da_tra_phong`, `da_huy`, `no_show` · `diagrams/state.mmd:4-10`. Luồng chính `cho_thanh_toan` → `da_dat` → `da_nhan_phong` → `da_tra_phong` · `diagrams/state.mmd:12-30,52-54`.
- Ô 1: `rooms` ở `diagrams/class.mmd:14,141-142`. Khách hàng không có use case thêm/sửa/xóa phòng; UC5 do Chủ/Quản lý làm · `diagrams/use-case.mmd:19-25`.

## Tình huống khung (nguyên văn)

Khách hàng đã có một hệ thống khác giữ <lớp ô 1>. Từ nay hệ thống của nhóm không tự lưu <lớp ô 1> nữa mà đọc từ hệ thống kia qua API. Hệ thống kia chậm và thỉnh thoảng ngừng; khi nó ngừng, người dùng vẫn phải dùng được những gì đã có.

## Tình huống may đo

Chào nhóm N02, hệ thống Quản lý homestay vài phòng của chúng tôi đã có một hệ thống khác giữ dữ liệu `rooms`. Từ nay hệ thống homestay không tự lưu, thêm, sửa hoặc xóa `rooms`, mà chỉ đọc dữ liệu đó qua API. Đơn `bookings` vẫn tham chiếu phòng chính và tổ hợp phòng để khách tìm, đặt theo UC-01. API ngoài này là tình huống giả định: trả lời trong 0,2 đến 3 giây, ngừng một lần mỗi ngày trong 10 phút không báo trước và giới hạn 60 lệnh gọi mỗi phút. Khi API ngừng, luồng chính vẫn phải dùng được dữ liệu cũ không quá 1 giờ; nếu cũ hơn 1 giờ, hãy báo rõ cho người dùng. Nhóm tự dựng bản giả API, không gọi dịch vụ thật.

## Tham số cố định

- `rooms` do hệ thống ngoài làm chủ. Hệ thống của nhóm chỉ đọc; bỏ việc thêm, sửa, xóa `rooms` trong hệ thống của nhóm.
- API ngoài (giả định) trả lời trong **0,2 đến 3 giây**; mỗi ngày ngừng **một** lần, mỗi lần **10 phút**, không báo trước; giới hạn **60** lệnh gọi mỗi phút.
- Khi API ngừng: luồng chính vẫn chạy với dữ liệu cũ không quá **1 giờ**. Dữ liệu cũ hơn 1 giờ thì báo rõ cho người dùng, không im lặng dùng tiếp.
- Nhóm tự dựng bản giả của API theo đúng các con số trên và mô tả bản giả trong ADR. Không gọi dịch vụ thật.

## Chi tiết may đo

- Ô 1 · lớp do hệ thống ngoài làm chủ: `rooms`. Danh sách ứng viên theo thứ tự `diagrams/class.mmd`: **1. `rooms`** (`:14,141-142`). `bookings` là ĐTTT, không được chọn. Các cạnh mới `PhongRepository ..> rooms` và `DatPhongRepository ..> bookings` (`:153-154`) không thêm lớp nào mà `bookings` tham chiếu. Khách hàng không có UC thêm/sửa/xóa `rooms`.
- Đường truy cập trực tiếp `rooms` trong `src/`: `src/infra/phongRepository.js:16,33,55`; `huyPhongRepository.js:35`; `nhanVienRepository.js:42,71`; `quanLyRepository.js:61,121,170`; `src/ui/manager-repository.js:78,91,113`; `src/ui/staff-client.js:91`; `src/ui/pages/LandingPage.jsx:67`, `PolicyPage.jsx:20`, `RoomResultsPage.jsx:184`.
- Cấu trúc/tham chiếu và SQL truy cập phòng trong `src/`: `src/infra/schema.sql:7,27,147,184-191,226`; `src/infra/migrations/20261029_manager_access.sql:7,11,40`, `20261106_reviews.sql:7`, `20261107_review_rpc.sql:70,116,157`, `20261109_kiem_chuoi_trang.sql:38`.
- Các tệp khác dùng đối tượng phòng do tầng đọc cung cấp: `src/ui/App.jsx:43`, `guest-pricing.js:4`, `manager-operations.js:28`, `pages/BookingPage.jsx:13`, `PaymentPage.jsx:11`, `ManagerPortal.jsx:10`, `StaffPortal.jsx:69`. Đây không phải truy cập trực tiếp bảng/API `rooms`. CSS hoặc điều hướng chỉ chứa chữ `rooms` không tính là đường dữ liệu.

## Giá trị trung gian để kiểm lại

- K = `N02-5KFB`; S = 78 + 48 + 50 + 45 + 53 + 75 + 70 + 66 = **485**.
- H6: `diagrams/state.mmd:3` nhắc lớp `bookings` có trong H5 tại `diagrams/class.mmd:5`; H6.1 cho kết quả, không dùng S_0 để băm hòa.
- Ô 1: S_1 = **486**; danh sách n = **1**: 1. `rooms` (`diagrams/class.mmd:14,141-142`). Chọn trực tiếp vị trí 1, không băm.

## Việc nhóm phải làm

1. Một hạng mục trên Issues, nhãn `phieu-thay-doi`, Truy vết TD-07, các khối Given–When–Then dùng đúng tham số cố định.
2. Một ADR `adr/NNNN-xu-ly-TD-07.md`: bảng tác động trước sửa, hai phương án được/mất, phương án chọn và người quyết, đánh đổi/sơ đồ, kết quả thực tế gồm số lớp sửa thật và PR hiện thực (điền ở Gói 6).
3. Một PR hiện thực có `Đóng #<số hạng mục>`, xong trước hạn Gói 6.

## Điều nhóm phải chứng minh

Coupling với hạ tầng: phần nghiệp vụ phụ thuộc một giao diện do nhóm định nghĩa chứ không phụ thuộc thẳng HTTP hay ORM; một bộ chuyển cho API thật, một cho bản giả; xử lý khi phụ thuộc ngoài không sẵn sàng; ánh xạ dữ liệu khi bảng cũ bị bỏ; C4 có thêm hệ thống ngoài.

## Kiến thức cần

Buổi 9 (coupling), 10 (ánh xạ, migration), 11 (kiến trúc, C4, ADR).

## Gợi ý bảng tác động

Mọi chỗ truy vấn thẳng bảng `rooms`; khóa ngoại từ `bookings` tới `rooms` còn giữ được không; chỗ nào cần dữ liệu mới nhất, chỗ nào dùng dữ liệu cũ được.

## Gói nộp

Gói 5, hạn Chủ nhật 22/11/2026 · nộp kèm phiếu này, log phiên và ADR phần 1–4.

## Chỗ không đủ dữ liệu, kho thiếu hoặc kho đã có

- Kho đã có bảng `rooms`, khóa ngoại `bookings.room_id → rooms.id` và nhiều đường truy cập trực tiếp · `src/infra/schema.sql:7,147,184-191`; `src/infra/quanLyRepository.js:121,170`. Phiếu không sửa mã/CSDL trong phiên mô phỏng.
- `bookings.room_ids` là mảng `TEXT[]`, không có khóa ngoại SQL cho từng phần tử · `src/infra/schema.sql:148`.
- Kho chưa có API ngoài hoặc bản giả TD-07. Hệ thống ngoài trong tình huống là giả định.
