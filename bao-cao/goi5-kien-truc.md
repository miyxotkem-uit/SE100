# Báo cáo Gói 5: Kiến trúc và dữ liệu

**Nhóm:** N02 · **Đề tài:** Quản lý homestay vài phòng · **Thành viên:** N02-A, N02-B, N02-C.

## 1. Đã làm gì

- Hoàn thiện [C4 mức ngữ cảnh](../diagrams/c4-context.mmd) và [mức container](../diagrams/c4-container.mmd): website chính, bản build đánh giá tùy chọn và Supabase (PostgreSQL, Auth, Storage). Các thư mục domain/app/infra/ui là tầng mã, không phải bốn tiến trình. [Thiết kế dữ liệu](../docs/du-lieu.md) đối chiếu bảng, quan hệ, quyền và migration; [AGENTS.md](../AGENTS.md) ghi ranh giới để agent tuân theo. [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md) mô tả kiến trúc đang có nhưng vẫn mang trạng thái **đề xuất**. Nền sơ đồ rooms/bookings được kiểm và ghép qua PR #119.
- Phiếu đợt 1 TD-02 đã có mã ghép qua PR #116; [ADR-0002](../adr/0002-xu-ly-TD-02.md) ghi tác động thực tế. Phiếu đợt 2 TD-07 và ADR-0003 vào main qua PR #120. TD-07 **chưa có mã tích hợp API ngoài**; đây là quyết định thiết kế cho Gói 6. Các giới hạn chưa giải quyết là thiếu bảo vệ giao dịch chống trùng lịch [BR-04](../docs/du-lieu.md#5-bất-biến-và-chỗ-thực-thi), policy `bookings` còn rộng [mục 6](../docs/du-lieu.md#6-quyền-truy-cập-rls) và chưa có scheduler toàn hệ thống [mục 7](../docs/du-lieu.md#7-truy-cập-dữ-liệu-trong-mã). [Mục 8](../docs/du-lieu.md#8-lệch-giữa-mã-và-schema-cần-xử-lý) giữ danh sách sai lệch mã/schema; test giả không phải nghiệm thu CSDL thật.

## 2. Ba quyết định thiết kế lớn nhất

1. Giữ kiến trúc mã phân tầng, website gọi Supabase qua adapter và bảo vệ bất biến nhiều người ghi bằng RLS/trigger/RPC; so với server API riêng hoặc dồn mọi thao tác vào RPC, cách này giảm công triển khai nhưng phải đối chiếu đường UI trực tiếp với app/repository. Đây là **phương án A đang đề xuất**, chưa ghi nhận chấp thuận chính thức: [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md).
2. TD-02 nhận diện khách bằng số điện thoại chuẩn hóa, kiểm sớm giới hạn ba đơn mở rồi khóa/đếm lại và tiêu mã duyệt một lần trong giao dịch CSDL. Đánh đổi là giữ logic ở cả ứng dụng và SQL để bảo vệ mọi đường ghi: [ADR-0002](../adr/0002-xu-ly-TD-02.md), PR #116.
3. TD-07 chọn hợp đồng đọc phòng cùng bộ chuyển API ngoài và cache/giới hạn gọi dùng chung phía máy chủ, thay vì mỗi màn hình tự gọi API. Cache quá một giờ chỉ cho xem kèm cảnh báo, chặn xác nhận đơn mới; đổi lại phải thêm điểm phục vụ chung và sửa các đường đọc rooms: [ADR-0003](../adr/0003-xu-ly-TD-07.md), PR #120. Quyết định do N02-B đưa ra; chưa hiện thực.

## 3. Thẩm định

1. **PR #119, [log](../log-tac-tu/PR-119.md):** N02-C đọc diff, đối chiếu diagrams/class.mmd với schema và mã luật, phát hiện sơ đồ rooms thiếu standard_guests, max_guests và chưa nối repository với hai bảng. Nhóm sửa cả sơ đồ lẫn docs/mo-hinh-lop.md, chạy kiem_moc.py M3 lại đạt 8/8. Kết luận bản đầu **chưa đủ**, bản sửa đã qua kiểm sơ đồ; PR chỉ đổi tài liệu.
2. **PR #120, [log](../log-tac-tu/PR-120.md):** nhóm đối chiếu commit nền, tham số phiếu TD-07, phép đếm 11 tệp sửa + 3 tệp thêm và diff ADR. PR #118 dùng nền sơ đồ chưa vào main nên được thay bằng phiên chạy lại sau PR #119. Các lượt review tiếp theo chỉ ra tác động UC-06/UC-07 (mã cũ UC5/UC7), độ tươi dữ liệu, rủi ro giá/trạng thái cũ; ADR được sửa và kiem-pr đạt. Kết luận **phiếu và ADR đạt kiểm tài liệu**, chưa chứng minh API ngoài hay CSDL thật hoạt động.

## 4. Retro ba dòng

- **Làm tốt:** Review PR #119 và #120 phát hiện thiếu quan hệ dữ liệu, tác động use case và quy tắc cache trước khi ghép tài liệu; các lần sửa có diff và log để đối chiếu.
- **Chưa tốt:** PR #118 sinh phiếu trên nền sơ đồ mới chỉ nằm ở nhánh phiên, khiến phải đóng PR và chạy lại từ main sau PR #119.
- **Sẽ đổi — N02-B:** Trước mỗi phiên phiếu, kiểm commit nền trên main, sơ đồ lớp và quan hệ với schema; chỉ sinh phiếu khi PR sửa nền đã được review và merge.

## 5. Trả lời review chéo

Đến 13/11/2026, N02-B xác nhận nhóm **chưa nhận báo cáo review chéo về N02** từ nhóm khác, nên chưa có phát hiện đầu vào để trả lời từng mục. [Báo cáo review chéo hiện có](review-cheo.md) là chiều **N02 đọc N01**; không dùng các phát hiện về N01 làm phản hồi của N02. Khi nhận review về N02, nhóm bổ sung từng phát hiện kèm PR/tệp đã sửa hoặc lý do kỹ thuật nếu giữ nguyên trước khi nộp Gói 5.

## 6. Xử lý phiếu thay đổi đợt 2

- **TD-07:** [phiếu](../phieu-thay-doi/dot2_N02_TD-07.md), [log phiên](../log-tac-tu/phieu-dot2.md), [ADR-0003](../adr/0003-xu-ly-TD-07.md), [Issue #117](https://github.com/uit-se100-2026-hk1/se100-N02/issues/117) gắn phieu-thay-doi/Gói 5. N02-B chọn phương án A: bộ chuyển API phòng ngoài, cache và giới hạn 60 lệnh/phút dùng chung phía máy chủ; dữ liệu cũ quá một giờ không được dùng để xác nhận đơn mới. PR #120 đã ghép **phiếu và quyết định**; PR hiện thực chưa có, phần kết quả thực tế của ADR để Gói 6. Issue #117 hiện đã đóng dù các tiêu chí hiện thực trong Issue chưa được kiểm bằng mã chạy; N02-B cần đối chiếu lại trạng thái Issue khi làm Gói 6.
- **Kết quả phiếu đợt 1:** [ADR-0002](../adr/0002-xu-ly-TD-02.md) đã điền **14 module ứng dụng sửa thật so với 6 dự kiến**, giải thích 8 module phát sinh và liệt kê PR #92, #100, #101, #116. PR #116 đã merge; chưa có kết luận nghiệm thu môi trường thật.
