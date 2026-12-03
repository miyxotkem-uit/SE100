# Báo cáo Gói 6: Tổng kết

**Nhóm N02 · Quản lý homestay vài phòng · N02-A, N02-B, N02-C**

Bản thảo cập nhật ngày 03/12/2026. Commit và URL bản nộp sẽ được xác nhận khi nghiệm thu Gói 6. [#170](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170)

## 1. Hệ thống cuối và mức đạt yêu cầu

[Website Netlify](https://homestay-se100.netlify.app/) dùng Supabase cho dữ liệu đơn, xác thực nhân viên và lưu biên nhận. Trên bản deploy `9829028`, nhóm kiểm sáu ca gồm đổi ngày tìm phòng, đặt và gửi biên nhận, tra đơn và hủy trong hạn, từ chối hủy từ 14:00 ngày nhận, duyệt chuyển khoản, và nhận/trả phòng. N02-B duyệt theo bằng chứng ngày 30/11. Tối cùng ngày nhóm ghi nhận deploy `aa4aa3b` để bổ sung tra cứu đơn. Kiểm 01/12 thấy bundle đã đổi và chưa xác định được commit đang chạy tại lần kiểm. [Đối chiếu 01/12](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7310791801) [Đặc tả FR/NFR](../docs/yeu-cau.md) · [Nghiệm thu sáu ca](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7283802457) · [Log deploy tra cứu](https://github.com/uit-se100-2026-hk1/se100-N02/issues/171#issuecomment-7282522964)

| Yêu cầu | Mức đạt tạm thời và bằng chứng |
|---|---|
| FR-01 · Tìm phòng | **Một phần.** Đổi ngày tìm phòng đã gọi lại RPC và hiển thị lịch mới trên Netlify. Chưa có kết quả kiểm đầy đủ cho bộ lọc số khách và tiện ích từng phòng. [Ca kiểm](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7283802457) |
| FR-02 · Giữ chỗ 15 phút | **Đạt trên thử.** RPC kiểm cạnh tranh và lịch combo; tác vụ nền nhả lượt giữ quá hạn. [#186](../log-tac-tu/PR-186.md) · [#182](../log-tac-tu/PR-182.md) |
| FR-03 · Thanh toán cọc | **Một phần.** Có chuyển khoản và tải biên nhận. VNPAY mô phỏng đã tắt theo C7; UI kiểm quyền lợi 30%/100% qua chuyển khoản. [#189](../log-tac-tu/PR-189.md) |
| FR-04 · Lịch sử và chi tiết đơn | **Một phần.** Đối chiếu theo tiêu chí trong `docs/yeu-cau.md`: xem chi tiết từng đơn bằng mã và số điện thoại, tải lại để xem trạng thái mới; theo C6, khách chỉ đọc được đơn khi nhập đúng cặp mã + SĐT, không liệt kê đơn theo SĐT trần ([dữ liệu](../docs/du-lieu.md)). Ngày 03/12, N02-B nghiệm thu trên URL các ca đơn có và không có biên nhận, tải lại, F5 và cặp mã đúng + SĐT sai; trạng thái, tiền cọc đã xác minh và cờ biên nhận trên UI khớp RPC. Ca duyệt cọc rồi tải lại đạt trên Supabase cục bộ với dữ liệu giả. Còn thiếu: hai đơn kiểm trên URL đều có cọc 0 nên chưa chứng minh ca cọc dương, chưa duyệt cọc rồi tải lại trên URL, và chưa xác định SHA deploy lúc kiểm. [Nghiệm thu URL](https://github.com/uit-se100-2026-hk1/se100-N02/issues/171#issuecomment-7370477032) · [Ca cục bộ](https://github.com/uit-se100-2026-hk1/se100-N02/issues/171#issuecomment-7274168157) |
| FR-05 · Hủy và hoàn cọc | **Một phần.** Netlify đã kiểm hủy trong hạn và từ chối hủy sau mốc 14:00. Ca hủy trong hạn này có khoản hoàn 0 đồng do cọc chưa xác minh. Ca hoàn dương có ở B4 ngày 30/11 trên Netlify `9829028`: quản lý duyệt trả đủ 1.050.000đ, khách hủy qua trang hủy được hoàn 525.000đ và khấu trừ 525.000đ (mức 50%), nhập tài khoản nhận hoàn lần đầu được tiếp nhận, lần ghi thứ hai qua RPC bị chặn. Còn thiếu xác nhận quản lý thực hoàn và kết thúc toàn trình trên bản nộp; nguồn B4 ghi đơn vẫn chờ hoàn. [Ca hoàn dương B4](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7281873581) · [Ca kiểm](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7283802457) · [Kiểm BR-01](../log-tac-tu/PR-189.md) |
| FR-06 · Đánh giá | **Một phần.** Harness đạt ca gửi với lời mời hợp lệ và vô hiệu lời mời sau hoàn tác; checkout trên thử sinh lời mời. Còn chạy luồng khách trên bản triển khai. [#187](../log-tac-tu/PR-187.md) |
| FR-07 · Danh mục phòng | **Một phần.** Hệ thống ngoài sở hữu danh mục và giá. N02 đã đồng bộ và hiển thị bản sao từ API giả, còn thiếu kết nối nguồn thật. [ADR-0003](../adr/0003-xu-ly-TD-07.md) |
| FR-08 · Duyệt biên nhận | **Một phần.** Quản lý duyệt đơn sang `da_dat` trên Netlify. Ca riêng trên Supabase thử xác nhận staff bị chặn duyệt, từ chối hoặc sửa tiền cọc qua SQL theo vai trò. Còn xác nhận ca quản lý từ chối biên nhận và nhả lịch trên bản nộp. [Ca Netlify](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7283802457) · [Ca phân quyền](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7316307430) |
| FR-09 · Smart Lock | **Chưa đạt theo C10.** Có luật và phương thức repository. Còn thiếu thao tác cấp mã trên cổng quản lý và tích hợp thiết bị khóa. [Quyết định #172](https://github.com/uit-se100-2026-hk1/se100-N02/issues/172) |
| FR-10 · Doanh thu và lấp đầy | **Một phần.** Có báo cáo và CSV tách thu gốc, khoản phải hoàn, khoản thực hoàn. Còn đối chiếu các kỳ báo cáo và tỷ lệ lấp đầy. [#189](../log-tac-tu/PR-189.md) |
| FR-11 · Khóa phòng bảo trì | **Một phần.** N02 đọc trạng thái từ bản sao và kiểm trước khi xác nhận. Còn thiếu bằng chứng khóa/mở bảo trì từ nguồn thật đến kết quả đặt phòng. [ADR-0003](../adr/0003-xu-ly-TD-07.md) · [Log #186](../log-tac-tu/PR-186.md) |
| FR-12 · Nhận/trả phòng và giấy tờ | **Một phần.** Ca Netlify đã xác nhận cùng một đơn chuyển `da_dat` → `da_nhan_phong` → `da_tra_phong` và ghi `completed_at`. Còn kiểm lưu giấy tờ trên bản ứng viên. [Ca kiểm](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7283802457) |
| FR-13 · Dọn phòng | **Chưa đạt theo C10.** Nhân viên xác nhận dọn xong ở hệ thống ngoài, hệ thống đó cập nhật `Available` và N02 đọc bản sao qua TD-07. Bản sao thiếu dữ liệu trạng thái dọn phòng. `is_active` biểu thị trạng thái mở bán. Cần chốt trường API hoặc cách ánh xạ, đồng bộ dữ liệu và đối chiếu cùng mã phòng từ lúc xác nhận dọn xong đến lúc N02 đọc `Available`. [Quyết định FR-13](https://github.com/uit-se100-2026-hk1/se100-N02/issues/172#issuecomment-7303521179) · [ADR-0003](../adr/0003-xu-ly-TD-07.md) |
| FR-14 · Email/SMS | **Chưa đạt theo C10.** Chưa tích hợp kênh gửi. Màn hình kết quả ghi “Hệ thống chưa hỗ trợ gửi xác nhận qua Email/SMS.” [PR #202](https://github.com/uit-se100-2026-hk1/se100-N02/pull/202) |
| FR-15 · Nhả giữ khi quá hạn | **Đạt trong ca kiểm.** Trên thử đã kiểm nhả lượt giữ quá hạn. Trên CSDL thật, job xử lý đơn quá hạn có 1.440/1.440 lượt thành công trong 24 giờ được ghi nhận ngày 01/12. [Ca nghiệp vụ](https://github.com/uit-se100-2026-hk1/se100-N02/pull/187#issuecomment-7258187190) · [Log cron](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7310791801) |
| NFR-01 · Phản hồi dưới 2 giây | **Chưa đo đủ.** Ngưỡng 2 giây tính khi 100 người dùng đồng thời tìm và lọc phòng; số đo dưới đây chỉ là lượt đơn lẻ. Đo theo B9 ngày 03/12 (17:46–17:48, UTC+07:00), mỗi phép 10 lượt `curl -w '%{time_total}'` từ một máy của nhóm, cả 20 lượt trả HTTP 200. Trang chủ Netlify: trung vị **0,930 giây**, dao động **0,501–1,530 giây**. Màn tìm phòng mở trong SPA qua `history.state`, giữ nguyên URL, nên phép đo tìm phòng gọi đúng lời gọi dữ liệu của màn này: `POST rpc/get_rooms_availability` bằng khóa publishable, lưu trú 10–11/12, trả 9 phòng; trung vị **0,511 giây**, dao động **0,223–1,279 giây**. Phép đo RPC chỉ tính phần dữ liệu, không tính thời gian trình duyệt dựng danh sách. Bundle khi đo là `index-B3NALoQm.js`; chưa xác định SHA deploy, commit của bản nộp còn chờ xác nhận. Lần đo 02/12 trên trang chủ cho trung vị 0,542 giây. Chưa chạy thử 100 người đồng thời, nên chưa kết luận được ngưỡng NFR-01. [Cách điều hướng](https://github.com/uit-se100-2026-hk1/se100-N02/blob/main/src/ui/App.jsx#L276-L282) · [B9](https://github.com/uit-se100-2026-hk1/se100-N02/issues/165) |
| NFR-02 · Uptime và NFR-04 · Chịu tải | **Chưa đo.** Chưa có theo dõi liên tục một tháng và chưa chạy tải 100 người đồng thời. [Ngưỡng yêu cầu](../docs/yeu-cau.md) |
| NFR-03 · Bảo mật dữ liệu | **Một phần.** B4 chặn khách ghi trực tiếp lên đơn hoàn tác. Mã đơn và số điện thoại vẫn có thể bị dò; chưa xác minh toàn bộ phạm vi mã hóa và TLS 1.3. [B9](https://github.com/uit-se100-2026-hk1/se100-N02/issues/165) · [B4](https://github.com/uit-se100-2026-hk1/se100-N02/pull/190#issuecomment-7258888672) |
| NFR-05 · Toàn vẹn lịch | **Một phần.** Có ca tám yêu cầu tranh cùng lịch chỉ tạo được một đơn. Ngày 01/12, sáu lượt gửi đồng thời hai RPC trên Supabase thử cho đúng một đơn mỗi lượt, gồm một ca combo giao phòng phụ. Kết quả áp dụng cho đường RPC khách. Còn xác nhận tiêu chí trên toàn bộ đường ghi của bản nộp. [Ca tám yêu cầu](https://github.com/uit-se100-2026-hk1/se100-N02/pull/186#issuecomment-7234369021) · [Ca bổ sung](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7316307430) |
| NFR-06 · RTO | **Chưa đo.** Có quy trình sao lưu; chưa diễn tập phục hồi có bấm giờ. [A3](https://github.com/uit-se100-2026-hk1/se100-N02/issues/180#issuecomment-7122366376) |
| NFR-07 · Dễ dùng và NFR-08 · Tương thích | **Chưa đo cho mỗi NFR.** Chưa đếm bước Mobile Web và chưa kiểm đủ tổ hợp trình duyệt/thiết bị để tính tỷ lệ. [Ngưỡng yêu cầu](../docs/yeu-cau.md) |


### Phạm vi FR-09, FR-13, FR-14 theo C10 và #172

N02-B đề xuất, N02-A xác nhận phạm vi FR-13 ngày 01/12/2026. [Quyết định #172](https://github.com/uit-se100-2026-hk1/se100-N02/issues/172#issuecomment-7303521179), [yêu cầu](../docs/yeu-cau.md) và [ADR-0003](../adr/0003-xu-ly-TD-07.md) là nguồn đối chiếu.

| Yêu cầu | Mức đạt trong N02 | Trách nhiệm và phần còn thiếu |
| --- | --- | --- |
| FR-09 Smart Lock | Chưa đạt theo C10 | Có luật và phương thức repository, còn thiếu thao tác cấp mã trên cổng quản lý và tích hợp thiết bị khóa. |
| FR-13 Dọn phòng | Chưa đạt | Nhân viên dọn dẹp xác nhận tại hệ thống quản lý phòng bên ngoài, hệ thống ngoài cập nhật Available. N02 đọc bản sao qua TD-07. Bản sao rooms và luồng đồng bộ TD-07 hiện thiếu dữ liệu biểu diễn trạng thái dọn phòng Available; is_active biểu thị phòng đang mở bán. Cần chốt trường từ API ngoài hoặc cách ánh xạ, bổ sung dữ liệu đó qua TD-07, rồi nghiệm thu bằng mã phòng, thời điểm xác nhận dọn xong, lần đồng bộ và trạng thái Available của cùng phòng. |
| FR-14 Email/SMS | Chưa đạt theo C10 | Chưa tích hợp kênh gửi. Màn hình kết quả trên App ghi: “Hệ thống chưa hỗ trợ gửi xác nhận qua Email/SMS.” |

## 2. Vòng 1 và vòng 3 so với nhau

| Phép đo | Tổng dòng | Khối trùng | Tỷ lệ |
|---|---:|---:|---:|
| Vòng 1, tuần 3 | 6.741 | 27 | 3,96% |
| Vòng 3, tuần 13 | Chờ #169 | Chờ #169 | Chờ #169 |

Vòng 1 ghi nhận một khối lặp giữa BookingPage và PaymentPage. N02-C đo vòng 3 sau mốc đóng băng mã 06/12. Khi có kết quả, đối chiếu chênh lệch tổng dòng, tỷ lệ và phạm vi quét. [Số liệu vòng 1](../docs/trung-lap.md) · [#169](https://github.com/uit-se100-2026-hk1/se100-N02/issues/169)

### Ba phiếu thay đổi

N02-B bàn giao số liệu theo PR #205 trên nền `main 1e5d038`. Phép đếm gộp các đường dẫn trong `src/` bị thay đổi ở từng PR hiện thực. Bảng ghi module JS/JSX/TS/TSX, SQL và tệp hỗ trợ riêng. Thời lượng tính từ lúc tạo đến lần đóng đang ghi nhận trên GitHub, làm tròn hai chữ số. Mốc đóng #147 có trước lúc merge UI và duyệt Việc 9. [Bàn giao PR #205](https://github.com/uit-se100-2026-hk1/se100-N02/issues/165#issuecomment-7311218747) · [Tiêu chí #165](https://github.com/uit-se100-2026-hk1/se100-N02/issues/165)

| Phiếu và PR hiện thực | Thời lượng tạm tính và mở lại | Dự kiến → thực tế |
|---|---|---|
| [TD-02](../phieu-thay-doi/dot1_N02_TD-02.md) · [#82](https://github.com/uit-se100-2026-hk1/se100-N02/issues/82) · [PR #116](https://github.com/uit-se100-2026-hk1/se100-N02/pull/116) | **15,17 ngày**, mở lại 1 lần. Chưa tìm thấy nguồn giải thích lần mở lại. | **6 → 14 module** (12 sửa, 2 thêm), 3 migration, 1 schema và 3 tệp phụ. Luật hạn mức, adapter khách và các màn nhập/hiển thị mã phát sinh để tách trách nhiệm khỏi App và repository. [ADR-0002](../adr/0002-xu-ly-TD-02.md) |
| [TD-07](../phieu-thay-doi/dot2_N02_TD-07.md) · [#117](https://github.com/uit-se100-2026-hk1/se100-N02/issues/117) · [#140](https://github.com/uit-se100-2026-hk1/se100-N02/pull/140), [#142](https://github.com/uit-se100-2026-hk1/se100-N02/pull/142), [#146](https://github.com/uit-se100-2026-hk1/se100-N02/pull/146), [#152](https://github.com/uit-se100-2026-hk1/se100-N02/pull/152) | **10,56 ngày**, mở lại 1 lần do thiếu kiểm API chậm/ngừng, giới hạn lượt gọi, dữ liệu quá hạn và số liệu ADR. [Ghi nhận](https://github.com/uit-se100-2026-hk1/se100-N02/issues/117#issuecomment-7091312461) | **12 sửa + 2 thêm → 16 sửa + 7 thêm** (23 module), 1 migration, 1 schema và 1 JSON. Tệp phát sinh tách API giả, gọi API, giới hạn, đồng bộ, luật tuổi, đọc bản sao và cảnh báo. [ADR-0003](../adr/0003-xu-ly-TD-07.md) |
| [TD-13](../phieu-thay-doi/dot3_N02_TD-13.md) · [#147](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147) · [PR CSDL #187](https://github.com/uit-se100-2026-hk1/se100-N02/pull/187), [PR UI #190](https://github.com/uit-se100-2026-hk1/se100-N02/pull/190) | **9,47 ngày**, mở lại 1 lần do #148 mới đưa phiếu vào kho và còn thiếu điều kiện nghiệm thu. [Ghi nhận](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7091056281) | **12 → 17 module** (14 sửa, 3 thêm) và 2 migration. Phát sinh luật hoàn tác, helper số tiền, thao tác quản lý và thay đổi đường đọc báo cáo, đánh giá, hoàn tiền. UI ghép cả phần còn lại của #132. [ADR-0004](../adr/0004-xu-ly-TD-13.md) |

TD-02 có hai lượt **32/32 ca SQL**. Đối soát từng tiêu chí #82 ở [ADR-0002](../adr/0002-xu-ly-TD-02.md) (PR #209) ghi bốn chỗ bằng chứng chưa phủ: đếm bản ghi sau khi chặn đơn thứ 4, thời điểm cho phép của đơn dùng mã vượt, đơn ở trạng thái kết thúc trên CSDL, và kiểm hai kết nối đồng thời; phiếu chưa được ghi là nghiệm thu đủ. Lượt 01/12 gọi RPC khách trên Supabase thử với claim thiết lập trong SQL. Với TD-07, log cron CSDL thật ghi 96/96 lượt đồng bộ trong 24 giờ, mã Edge Function trên thử và thật khớp kho sau khi chuẩn hóa xuống dòng, và RPC từ chối dữ liệu quá hạn trên thử. Còn kết luận tích hợp đầy đủ ở #170. TD-13 có kết luận Việc 9 cho sáu ca trên Netlify `9829028`. [SQL 22/11](https://github.com/uit-se100-2026-hk1/se100-N02/issues/102#issuecomment-7080010554) · [SQL 01/12](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7310964211) · [Cron](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7310791801) · [Edge Function](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7316307430) · [Việc 9](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7283808115)

## 3. Cách nhóm dùng agent

Nhóm chốt luật, vai trò và tiêu chí Given–When–Then, viết test luật, chạy kiểm trên môi trường thử và review độc lập. Agent hiện thực phần được giao trên nhánh riêng, chạy test offline và ghi log từng PR. [Quy tắc agent](../AGENTS.md) · [Log #187](../log-tac-tu/PR-187.md) · [Log #190](../log-tac-tu/PR-190.md)

### Ba lần thẩm định quan trọng nhất

1. **Tính giá và khóa lịch combo (#186).** Review đối chiếu hợp đồng phân bổ từng phòng. Nhóm sửa use case để dùng phân bổ, rồi kiểm trên REST thử. Combo 3+1 ra tổng giá 2.700.000 đồng, cọc 810.000 đồng; trong 8 yêu cầu đồng thời chỉ một đơn qua. [Log #186](../log-tac-tu/PR-186.md)
2. **Giữ phân bổ và điều kiện hủy (#189).** N02-B phát hiện đổi 2+2 sang 3+1 có thể giữ giá cũ, và RPC hủy còn nhận một số dữ liệu cọc sai. Nhóm khóa phân bổ lượt giữ, thêm điều kiện cọc trước cập nhật và kiểm hồi quy. N02-B kiểm lại và duyệt. [Log #189](../log-tac-tu/PR-189.md) · [Review #189](https://github.com/uit-se100-2026-hk1/se100-N02/pull/189#pullrequestreview-6099077011)
3. **Hoàn tác đồng thời và checkout thật (#187).** N02-B yêu cầu chứng minh hai phiên chồng nhau và checkout bằng JWT staff thật. N02-C bổ sung bằng chứng một lần hoàn tác thành công, một lần INVALID_STATUS và đúng một dấu vết. Checkout ghi completed_at và PATCH tiếp theo giữ nguyên mốc. [C2](https://github.com/uit-se100-2026-hk1/se100-N02/pull/187#issuecomment-7258099048) · [C3](https://github.com/uit-se100-2026-hk1/se100-N02/pull/187#issuecomment-7258490029) · [Review #187](https://github.com/uit-se100-2026-hk1/se100-N02/pull/187#pullrequestreview-6103638204)

## 4. Điều học được từ review chéo

**N02 → N01.** Tính đến 02/12, N01#20 chưa có bình luận phản hồi cho cả ba phát hiện: cách hiển thị dữ liệu sách, đường import trong luật gửi yêu cầu và tên trạng thái giữa đặc tả với sơ đồ. N02-B kiểm lại vào 09/12 theo #166 để ghi kết quả cuối. [Báo cáo gửi N01](review-cheo.md) · [N01#20](https://github.com/uit-se100-2026-hk1/se100-N01/issues/20) · [Bàn giao #166](https://github.com/uit-se100-2026-hk1/se100-N02/issues/166#issuecomment-7317297038)

**N03 → N02.** N02-B đối chiếu từng phát hiện trong PR #208. [Review nhận](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150) · [PR #208](https://github.com/uit-se100-2026-hk1/se100-N02/pull/208)

| Phát hiện | Kết quả đối chiếu |
|---|---|
| 1. Ẩn danh và mã mẫu | Ẩn danh người phỏng vấn, sửa mã mẫu trong tài liệu và bỏ test ví dụ. [#157](https://github.com/uit-se100-2026-hk1/se100-N02/pull/157) |
| 2. Mã use case và liên kết tác nhân | Thống nhất mã UC và cách nối tác nhân thanh toán. [#158](https://github.com/uit-se100-2026-hk1/se100-N02/pull/158) |
| 3. Lệch sơ đồ và mã | Sửa chữ ký thao tác hủy và luồng hoàn tiền. Gói 6 cập nhật sơ đồ hoàn tác và đường RPC khách. [#162](https://github.com/uit-se100-2026-hk1/se100-N02/pull/162) · [#203](https://github.com/uit-se100-2026-hk1/se100-N02/pull/203) · [#204](https://github.com/uit-se100-2026-hk1/se100-N02/pull/204) |
| 4a. Trạng thái | Dùng chung kiểu trạng thái đặt phòng và tính doanh thu no-show theo khoản thực nhận. [#159](https://github.com/uit-se100-2026-hk1/se100-N02/pull/159) · [#177](https://github.com/uit-se100-2026-hk1/se100-N02/pull/177) |
| 4b. Entity và NestJS | C12 giữ cấu trúc domain trong Gói 6 để tránh đổi diện rộng ở use case, repository và test. Một số lớp vẫn phụ thuộc `@nestjs/common`. [C12](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7091645085) · [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md) |
| 5. Hoàn cọc, cấu hình và gửi đơn lặp | Sửa BR-01, chuyển cấu hình khỏi mã giao diện và sửa gửi lặp. Luồng khách sau đó chuyển sang RPC. [#110](https://github.com/uit-se100-2026-hk1/se100-N02/pull/110) · [#112](https://github.com/uit-se100-2026-hk1/se100-N02/pull/112) · [#114](https://github.com/uit-se100-2026-hk1/se100-N02/pull/114) · [#186](https://github.com/uit-se100-2026-hk1/se100-N02/pull/186) · [#190](https://github.com/uit-se100-2026-hk1/se100-N02/pull/190) |
| 6. Liên kết ADR và chứng cứ CSDL | Sửa liên kết, ghép TD-02 và ghi kết quả hai lượt SQL. Mỗi lượt có phạm vi kiểm riêng. [#157](https://github.com/uit-se100-2026-hk1/se100-N02/pull/157) · [#116](https://github.com/uit-se100-2026-hk1/se100-N02/pull/116) · [ADR-0002](../adr/0002-xu-ly-TD-02.md) |

Nhóm rút ra hai cách kiểm: đối chiếu sơ đồ với đường chạy thực tế của giao diện, và ghi môi trường, vai trò, đường gọi cho từng ca CSDL để người review biết kết quả áp dụng đến đâu.

## Phụ lục. Phản tỉnh cá nhân

Mỗi thành viên tự viết đoạn của mình, không dùng agent (AGENTS.md quy tắc 6). Viết xong thì xoá dòng giữ chỗ trong đoạn của mình.

### N02-A

<!-- điền: N02-A tự viết vài dòng: (1) vai trò và việc chính trong cả đồ án (Gói 1–6), trỏ issue/PR; (2) một việc làm tốt và vì sao; (3) một sai sót hoặc việc phải làm lại, nguyên nhân; (4) đã kiểm kết quả agent thế nào, lần nào phát hiện agent sai; (5) lần sau sẽ làm khác điều gì -->

### N02-B

<!-- điền: N02-B tự viết vài dòng: (1) vai trò và việc chính trong cả đồ án (Gói 1–6), trỏ issue/PR; (2) một việc làm tốt và vì sao; (3) một sai sót hoặc việc phải làm lại, nguyên nhân; (4) đã kiểm kết quả agent thế nào, lần nào phát hiện agent sai; (5) lần sau sẽ làm khác điều gì -->

### N02-C

- **(1) Vai trò và việc chính:** Nhóm trưởng phụ trách điều phối, chất lượng, CI/triển khai và quy trình CSDL (`A3`). Chủ trì rà soát tồn đọng, mở lại các issue đóng sớm đầu Gói 6, cùng nhóm chốt 16 câu `C1–C16` (chốt C8, C9, C11, cùng N02-B chốt C6), giữ kỷ luật review chéo và làm đầu mối áp migration lên CSDL thật (#180). Các phần việc kỹ thuật chính gồm bật CI riêng & chuyển Netlify (PR #178), tác vụ nền và RPC CSDL (PR #182, #186), xử lý quyền/hàm trên CSDL (PR #196, #207) và chủ trì nghiệm thu việc 17 trên Supabase thử.
- **(2) Việc làm tốt:** Ngay đầu Gói 6 (23/11) đã gom toàn bộ tồn đọng để mở lại các issue đóng sớm, cùng nhóm chốt dứt điểm `C1–C16` rõ người quyết và việc bị chặn, đồng thời chuẩn hóa quy trình `A3` (#180) tập trung một đầu mối áp migration lên CSDL thật nên không bị giẫm chân hay lệch thứ tự. Nhờ giữ thói quen kiểm chứng thực tế trên Supabase thử bằng JWT và PGlite, ở PR #196 phát hiện `PATCH`/`DELETE` trả HTTP 200 (0 dòng) để thu hồi luôn quyền ghi `rooms` về `401`/`403`, còn PR #207 khảo sát kỹ chữ ký và API Logs 7 ngày nên đạt ngay vòng 1.
- **(3) Sai sót / việc phải làm lại:** Ở Gói 4–5, việc kiểm soát điều kiện đóng issue và merge chưa chặt: từng để PR #137 merge khi còn yêu cầu sửa, PR #161 (#160) merge nhầm nhánh đã vào `main` (#159) nên phải làm lại ở PR #177, và đóng #117 khi #131/#132 chưa xong nên phải mở lại ở Gói 6. Sang Gói 6, có lúc chốt phạm vi giữa chừng chưa dứt điểm dẫn đến tách nhầm PR #179 (phải gộp lại vào #178), PR #185 sửa 2 vòng theo review vì sơ đồ chưa khớp câu SQL, và khi chạy UI local ngày 01/12 bị biến shell đè `.env.local` làm gửi nhầm một số lệnh đọc/đăng nhập sang CSDL thật.
- **(4) Kiểm kết quả agent & lần phát hiện sai:** Kiểm bằng đọc toàn bộ diff, chạy test offline (`td02-offline.cjs`), PGlite, `kiem_moc.py`, render `mmdc` và thử trực tiếp trên Supabase thử. Đã bắt được agent vẽ thiếu thuộc tính/quan hệ trong `class.mmd` (PR #119), bỏ sót đơn `cho_thanh_toan` quá 15 phút đã có `receipt_url` trong `get_rooms_availability` và tự đặt `p_deposit_percent DEFAULT 30` trái tài liệu (PR #186), cũng như lỗi `participant DB` trong `seq-hoan-tac.mmd` (PR #203).
- **(5) Lần sau sẽ làm khác:** Siết kỷ luật điều phối ngay từ các gói đầu: chỉ cho đóng issue và merge khi đã có đủ bằng chứng nghiệm thu và xác nhận của người review trên đúng nhánh đích; đôn đốc chia đều các mốc nghiệm thu, đo trùng lặp và bàn giao từ giữa gói thay vì dồn về cuối; khi giao việc cho agent thì yêu cầu đối chiếu nguyên văn điều kiện SQL/tài liệu ngay vòng 1 và dọn biến môi trường shell trước khi chạy thử UI local.
