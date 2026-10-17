# Báo cáo Gói 2: Vòng 1 và yêu cầu

**Mã nhóm:** N02

**Đề tài:** Quản lý homestay vài phòng

| Mã thành viên | Phần việc phụ trách |
|---|---|
| N02-A | Phụ trách mô hình và thiết kế |
| N02-B | Phụ trách yêu cầu |
| N02-C | Phụ trách chất lượng, CI và điều phối |

## 1. Đã làm gì

- PR #35 (N02-C điều khiển) tích hợp luồng tìm phòng, đặt phòng, thanh toán và lưu đơn vào Supabase. Nhóm chạy thử tại `http://localhost:5173` và kiểm tra bản ghi trong `bookings` (`log-tac-tu/PR-35.md`).
- PR #36 (N02-B điều khiển) bổ sung yêu cầu, biên bản phỏng vấn và câu hỏi khách hàng (`docs/yeu-cau.md`, `docs/phong-van.md`, `docs/cau-hoi-khach-hang.md`).
- URL bản chạy: https://homestay-se100.pages.dev/ (được cập nhật trong README ở commit `0b2f1cc`). Câu trả lời cho các câu hỏi mở chưa được ghi nhận.

## 2. Ba quyết định thiết kế lớn nhất

- Dùng Supabase để lưu đơn đặt phòng và ghi đơn sau thanh toán (PR #35, N02-C; `log-tac-tu/PR-35.md`).
- Kiểm tra sức chứa và lịch phòng trước khi nhận đặt (PR #35, N02-C; BR-03, BR-04 trong `docs/yeu-cau.md`).
- Giữ phòng 15 phút chờ thanh toán rồi tự nhả; áp dụng chính sách hoàn cọc theo thời điểm hủy (PR #36, N02-B; BR-01, BR-02 trong `docs/yeu-cau.md`).

## 3. Thẩm định

- PR #35 (N02-C điều khiển; `log-tac-tu/PR-35.md`): nhóm chạy thử luồng, kiểm tra bản ghi Supabase và chạy `npm test` (13/13 đạt). Log kết luận kết quả đúng đặc tả.
- PR #36 (N02-B điều khiển; `log-tac-tu/PR-36.md`): nhóm đọc diff, đối chiếu phỏng vấn với yêu cầu và chạy `node --test tests/luat/vi-du.test.js` (2/2 đạt). Đối chiếu thêm cho thấy README vẫn ghi giữ phòng 1 giờ và hủy dưới 7 ngày không hoàn cọc, khác với tài liệu PR #36 ghi 15 phút và các mức hoàn cọc theo thời điểm hủy. Chưa thấy sửa sai khác này trong nhánh PR.

## 4. Retro ba dòng

- Làm tốt: PR #35 kiểm tra luồng đặt, dữ liệu lưu và test (N02-C).
- Chưa tốt: README và yêu cầu chưa thống nhất luật giữ phòng và hoàn cọc (N02-B).
- Sẽ đổi: N02-B đối chiếu yêu cầu, README, biên bản phỏng vấn và tiêu chí kiểm trước khi chốt tài liệu.

## 5. Hồi cứu vòng 1

Các tài liệu chưa thống nhất về hai luật: README ghi giữ phòng chưa thanh toán 1 giờ, còn biên bản phỏng vấn và `docs/yeu-cau.md` ghi 15 phút; README ghi không hoàn cọc nếu hủy dưới 7 ngày, còn yêu cầu mới ghi hoàn 100% trước 3 ngày, 50% trước 1–2 ngày và không hoàn trong 24 giờ/no-show. Sai khác lộ ra khi đối chiếu tài liệu của PR #36 và vẫn chưa được sửa trong nhánh PR. Sang vòng 2, N02-B cần xác nhận luật với khách hàng, cập nhật một nguồn yêu cầu thống nhất rồi đối chiếu tài liệu và kiểm thử theo từng luật trước khi triển khai.
