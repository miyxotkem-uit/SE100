# Phiếu thay đổi đã sinh — TD-13 · Hoàn tác sau khi đã hoàn tất

| Ô | Nội dung |
|---|---|
| Nhóm | N02 (cụm 1, vị trí 2) |
| Hệ thống | Quản lý homestay vài phòng |
| Đợt | 3 |
| Mã đợt | 6X38 |
| Ngày chạy | 2026-11-20 · người chạy N02-A · công cụ Codex |
| Commit kho | `bae4a8c20e6278650f32fdc8caad9d5286e68fda` |
| Mã phiếu | TD-13 · theo ma trận: đợt 3, vị trí 2 |

## Hồ sơ kho dùng cho phiếu

- H1 · Quản lý homestay vài phòng (`README.md:1`).
- H2 · A01 Khách hàng/Quản lý, A02 Chủ homestay, A03 Nhân viên lễ tân (`docs/yeu-cau.md:9–11`). Tác nhân chính là Khách hàng (FR-01–FR-06, dòng 19–24).
- H3 · UC6 Xác nhận check-in và check-out, nối với Lễ tân (`diagrams/use-case.mmd:15,31`, N02-C). UC4 Đánh giá trải nghiệm lưu trú, nối với Khách hàng (dòng 14, 21).
- H6 · Đối tượng trung tâm `bookings`, theo H6.1 (`diagrams/state.mmd:3`, `diagrams/class.mmd:5`).
- H7 · Luồng chính `cho_thanh_toan → da_dat → da_nhan_phong → da_tra_phong` (`diagrams/state.mmd:12–30,52–54`, N02-C). `da_tra_phong` là trạng thái Hoàn thành trên luồng này. Nhánh `da_huy` và nhánh vắng mặt `no_show` kết thúc riêng.
- H12 · `diagrams/state.mmd` và `diagrams/use-case.mmd` do N02-C phụ trách, `diagrams/class.mmd` do N02-A phụ trách (dòng 2 mỗi tệp).

## Tình huống khung (nguyên văn)

Đối tượng trung tâm của hệ thống (<ĐTTT>, thứ mà sơ đồ trạng thái của nhóm mô tả) từ nay có thể bị huỷ hoặc hoàn tác sau khi đã ở trạng thái hoàn tất, trong một khung thời gian do quản trị viên cấu hình. Khi hoàn tác, mọi hệ quả đã xảy ra phải được đảo ngược: tồn kho trả lại, điểm thu hồi, tiền hoàn, thông báo gửi đi, số liệu thống kê điều chỉnh. Hệ thống phải ghi lại rõ ai hoàn tác và lúc nào.

## Tình huống may đo

Chào nhóm Quản lý homestay vài phòng, sau khi lễ tân xác nhận trả phòng ở UC6, chủ homestay cần hoàn tác đơn `bookings` đã `da_tra_phong` khi phát hiện sai sót. Mặc định cho phép trong 7 ngày từ lúc hoàn tất. Quản trị viên phải đổi được giới hạn từ 1 đến 30 ngày mà không cần triển khai lại. Hết hạn thì từ chối. Mỗi đơn chỉ hoàn tác một lần và sau đó không hoàn tất lại. Hãy đảo toàn bộ hệ quả đã liệt kê, bỏ sót 0 hệ quả. Nếu đã gửi thông báo thì gửi đính chính. Lưu mã người thực hiện, thời điểm và lý do. Nhờ N02-C đối chiếu sơ đồ trạng thái.

## Tham số cố định

- Khung thời gian mặc định **7 ngày** kể từ lúc hoàn tất; quản trị viên đổi được trong khoảng **1–30 ngày** mà không phải triển khai lại. Hết khung thì bị từ chối.
- Đảo ngược **mọi** hệ quả trong danh sách của phiếu, bỏ sót **0** hệ quả. Hệ quả không đảo được (thông báo đã gửi) thì gửi thông báo đính chính.
- Mỗi `bookings` hoàn tác tối đa **một** lần; đã hoàn tác thì không hoàn tất lại, không hoàn tác lại.
- Ghi mã người hoàn tác, thời điểm, lý do.

## Chi tiết may đo

