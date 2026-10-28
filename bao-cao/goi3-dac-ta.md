# Báo cáo Gói 3: Use case và đặc tả

**Mã nhóm:** N02

**Đề tài:** Quản lý homestay vài phòng

| Mã thành viên | Phần việc phụ trách |
|---|---|
| N02-A | Phụ trách mô hình và thiết kế |
| N02-B | Phụ trách yêu cầu |
| N02-C | Phụ trách chất lượng, CI và điều phối |

## 1. Đã làm gì

- Xây dựng hoàn chỉnh sơ đồ use case tại `diagrams/use-case.mmd` bao gồm 7 use case cho 3 nhóm tác nhân chính (Khách hàng, Quản lý, Lễ tân).
- Hoàn thành 3 bản đặc tả chi tiết đầy đủ luồng chính, luồng thay thế và luồng lỗi: `docs/dac-ta-UC-01.md` (Đặt phòng & Thanh toán cọc), `docs/dac-ta-UC-02.md` (Hủy phòng & Nhận hoàn cọc), `docs/dac-ta-UC-03.md` (Xác nhận nhận phòng & Cấp mã khóa).
- Xây dựng 2 sơ đồ tuần tự thể hiện kiến trúc phân tầng: `diagrams/seq-dat-phong.mmd` (luồng tìm và đặt phòng) và `diagrams/seq-huy-phong.mmd` (luồng hủy phòng và hoàn tiền cọc).
- Quản lý công việc trên tab Issues: 42 hạng mục gắn milestone `Gói 3`, 100% có User Story và tiêu chí chấp nhận Given–When–Then; các hạng mục trọng tâm gồm #44, #45, #46, #47, #48.
- Các PR chính hoàn thành trong gói: PR #38 (bổ sung sơ đồ tuần tự), PR #61 (cập nhật yêu cầu), PR #71 (kết nối luồng hủy phòng và hoàn cọc).
- Toàn bộ công việc theo kế hoạch Gói 3 đã hoàn tất, không có việc tồn đọng.

## 2. Ba quyết định thiết kế lớn nhất

- Tách riêng dịch vụ luật hủy phòng `LuatHuyPhongService` độc lập ở tầng Domain để tính toán hoàn cọc BR-01 mà không phụ thuộc vào giao diện hay CSDL (`src/domain/luat-huy-phong.service.ts`).
- Áp dụng quy tắc kiểm tra trùng lịch (BR-04) và sức chứa (BR-03) tập trung trong `LuatDatPhongService` trước khi gọi tầng Infra ghi vào Supabase (`src/domain/luat-dat-phong.service.ts`).
- Thiết kế luồng hủy phòng hai pha: pha 1 tính toán mức hoàn cọc hiển thị cho khách xác nhận, pha 2 tiếp nhận tài khoản ngân hàng và cập nhật trạng thái đơn (`src/app/huy-phong.service.ts`).

## 3. Thẩm định

- Lần 1: Thẩm định PR #38 (`log-tac-tu/PR-38.md`) về sơ đồ tuần tự đặt phòng `diagrams/seq-dat-phong.mmd`. Nhóm kiểm bằng: chạy `python scripts/kiem_moc.py M2` và đối chiếu luồng tương tác với các yêu cầu FR-01, FR-02. Kết luận: Đúng logic, cú pháp Mermaid parse thành công, phân rã rành mạch các tầng App/Domain/Infra.
- Lần 2: Thẩm định PR #71 (`log-tac-tu/PR-71.md`) về tích hợp hủy phòng và hoàn cọc. Nhóm kiểm bằng: chạy kiểm thử tự động `npm test` (đạt 100% các ca test trong `tests/khac/huy-phong.use-case.test.js` và `tests/khac/luat-huy-phong.test.js`) kết hợp chạy thử trực tiếp trên giao diện. Kết luận: Đúng luật BR-01, lưu trữ thông tin ngân hàng vào CSDL Supabase chính xác.

## 4. Retro ba dòng

- Làm tốt: Phân rã use case và viết đặc tả chặt chẽ, 100% hạng mục trên GitHub Issues có User Story và Given–When–Then rõ ràng.
- Chưa tốt: Còn 1 issue (#34) chưa được gán milestone kịp thời trong phiên làm việc trước.
- Sẽ đổi: Kiểm tra toàn bộ milestone của issues ngay khi tạo và thực hiện review chéo kỹ lưỡng trước khi mở PR (Phụ trách: N02-B).
