# Báo cáo Gói 4: Mô hình miền

**Mã nhóm:** N02
**Đề tài:** Quản lý homestay vài phòng
**Thành viên:** N02-A (mô hình và thiết kế), N02-B (yêu cầu và điều phối), N02-C (chất lượng ).

## 1. Đã làm gì

- Kể từ tag `goi-3`, nhóm thêm `diagrams/class.mmd` (13 thành phần), `diagrams/state.mmd` (vòng đời đơn), `docs/mo-hinh-lop.md` và `docs/tu-danh-gia-M3.md`; đồng bộ sơ đồ tuần tự đặt/hủy với `cho_duyet_coc`, `no_show` và tiếp nhận tài khoản hoàn.
- Mã gồm luật đặt/hủy, chính sách vòng đời chung, use case, repository, giao diện khách/nhân viên/quản lý và test. Các PR nổi bật: #79 ghép nhân viên, #81 chặn gửi lại tài khoản hoàn, #84 ghép quản lý, #86 sửa hồi quy sau merge.
- Phiếu TD-02, log phiên và ADR đã có. Luật mới giới hạn ba đơn đang mở **chưa được hiện thực**; mục “Kết quả thực tế” của ADR còn trống. Sơ đồ lớp chưa vẽ các lớp luật nhân viên/quản lý đã có trong mã; cần đối chiếu trước khi chốt gói.

## 2. Ba quyết định thiết kế lớn nhất

1. Tập trung trạng thái, thời hạn giữ lịch và điều kiện hủy ở `src/domain/chinh-sach-dat-phong.ts`; xem [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md).
2. Để `DatPhongUseCase` và `HuyPhongUseCase` điều phối luật qua interface repository; xem `diagrams/class.mmd`. `App.jsx` và `CancellationPage` vẫn gọi Supabase trực tiếp, nên ranh giới này chưa đồng đều.
3. Với TD-02, N02-C chọn kiểm hạn mức trong use case kết hợp ràng buộc CSDL để bao phủ mọi đường tạo đơn; xem [ADR-0002](../adr/0002-xu-ly-TD-02.md). Đây là quyết định thiết kế, chưa phải kết quả triển khai.

## 3. Thẩm định

- PR #81 (`log-tac-tu/PR-81.md`): log ghi đã đối chiếu UC-02, sơ đồ tuần tự, đọc diff, chạy build và 24/24 test mock đạt. Kết luận trong phạm vi test: chặn gửi tài khoản hoàn lần hai và chỉ báo thành công khi lưu được. Chưa có kết quả thử ghi CSDL thật sau migration.
- PR #86 (`log-tac-tu/PR-86.md`): truy lỗi merge làm mất `checkIn/checkOut`, đọc diff, chạy `npm.cmd test` đạt 287/287; riêng `tests/luat/` đạt 190/190. Lệnh kiểm Gói 4 trong log còn một cảnh báo do không đọc được Issues. Kết luận: đã sửa hồi quy; chưa có bằng chứng nghiệm thu độc lập của người review trong log. Hai log ghi kiểm của agent, nhóm cần bổ sung xác nhận review thực tế.

## 4. Retro ba dòng

- Làm tốt: Có sơ đồ, luật miền và test hồi quy; đã tìm được nguyên nhân cụ thể của lỗi sau merge.
- Chưa tốt: UI còn gọi CSDL trực tiếp, sơ đồ lớp thiếu phần nhân viên/quản lý và merge từng làm hỏng 26 ca test.
- Sẽ đổi: N02-A đối chiếu sơ đồ với mã; N02-C đọc diff và chạy test sau mỗi merge trước khi đề nghị nghiệm thu.

## 5. Xử lý phiếu thay đổi đợt 1

- Phiếu **TD-02**: `phieu-thay-doi/dot1_N02_TD-02.md`; log: `log-tac-tu/phieu-dot1.md`; ADR: [ADR-0002](../adr/0002-xu-ly-TD-02.md); hạng mục #82 được ghi trong ADR (cần đối chiếu nhãn và Given–When–Then trên Issues).
- N02-C chọn kiểm tối đa **3** đơn đang mở trong use case và CSDL; quản trị viên được duyệt thêm đúng một đơn mỗi lần, lưu lý do, mã người duyệt và thời điểm. Bảng tác động dự kiến sửa 6 thành phần. Chưa có PR hiện thực hoặc số lớp sửa thật; phần đó điền ở Gói 5.
