# Báo cáo Gói 5: Kiến trúc và dữ liệu

**Nhóm:** N02 · **Đề tài:** Quản lý homestay vài phòng · **Thành viên:** N02-A, N02-B, N02-C.

## 1. Đã làm gì

- Hoàn thiện [C4 mức ngữ cảnh](../diagrams/c4-context.mmd) và [mức container](../diagrams/c4-container.mmd): website chính, bản build đánh giá tùy chọn và Supabase (PostgreSQL, Auth, Storage). Các thư mục domain/app/infra/ui là tầng mã, không phải bốn tiến trình. [Thiết kế dữ liệu](../docs/du-lieu.md) đối chiếu bảng, quan hệ, quyền và migration; [AGENTS.md](../AGENTS.md) ghi ranh giới để agent tuân theo. [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md) mô tả kiến trúc đang có nhưng vẫn mang trạng thái **đề xuất**. Nền sơ đồ rooms/bookings được kiểm và ghép qua PR #119.
- Phiếu đợt 1 TD-02 đã có mã ghép qua PR #116; [ADR-0002](../adr/0002-xu-ly-TD-02.md) ghi tác động thực tế. Phiếu đợt 2 TD-07 và ADR-0003 vào main qua PR #120, quyết định T1–T4 qua PR #141.
- TD-07 đã hiện thực qua bốn PR: #140 (luật tuổi dữ liệu ở Domain, #134), #142 (bộ chuyển API phòng, bản giả, giới hạn 60 lệnh/phút, bản sao `rooms` chỉ đọc, #135), #146 (hợp đồng đọc phòng kèm tuổi dữ liệu ở App, #133), #152 (cảnh báo dữ liệu cũ trên UI, bỏ khóa/mở phòng của quản lý, #136).
- BR-04 có bảo vệ ở CSDL theo phòng chính: PR #137 (#128) thêm exclude constraint chống trùng lịch và UNIQUE mã đơn.
- Sửa luồng sau review và nghiệm thu: #139 (#125, phòng trống theo đơn còn chiếm lịch), #143 (#123, phụ thu BR-03 cho combo), #144 (#129, biên nhận và duyệt cọc chuyển khoản), #145 (#124, mốc phụ thu nhận sớm/trả trễ), #149 (#126, ngày tìm phòng), #151 (#130, khóa SĐT khi giữ chỗ và quyền lợi trả đủ), #161 (#160, doanh thu đơn no_show). Test được cô lập khỏi Supabase thật ở #138 (#127).
- Sửa theo review chéo của N03 (#150): #157 (#153), #158 (#154), #159 (#156); #162 (#155) đang chờ review.
- Các giới hạn chưa giải quyết: combo `room_ids` chưa được CSDL chặn trùng lịch và CSDL chưa kiểm tuổi dữ liệu phòng (chờ #132), policy `bookings` còn rộng [mục 6](../docs/du-lieu.md#6-quyền-truy-cập-rls), chưa có lịch chạy cho `xuLyDonQuaHan.js` và `dongBoPhong.js` (#131). Xem [mục 5](../docs/du-lieu.md#5-bất-biến-và-chỗ-thực-thi). [Mục 8](../docs/du-lieu.md#8-lệch-giữa-mã-và-schema-cần-xử-lý) giữ danh sách sai lệch mã/schema; test giả không phải nghiệm thu CSDL thật.

## 2. Ba quyết định thiết kế lớn nhất

1. Giữ kiến trúc mã phân tầng, website gọi Supabase qua adapter và bảo vệ bất biến nhiều người ghi bằng RLS/trigger/RPC; so với server API riêng hoặc dồn mọi thao tác vào RPC, cách này giảm công triển khai nhưng phải đối chiếu đường UI trực tiếp với app/repository. Đây là **phương án A đang đề xuất**, chưa ghi nhận chấp thuận chính thức: [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md).
2. TD-02 nhận diện khách bằng số điện thoại chuẩn hóa, kiểm sớm giới hạn ba đơn mở rồi khóa/đếm lại và tiêu mã duyệt một lần trong giao dịch CSDL. Đánh đổi là giữ logic ở cả ứng dụng và SQL để bảo vệ mọi đường ghi: [ADR-0002](../adr/0002-xu-ly-TD-02.md), PR #116.
3. TD-07 chọn đồng bộ API ngoài vào bản sao `rooms` chỉ đọc qua một bộ chuyển và bộ giới hạn gọi dùng chung, thay vì mỗi trình duyệt tự gọi API và giữ cache riêng (bản ADR đầu ở PR #120 nói cache tách biệt, PR #141 đổi sang bản sao `rooms`). Bản sao quá một giờ chỉ cho xem kèm cảnh báo, chặn xác nhận đơn mới; đổi lại phải có tiến trình đồng bộ và migration bỏ quyền ghi `rooms`: [ADR-0003](../adr/0003-xu-ly-TD-07.md). Quyết định do N02-B đưa ra; hiện thực qua #140, #142, #146, #152, còn thiếu lịch chạy (#131) và kiểm tuổi dữ liệu ở CSDL (#132).

## 3. Thẩm định

1. **PR #119, [log](../log-tac-tu/PR-119.md):** N02-C đọc diff, đối chiếu diagrams/class.mmd với schema và mã luật, phát hiện sơ đồ rooms thiếu standard_guests, max_guests và chưa nối repository với hai bảng. Nhóm sửa cả sơ đồ lẫn docs/mo-hinh-lop.md, chạy kiem_moc.py M3 lại đạt 8/8. Kết luận bản đầu **chưa đủ**, bản sửa đã qua kiểm sơ đồ; PR chỉ đổi tài liệu.
2. **PR #120, [log](../log-tac-tu/PR-120.md):** nhóm đối chiếu commit nền, tham số phiếu TD-07, phép đếm 11 tệp sửa + 3 tệp thêm và diff ADR. PR #118 dùng nền sơ đồ chưa vào main nên được thay bằng phiên chạy lại sau PR #119. Các lượt review tiếp theo chỉ ra tác động UC-06/UC-07 (mã cũ UC5/UC7), độ tươi dữ liệu, rủi ro giá/trạng thái cũ; ADR được sửa và kiem-pr đạt. Kết luận **phiếu và ADR đạt kiểm tài liệu**, chưa chứng minh API ngoài hay CSDL thật hoạt động.

## 4. Retro ba dòng

- **Làm tốt:** Review PR #119 và #120 phát hiện thiếu quan hệ dữ liệu, tác động use case và quy tắc cache trước khi ghép tài liệu; các lần sửa có diff và log để đối chiếu.
- **Chưa tốt:** PR #118 sinh phiếu trên nền sơ đồ mới chỉ nằm ở nhánh phiên, khiến phải đóng PR và chạy lại từ main sau PR #119.
- **Sẽ đổi — N02-B:** Trước mỗi phiên phiếu, kiểm commit nền trên main, sơ đồ lớp và quan hệ với schema; chỉ sinh phiếu khi PR sửa nền đã được review và merge.

## 5. Trả lời review chéo

N03 gửi review chéo về N02 ngày 20/11/2026 ở [#150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150) (mốc `goi-3`, `goi-4`). Nhóm trả lời từng phát hiện bằng bình luận trong #150; tóm tắt:

| Phát hiện của N03-A | Trả lời |
|---|---|
| 1. Tên riêng trong phỏng vấn, sót mã mẫu `N07`, test ví dụ | Sửa ở #153, PR #157 đã merge. `.github/` giữ nguyên vì quy ước kho cấm sửa; hai test ví dụ trong `tests/luat/` do người trong nhóm xóa (agent không được đụng). |
| 2. `include` tới tác nhân `HTTT`, mã use case lệch đặc tả | Sửa ở #154, PR #158 đã merge. Phiếu đã sinh TD-02 không sửa vì quy ước kho. |
| 3. Sơ đồ lớp/sequence lệch mã | Chú thích BR-01 đã đúng trên main; phần còn lại sửa ở #155, PR #162 đang chờ review. |
| 4. Domain thiếu Entity, dùng `@nestjs/common`, trạng thái phân mảnh | Trạng thái sửa ở #156, PR #159 đã merge. Tách Entity và bỏ `@nestjs/common` chưa làm: đổi cấu trúc cần ADR riêng và chạm test trong `tests/luat/`; luật dùng trong trình duyệt đã tách ở `luat-quan-ly.core.ts`. |
| 5. Trang hủy tính sai BR-01, khóa ghi cứng, `POST` hai lần | Đã sửa ở PR #110, #112, #114. Chuyển REST khỏi UI chưa làm vì trình duyệt không import được `src/infra/`; hướng tận gốc là RPC ở #132. |
| 6. Liên kết ADR gãy, TD-02 chưa hiện thực, chưa kiểm CSDL thật | Liên kết sửa ở #153; TD-02 vào main ở PR #116; BR-04 có exclude constraint ở PR #137. Kiểm trên PostgreSQL/Supabase thật chưa có, nhóm không tuyên bố đạt. |

[Báo cáo review chéo](review-cheo.md) trong kho này là chiều N02 đọc N01.

## 6. Xử lý phiếu thay đổi đợt 2

- **TD-07:** [phiếu](../phieu-thay-doi/dot2_N02_TD-07.md), [log phiên](../log-tac-tu/phieu-dot2.md), [ADR-0003](../adr/0003-xu-ly-TD-07.md), [Issue #117](https://github.com/uit-se100-2026-hk1/se100-N02/issues/117) gắn phieu-thay-doi/Gói 5. N02-B chọn phương án A: bộ chuyển API phòng ngoài, cache và giới hạn 60 lệnh/phút dùng chung phía máy chủ; dữ liệu cũ quá một giờ không được dùng để xác nhận đơn mới. PR #120 ghép **phiếu và quyết định**; PR #141 cập nhật T1–T4. Hiện thực đã merge qua #140, #142, #146, #152 (danh sách ở mục "Kết quả thực tế" của ADR-0003); phép đếm số lớp sửa thật và nghiệm thu để Gói 6. Issue #117 đã đóng trong khi #131 (lịch chạy đồng bộ) và #132 (kiểm ở CSDL) còn mở; N02-B cần đối chiếu lại trạng thái Issue khi làm Gói 6.
- **Kết quả phiếu đợt 1:** [ADR-0002](../adr/0002-xu-ly-TD-02.md) đã điền **14 module ứng dụng sửa thật so với 6 dự kiến**, giải thích 8 module phát sinh và liệt kê PR #92, #100, #101, #116. PR #116 đã merge; chưa có kết luận nghiệm thu môi trường thật.