- Ô 1 · trạng thái hoàn tất: Hoàn thành (`da_tra_phong`), `diagrams/state.mmd:8,25,29–30,52`.
- **Checkout và quyết toán:** `StaffPortal` gọi `checkOut` (`src/ui/pages/StaffPortal.jsx:179`). `LuatNhanVienService.xacNhanCheckOut` tính kết quả (`src/domain/luat-nhan-vien.service.ts:213–239`). `checkOut` cập nhật `bookings.status`, `actual_check_out`, `late_checkout_fee`, `additional_fee` và `additional_paid` (`src/ui/staff-operations.js:96–122`). Điểm vào repository ghi trạng thái cùng `actual_check_out`, hoặc chỉ ghi trạng thái (`src/infra/datPhongRepository.js:192–195`, `src/infra/nhanVienRepository.js:303–305`).
- **Kết thúc giữ lịch:** ở nhánh trả đủ 100% mà không check-in, `DatPhongUseCase.xuLyDonQuaHan` chuyển `bookings.status` và ghi `completed_at` (`src/app/dat-phong.service.ts:476–479`, `src/infra/xuLyDonQuaHan.js:7–12`). Khi checkout thực tế hoặc kết thúc giữ đến hạn, đơn `da_tra_phong` ra khỏi tập đơn chiếm lịch (BR-04, `docs/yeu-cau.md:59`, `diagrams/state.mmd:25,29–30`). Đây là hệ quả từ trạng thái, dữ liệu `rooms` không được cập nhật ở các đường trên.
- **Doanh thu:** `QuanLyRepository.docBaoCaoDoanhThu` dùng trạng thái đơn và số tiền để tính đã thu (`src/infra/quanLyRepository.js:187–215`). Báo cáo, số liệu và CSV của `ManagerPortal` cũng lấy đơn hoàn tất từ `bookings` (`src/ui/pages/ManagerPortal.jsx:749–782`). Kho tính số liệu từ đơn tại lúc đọc.
- **Đánh giá:** `da_tra_phong` mở điều kiện cấp lời mời và gửi đánh giá (`src/ui/pages/StaffPortal.jsx:707`, `src/infra/migrations/20261107_review_rpc.sql:18–46,85–114`). Lời mời và bài đánh giá phát sinh khi có thao tác tiếp theo, ghi vào `review_invitations` và `reviews`. Danh sách công khai đọc trực tiếp các đánh giá đã ghi (cùng tệp, dòng 126–160).

## Giá trị trung gian để kiểm lại

- K = `N02-6X38` · S = 78 + 48 + 50 + 45 + 54 + 88 + 51 + 56 = **470**.
- Ô 1 · S_1 = **471** · danh sách (n = 1): 1. Hoàn thành (`da_tra_phong`) → chọn trực tiếp vị trí **1** theo thứ tự trên luồng chính.

## Việc nhóm phải làm

1. Mở một hạng mục trên tab Issues, nhãn `phieu-thay-doi`, ô Truy vết ghi TD-13. Given–When–Then dùng đúng các con số ở mục Tham số cố định.
2. Viết `adr/0004-xu-ly-TD-13.md` theo mẫu `adr/0000-mau-xu-ly-phieu.md`. Lập bảng tác động, so sánh ít nhất hai phương án, ghi người quyết và đánh đổi trước khi sửa mã. Điền kết quả thực tế, số lớp và PR hiện thực trong Gói 6.
3. Hiện thực qua PR riêng có dòng `Đóng #<số hạng mục>` trước hạn Gói 6.

## Điều nhóm phải chứng minh

Bất biến nghiệp vụ có được bảo vệ ở một chỗ không; các hệ quả có bị rải rác qua nhiều lớp không; sơ đồ trạng thái có đủ để mở rộng không.

## Kiến thức cần

buổi 8 (sơ đồ trạng thái), 9 (bảng tác động), 10 (dữ liệu), 11 (kiến trúc), 13 (hiện thực thay đổi trên thiết kế).

## Gợi ý bảng tác động

mỗi hệ quả một dòng: lớp nào gây ra, lớp nào phải đảo; hệ quả nào đang làm trong controller thay vì gắn với chuyển trạng thái.

## Gói nộp

Gói 6 · 23:59 Chủ nhật 13/12/2026. Nộp phiếu, log phiên và ADR phần 1–4. Phần 5 cũng điền trong Gói 6. Cửa sổ chạy Agent 1 kết thúc ngày 22/11/2026.

## Chỗ không đủ dữ liệu, kho thiếu hoặc kho đã có

- Kho đã ghi `actual_check_out` ở checkout giao diện và `completed_at` ở tác vụ quá hạn. Đường `NhanVienRepository.xacNhanCheckOut` chỉ ghi trạng thái, nên dữ liệu hiện hữu có thể thiếu mốc hoàn tất.
- Không tìm thấy thay đổi tồn kho, điểm thưởng, gửi thông báo ra ngoài hay giao dịch hoàn tiền thực thi khi vào `da_tra_phong`. Tiền lượt checkout hiện là khoản đã ghi nhận thu. Chưa có cấu hình khung hoàn tác hoặc đường hoàn tác sau trạng thái hoàn tất.
