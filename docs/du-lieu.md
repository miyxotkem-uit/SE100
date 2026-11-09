# Thiết kế dữ liệu — Gói 5

Phụ trách: N02-C

## Lưu trữ hiện có

Supabase PostgreSQL lưu ba bảng `rooms`, `bookings` và `reviews` (mỗi đơn một đánh giá, xem `src/infra/migrations/20261106_reviews.sql`). Đối tượng trung tâm của sơ đồ trạng thái là một bản ghi `bookings`; combo phòng dùng `room_ids`, phòng chính là `room_id`.

## Trường vòng đời đơn

| Trường | Ý nghĩa |
|---|---|
| status | cho_thanh_toan, cho_duyet_coc, da_dat, da_nhan_phong, da_tra_phong, da_huy, no_show |
| created_at | Bắt đầu hạn giữ 15 phút, chỉ sau khi tạo đơn thành công |
| check_in, check_out | Ngày lưu trú; mốc chính sách 14:00 ngày nhận theo UTC+07:00 |
| deposit_percent | 30 hoặc 100, tỷ lệ khách chọn; NULL cho dữ liệu cũ chưa xác minh |
| deposit_paid | Số tiền đã trả/khách khai đã chuyển; 0 khi chờ thanh toán, biên nhận chờ chủ xác minh |
| receipt_url | Tham chiếu biên nhận; bản UI hiện tại chỉ lưu tên tệp minh họa |
| benefit | NULL, nhan_som hoặc tra_muon; chỉ một giá trị, chỉ trả đủ 100% |
| actual_check_in, actual_check_out | Thời điểm thực tế do lễ tân xác nhận |
| completed_at | Kết thúc thời gian giữ của đơn trả đủ nhưng khách không đến; không giả tạo actual_check_in |
| cancelled_at, cancellation_reason | Thời điểm và lý do hủy hoặc no_show |
| refund_amount, refund_deduction | Tiền hoàn và phần giữ lại |
| refund_status | Theo dõi hoàn tiền riêng với status của đơn |

## Bất biến

- Giữ phòng: trạng thái chờ thanh toán còn hạn, chờ duyệt, đã xác nhận và đã nhận phòng đều chiếm lịch.
- `bao_ve_vong_doi_dat_phong()` trong schema khóa các phòng theo thứ tự và kiểm tra giao ngày trong transaction ghi đơn; bảo vệ BR-04 cho cả combo.
- CSDL kiểm tra hạn thanh toán khi chuyển trạng thái, mốc hủy 14:00, biên nhận bắt buộc ở chờ duyệt và quyền lợi chỉ cho trả đủ.
- `no_show` lưu riêng, không xóa bản ghi; đơn trả đủ không bị chuyển no-show.
- Chính sách chi tiết và mã thực thi: `docs/chinh-sach-dat-phong.md`.

## Di trú và giới hạn

Chủ dự án xem và áp dụng phần ALTER TABLE, function, trigger ở cuối `src/infra/schema.sql` trước khi dùng UI cập nhật. Không chạy lại phần dữ liệu mẫu để nâng cấp bảng đang có. Chưa thực thi SQL này trên CSDL thật trong phiên agent; test repository dùng bộ đôi trong bộ nhớ, không kiểm chứng PostgreSQL/trigger.

Dữ liệu cũ thiếu deposit_percent cần người quản lý xác minh, không suy đoán tỷ lệ chỉ từ số tiền. Scheduler cần nối vào `DatPhongUseCase.xuLyDonQuaHan()` để ghi hết hạn, no-show và hoàn thành đơn trả đủ không đến.
