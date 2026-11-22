# Báo cáo Gói 5: Kiến trúc và dữ liệu

**Nhóm:** N02 · **Đề tài:** Quản lý homestay vài phòng · **Thành viên:** N02-A, N02-B, N02-C.

## 1. Đã làm gì

- **Kiến trúc và dữ liệu:** [C4 ngữ cảnh](../diagrams/c4-context.mmd), [C4 container](../diagrams/c4-container.mmd); [thiết kế dữ liệu](../docs/du-lieu.md); ranh giới cho agent trong [AGENTS.md](../AGENTS.md); [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md) vẫn ở trạng thái **đề xuất**. Nền sơ đồ rooms/bookings ghép qua PR #119.
- **TD-02 (đợt 1):** mã vào main qua PR #116; [ADR-0002](../adr/0002-xu-ly-TD-02.md) ghi kết quả thực tế.
- **TD-07 (đợt 2):** phiếu và ADR-0003 qua PR #120, quyết định T1–T4 qua PR #141; hiện thực qua #140, #142, #146, #152.
- **BR-04 ở CSDL:** PR #137 thêm exclude constraint chống trùng lịch theo phòng chính và UNIQUE mã đơn.
- **Sửa luồng sau nghiệm thu:** #139, #143, #144, #145, #149, #151, #161; cô lập test khỏi Supabase thật ở #138.
- **Theo review chéo của N03:** #157, #158, #159 đã merge; #162 đang chờ review.
- **Chưa giải quyết:** combo `room_ids` chưa được CSDL chặn trùng lịch và CSDL chưa kiểm tuổi dữ liệu phòng (#132); policy `bookings` còn rộng; chưa có lịch chạy `xuLyDonQuaHan.js` và `dongBoPhong.js` (#131). Chi tiết ở [du-lieu.md mục 5–8](../docs/du-lieu.md#5-bất-biến-và-chỗ-thực-thi).

## 2. Ba quyết định thiết kế lớn nhất

1. Giữ kiến trúc phân tầng, website gọi Supabase qua adapter và bảo vệ bất biến nhiều người ghi bằng RLS/trigger/RPC, thay vì thêm server API riêng hoặc dồn mọi thao tác vào RPC. Đổi lại phải đối chiếu đường UI trực tiếp với app/repository. Phương án A **đang đề xuất**: [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md).
2. TD-02 nhận diện khách bằng số điện thoại chuẩn hóa, kiểm sớm hạn mức ba đơn mở rồi khóa, đếm lại và tiêu mã duyệt một lần trong giao dịch CSDL, thay vì một service hạn mức riêng buộc mọi đường tạo đơn đi qua. Đổi lại phải giữ logic ở cả ứng dụng và SQL: [ADR-0002](../adr/0002-xu-ly-TD-02.md), PR #116.
3. TD-07 đồng bộ API ngoài vào bản sao `rooms` chỉ đọc qua một bộ chuyển và bộ giới hạn gọi chung, thay vì mỗi trình duyệt tự gọi API và giữ cache riêng (PR #120 ghi cache tách biệt, PR #141 đổi sang bản sao). Bản sao quá một giờ chỉ cho xem kèm cảnh báo, chặn xác nhận đơn mới. Đổi lại phải có tiến trình đồng bộ và migration bỏ quyền ghi `rooms`: [ADR-0003](../adr/0003-xu-ly-TD-07.md), N02-B quyết.

## 3. Thẩm định

1. **PR #119, [log](../log-tac-tu/PR-119.md):** N02-C đọc diff, đối chiếu `class.mmd` với schema và mã luật, phát hiện sơ đồ rooms thiếu `standard_guests`, `max_guests` và chưa nối repository với hai bảng. Nhóm sửa sơ đồ, chạy `kiem_moc.py M3` đạt 8/8. Kết luận: bản đầu **chưa đủ**, bản sửa đạt.
2. **PR #120, [log](../log-tac-tu/PR-120.md):** nhóm đối chiếu commit nền, tham số phiếu TD-07, phép đếm tệp và diff ADR. Review chỉ ra tác động UC-06/UC-07, độ tươi dữ liệu, rủi ro giá cũ; ADR được sửa. Kết luận: **phiếu và ADR đạt kiểm tài liệu**, chưa chứng minh API ngoài hay CSDL thật hoạt động.

## 4. Retro ba dòng

- **Làm tốt:** Review PR #119 và #120 phát hiện thiếu quan hệ dữ liệu, tác động use case và quy tắc cache trước khi ghép tài liệu; các lần sửa có diff và log để đối chiếu.
- **Chưa tốt:** PR #118 sinh phiếu trên nền sơ đồ chỉ nằm ở nhánh phiên, phải đóng và chạy lại sau #119. Điều "sẽ đổi" của Gói 4 mới làm một phần: N02-A đối chiếu sơ đồ với mã ở #140, #144, #145 (kèm parse Mermaid), phần sơ đồ lớp và hủy phòng còn chờ ở #162; N02-C ghi kết quả build và test trong log #142, #146, #159, nhưng chưa có bằng chứng chạy lại sau merge, và #137 được merge khi review còn yêu cầu sửa.
- **Sẽ đổi — N02-B:** Trước mỗi phiên phiếu, kiểm commit nền trên main, sơ đồ lớp và quan hệ với schema; chỉ sinh phiếu khi PR sửa nền đã được review và merge.

## 5. Trả lời review chéo

N03 gửi review chéo về N02 ngày 20/11/2026 ở [#150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150); nhóm trả lời từng phát hiện bằng bình luận trong đó.

1. Tên riêng trong phỏng vấn, mã mẫu `N07`: sửa ở PR #157. `.github/` và test ví dụ trong `tests/luat/` giữ nguyên vì quy ước kho; người trong nhóm xóa test ví dụ.
2. `include` tới `HTTT`, mã use case lệch đặc tả: sửa ở PR #158; phiếu đã sinh không sửa.
3. Sơ đồ lệch mã: chú thích BR-01 đã đúng; phần còn lại ở PR #162 (chờ review).
4. Trạng thái phân mảnh: sửa ở PR #159. Tách Entity và bỏ `@nestjs/common` chưa làm vì cần ADR riêng và chạm `tests/luat/`.
5. Trang hủy tính sai, khóa ghi cứng, `POST` hai lần: sửa ở PR #110, #112, #114. Chuyển REST khỏi UI để #132 (RPC).
6. Liên kết ADR gãy, TD-02, BR-04: sửa ở #153, PR #116, PR #137. Kiểm trên CSDL thật chưa có, nhóm không tuyên bố đạt.

[Báo cáo review chéo](review-cheo.md) trong kho này là chiều N02 đọc N01.

## 6. Xử lý phiếu thay đổi

- **TD-07 (đợt 2):** [phiếu](../phieu-thay-doi/dot2_N02_TD-07.md), [log phiên](../log-tac-tu/phieu-dot2.md), [ADR-0003](../adr/0003-xu-ly-TD-07.md), [Issue #117](https://github.com/uit-se100-2026-hk1/se100-N02/issues/117). N02-B chọn phương án A. Bảng tác động bổ sung ngày 22/11 phần "không phải sửa" và "chỗ làm khó", ghi rõ viết sau hiện thực. Đếm số lớp sửa thật và nghiệm thu để Gói 6; #117 đã đóng trong khi #131, #132 còn mở.
- **Kết quả TD-02 (đợt 1):** [ADR-0002](../adr/0002-xu-ly-TD-02.md) ghi **14 module sửa thật so với 6 dự kiến**, giải thích 8 module phát sinh. Chưa nghiệm thu môi trường thật.
