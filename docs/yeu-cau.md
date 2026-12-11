# Yêu cầu — Homestay vài phòng

_Mốc M1. Script CI kiểm: ≥ 3 tác nhân, ≥ 6 FR, ≥ 3 NFR, ≥ 1 BR, và **mỗi dòng NFR phải có ít nhất một con số kèm đơn vị**. Nhớ giữ đúng tiền tố `FR-`, `NFR-`, `BR-` ở cột đầu, CI đếm theo đó._

## Tác nhân

| Tác nhân | Là ai               | Muốn gì từ hệ thống                                                                                                              |
| :------- | :------------------ | :------------------------------------------------------------------------------------------------------------------------------- |
| A01 | Khách hàng | Tìm, đặt, hủy phòng và đánh giá. |
| A02 | Chủ / Quản lý | Duyệt chuyển khoản, xem báo cáo và quản lý danh mục tại hệ thống ngoài. |
| A03 | Nhân viên lễ tân | Xác nhận check-in, checkout và lưu giấy tờ theo quyền. |
| A04 | Nhân viên dọn dẹp | Xem danh sách cần dọn và xác nhận dọn xong trên hệ thống quản lý phòng bên ngoài theo FR-13. |



Chốt phạm vi ngày 01/12/2026: N02-B đề xuất và N02-A xác nhận tại [#172](https://github.com/uit-se100-2026-hk1/se100-N02/issues/172#issuecomment-7303521179). FR-09, FR-14 chưa đạt theo C10; FR-13 chưa đạt vì thiếu dữ liệu trạng thái dọn phòng trong bản sao và bằng chứng xuyên hệ thống. Bản sao rooms và luồng đồng bộ TD-07 hiện thiếu dữ liệu biểu diễn trạng thái dọn phòng Available; is_active biểu thị phòng đang mở bán. Cần chốt trường từ API ngoài hoặc cách ánh xạ, bổ sung dữ liệu đó qua TD-07, rồi nghiệm thu bằng mã phòng, thời điểm xác nhận dọn xong, lần đồng bộ và trạng thái Available của cùng phòng.

## Yêu cầu chức năng

| \#    | Tác nhân          | Muốn                                                                                               | Để                                                                                      | Ai làm                                                                                         |
| :---- | :---------------- | :------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- |
| FR-01 | Khách hàng        | Lọc phòng trống chính xác theo ngày check-in/out, số lượng người và xem tiện ích riêng từng phòng. | Dễ dàng tìm được phòng phù hợp với nhu cầu lưu trú của bản thân.                        | Người: chọn ngày và số người · Phần mềm: lọc phòng trống, hiển thị tiện ích                    |
| FR-02 | Khách hàng        | Tự động khóa lịch phòng (Hold) 15 phút sau khi điền đủ thông tin, bấm đặt và tạo đơn thành công.                         | Tránh tình trạng giữ trùng phòng (Overbooking) với khách hàng khác.                     | Người: điền đủ thông tin và bấm đặt · Phần mềm: tạo đơn thành công rồi khóa 15 phút                                     |
| FR-03 | Khách hàng | Thanh toán chuyển khoản và gửi biên nhận. | Quản lý đối chiếu tiền thực nhận. | Bản chính tắt VNPAY mô phỏng theo C7. |
| FR-04 | Khách hàng | Xem chi tiết từng đơn bằng mã đơn và số điện thoại. | Theo dõi trạng thái đơn và tiền cọc đã xác minh. | Người: nhập đúng cặp thông tin, tải lại để xem trạng thái mới · N02: hiển thị phòng, ngày, tổng tiền, tiền cọc đã xác minh và trạng thái gửi biên nhận. |
| FR-05 | Khách hàng        | Gửi yêu cầu hủy đơn và hoàn cọc tự động dựa trên quy tắc Business Rule BR-01.                      | Xử lý linh hoạt khi có thay đổi kế hoạch và nhận lại tiền cọc minh bạch.                | Người: gửi yêu cầu hủy, quản lý xác nhận đã chuyển hoàn · Phần mềm: xử lý hoàn cọc theo BR-01, ghi mã giao dịch hoàn (mục FR-05 bên dưới) |
| FR-06 | Khách hàng        | Gửi đánh giá sao (1-5) và bình luận sau khi hoàn thành đơn đặt phòng (Completed).                  | Chia sẻ trải nghiệm thực tế và giúp các khách hàng khác tham khảo.                      | Người: chọn số sao, viết bình luận · Phần mềm: ghi nhận đánh giá sau khi hoàn thành đơn        |
| FR-07 | Chủ / Quản lý | Quản lý danh mục, ảnh và giá tại hệ thống ngoài. | Dữ liệu phòng có một nguồn sở hữu. | TD-07 đồng bộ bản sao chỉ đọc theo lịch #131; hệ thống ngoài hiện dùng bản giả. |
| FR-08 | Chủ / Quản lý     | Duyệt đơn cho_duyet_coc sau khi tiếp nhận biên nhận chuyển khoản; biên nhận sai thì hủy ngay và nhả lịch.        | Đảm bảo tiền cọc đã vào tài khoản thành công trước khi chốt phòng chính thức.           | Người: kiểm tra tiền cọc và duyệt đơn · Phần mềm: cập nhật trạng thái đơn                      |
| FR-09 | Chủ / Quản lý     | Cấu hình mã Smart Lock tự động hoặc gán mã cho khách trước giờ check-in 2 tiếng.                   | Khách có thể tự check-in (Self check-in) dễ dàng, bảo mật và an toàn.                   | Người: cấu hình hoặc gán mã · N02: chưa đạt; chưa tích hợp thiết bị Smart Lock                          |
| FR-10 | Chủ / Quản lý     | Xem báo cáo doanh thu, tỷ lệ lấp đầy phòng (Occupancy rate) theo kỳ ngày/tuần/tháng đã chọn; quy tắc tại [UC-10](dac-ta-UC-10.md).                  | Nắm bắt tình hình kinh doanh tổng quan và đưa ra các chiến lược phù hợp.                | Người: chọn kỳ báo cáo · Phần mềm: tổng hợp doanh thu và tỷ lệ lấp đầy                         |
| FR-11 | Chủ / Quản lý | Khóa hoặc mở phòng bảo trì tại hệ thống ngoài. | Phòng ngừng hoạt động không nhận đơn mới. | N02 đồng bộ trạng thái; #132 kiểm trạng thái và tuổi bản sao khi tạo giữ chỗ. |
| FR-12 | Nhân viên lễ tân  | Cập nhật trạng thái check-in/check-out của khách và lưu trữ thông tin CCCD/Hộ chiếu.               | Quản lý khách lưu trú thực tế hợp lệ và tuân thủ các quy định khai báo pháp luật.       | Người: cập nhật check-in/check-out, nhập CCCD/Hộ chiếu · Phần mềm: lưu thông tin và trạng thái |
| FR-13 | Nhân viên dọn dẹp | Xem danh sách phòng cần dọn dẹp và cập nhật trạng thái phòng thành Available sau khi dọn xong. | Đảm bảo phòng luôn sạch sẽ, cập nhật trạng thái kịp thời để sẵn sàng đón khách mới. | Người: nhân viên dọn dẹp xác nhận tại hệ thống quản lý phòng bên ngoài; hệ thống ngoài cập nhật Available, N02 đọc bản sao qua TD-07 · Chưa đạt: bản sao thiếu dữ liệu trạng thái dọn phòng Available và thiếu bằng chứng tích hợp; cần chốt trường API hoặc cách ánh xạ rồi đồng bộ qua TD-07 trước khi nghiệm thu |
| FR-14 | Hệ thống          | Tự động gửi Email/SMS xác nhận đặt phòng, mã check-in và tin nhắn nhắc lịch check-out.             | Cung cấp thông tin kịp thời và nâng cao chất lượng trải nghiệm của khách hàng.          | Người: không thao tác · N02: chưa đạt; chưa tích hợp dịch vụ Email/SMS                  |
| FR-15 | Hệ thống          | Tự động nhả khóa phòng (Release hold) khi đủ 15 phút chưa thanh toán thành công và chưa tiếp nhận biên nhận; không áp dụng cho cho_duyet_coc.          | Giải phóng phòng trống kịp thời để tối ưu hóa cơ hội bán phòng cho các khách hàng khác. | Người: không thao tác · Phần mềm: tự động nhả khóa phòng khi quá hạn 15 phút                   |



### FR-05 · Quản lý xác nhận đã chuyển tiền hoàn cho đơn khách hủy

Bổ sung cho [#221](https://github.com/uit-se100-2026-hk1/se100-N02/issues/221). Sau khi khách hủy theo BR-01 và gửi tài khoản nhận hoàn, quản lý chuyển tiền ngoài hệ thống rồi ghi nhận trên cổng quản lý để khép khoản hoàn.

- Chỉ quản lý (`manager`) được xác nhận, qua RPC kiểm quyền theo phiên xác thực. Tài khoản lễ tân (`staff`) hoặc khách (`anon`) gọi RPC hay ghi thẳng bảng `bookings` đều bị CSDL từ chối, đơn giữ nguyên.
- Điều kiện: đơn `da_huy`, `refund_amount > 0`, `refund_status = da_tiep_nhan_tai_khoan`. Quản lý phải nhập mã giao dịch có nội dung.
- Thành công: CSDL ghi `refund_status = da_hoan_tien`, `refund_completed_at` và `refund_transaction_code` trong cùng một lần ghi. Trạng thái đơn giữ `da_huy`. Trang tra cứu của khách hiện khoản hoàn đã hoàn tất.
- Bị từ chối với thông báo riêng, không ghi gì: đơn chưa tiếp nhận tài khoản hoàn, đơn đã `da_hoan_tien` (không ghi đè mã giao dịch cũ), `refund_amount = 0`, hoặc đơn không ở `da_huy`.
- Đơn `da_hoan_tac` vẫn xác nhận theo luồng TD-13 bên dưới, có khoản khấu trừ. Luồng đơn hủy thường không có khấu trừ ở bước này vì tiền hoàn đã tính theo BR-01 lúc hủy.

### TD-13 · Hoàn tác đơn đã hoàn tất

Đặc tả đã chốt cho [#147](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147), chờ hiện thực theo [ADR-0004](../adr/0004-xu-ly-TD-13.md).

- Quản lý (`manager`) cung cấp lý do và gọi RPC hoàn tác cho đơn `da_tra_phong` có mốc `completed_at` trong khung cho phép. CSDL kiểm quyền theo phiên xác thực, giới hạn mỗi đơn một lần và lưu mã người thực hiện, thời điểm, lý do. Yêu cầu quá hạn, thiếu mốc, thiếu quyền hoặc thiếu lý do bị từ chối, dữ liệu giữ nguyên.
- Khung mặc định là **7 ngày** kể từ `completed_at`. Chỉ quản lý được đổi khung qua RPC. CSDL dùng `CHECK` giới hạn **1–30 ngày**, nhận cả hai đầu mút. Khung mới có hiệu lực ngay, kèm mã người đổi và thời điểm, không cần triển khai lại.
- Đơn hoàn tác chuyển sang `da_hoan_tac` và kết thúc. Đơn không hoàn tất lại, không chiếm lịch và không khôi phục lịch đã nhả. Lịch của các đơn khác giữ nguyên, kể cả đơn phòng đơn và combo (BR-04).
- Luồng tiếp nhận tài khoản và xác nhận hoàn tiền áp dụng cho cả `da_huy` và `da_hoan_tac`. TD-13 lấy toàn bộ tiền thực thu gồm cọc hoặc khoản trả đủ và phụ thu đã thu lúc checkout làm khoản phải hoàn ban đầu. Quản lý ghi khoản khấu trừ kèm lý do nếu có. Báo cáo và CSV (FR-10) giữ khoản thu gốc, tách số phải hoàn và số đã hoàn. Thu ròng giảm đúng một lần sau khi xác nhận đã hoàn và có mã giao dịch.
- TD-13 dừng cấp hoặc dùng lời mời đánh giá của đơn, loại bài đã công bố khỏi danh sách và số liệu công khai (FR-06), đồng thời giữ bản ghi gốc để đối soát. Link đã chia sẻ hiển thị ngày hoàn tác và lời mời hết hiệu lực.

## Yêu cầu phi chức năng

| \#     | Chỉ số                             | Ngưỡng                          | Điều kiện đo                                                                                     | Cách đo                                                                         | Ảnh hưởng tới thiết kế nào                                                                                                                        |
| :----- | :--------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-01 | Thời gian phản hồi (Response Time) | \< 2 giây                       | Khi 100 người dùng truy cập đồng thời thực hiện tìm kiếm và lọc phòng trống.                     | Chạy thử 100 người dùng đồng thời, ghi thời gian phản hồi khi tìm và lọc phòng. | Thiết kế Caching (Redis/Memcached), Indexing cơ sở dữ liệu và tối ưu truy vấn.                                                                    |
| NFR-02 | Độ sẵn sàng (Availability)         | ≥ 99.5% uptime                  | Hoạt động liên tục 24/7 trong suốt một tháng.                                                    | Ghi thời gian hệ thống hoạt động trong tháng, tính tỷ lệ uptime.                | Kiến trúc dự phòng (Redundancy), Load Balancing, Multi-AZ deployment.                                                                             |
| NFR-03 | Bảo mật dữ liệu (Data Security)    | Mã hóa 100% dữ liệu             | Áp dụng cho dữ liệu nhạy cảm: lưu trữ mật khẩu (Bcrypt) và giao dịch thanh toán (TLS 1.3/HTTPS). | Kiểm tra mật khẩu lưu bằng Bcrypt và kết nối thanh toán dùng TLS 1.3/HTTPS.     | Thiết kế Database Security, Network Security và quản lý Key mã hóa.                                                                               |
| NFR-04 | Khả năng chịu tải (Scalability)    | Chịu tải 100 người dùng đồng thời (CCU) | Trong giờ cao điểm hoặc mùa du lịch bùng nổ đặt phòng.                                           | Chạy thử 100 người dùng đồng thời, ghi nhận hệ thống có xử lý được yêu cầu.     | Thiết kế kiến trúc **Monolithic (Nguyên khối)** chạy trên 1 VPS đơn giản hoặc các nền tảng như Vercel/Render kết hợp 1 Database PostgreSQL/MySQL. |
| NFR-05 | Tính toàn vẹn (Integrity)          | 0% lỗi Overbooking              | Khi hệ thống xử lý đồng thời nhiều giao dịch giữ phòng trong cùng 1 giây.                        | Gửi đồng thời nhiều yêu cầu giữ cùng một phòng, đếm số đơn bị trùng.            | Chỉ cần sử dụng **Database Transaction (ACID)** và **Row-level locking (Pessimistic Locking)** của CSDL quan hệ là hoàn toàn đủ sức xử lý.        |
| NFR-06 | Thời gian phục hồi (RTO)           | \< 30 phút                      | Khi xảy ra sự cố sập server hoặc lỗi cơ sở dữ liệu.                                              | Mô phỏng sự cố, đo thời gian từ lúc ngừng hoạt động đến khi phục hồi.           | Chiến lược Backup & Restore (Replication/Snapshot), cơ chế Automated Failover.                                                                    |
| NFR-07 | Khả năng sử dụng (Usability)       | ≤ 3 bước                        | Hoàn tất luồng đặt phòng trên giao diện Khách hàng (Mobile Web).                                 | Thực hiện đặt phòng trên Mobile Web và đếm số bước đến khi hoàn tất. Một bước là một màn khách nhập hoặc chọn rồi bấm đi tiếp, gộp theo thanh tiến trình: (1) tìm và chọn phòng, (2) thông tin khách, (3) thanh toán cọc. Hộp xác nhận sức chứa thuộc bước 1. Màn kết quả chỉ hiển thị nên không tính (chốt ở #223). | Thiết kế UI/UX, đơn giản hóa luồng Checkout (Checkout Flow).                                                                                      |
| NFR-08 | Tương thích (Compatibility)        | Hiển thị tốt trên 98% giao diện | Hỗ trợ các trình duyệt Chrome, Safari, Edge, Firefox trên cả Mobile & Desktop.                   | Kiểm tra hiển thị trên các trình duyệt và thiết bị nêu trên, tính tỷ lệ đạt.    | Lựa chọn Frontend Framework, Responsive Design (CSS) và Polyfills.                                                                                |



## Ràng buộc nghiệp vụ — điều KHÔNG được phép xảy ra

| \#                                                                                                                                                     | Ràng buộc                                                                                                                                                                               | Ai chịu trách nhiệm bảo vệ (lớp nào, điền ở M3)                                                                                                                                                                                       |
| :----------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR-01                                                                                                                                                  | **Chính sách hủy & hoàn cọc:** So với 14:00 ngày nhận (UTC+07:00), trên số tiền đã trả:<br>\- Trên 72h: 100%.<br>\- Từ 24h đến 72h, gồm hai đầu: 50%.<br>\- Trên 0 đến dưới 24h: 30%.<br>\- Từ 14:00 hoặc đã nhận phòng: không hủy, 0%.<br>\- Sau 18:00 chỉ đơn đã đặt cọc 30% chưa check-in chuyển no_show, nhả lịch; trả đủ 100% giữ đến checkout.                               | **Tầng Logic Nghiệp vụ (Service Layer):** Xử lý tính toán tỷ lệ hoàn tiền khi nhận API Request hủy đơn.<br>**Tầng Background Job:** Chạy lịch trình tự động chuyển trạng thái thành No-show khi quá giờ.                              |
| BR-02 | Giữ chỗ 15 phút từ khi tạo đơn thành công (`created_at`). Đến mốc 15 phút mà chưa thanh toán thành công hoặc chưa tiếp nhận biên nhận thì hủy và nhả lịch. Biên nhận chuyển khoản phải được tiếp nhận trong hạn. Đơn chuyển sang chờ duyệt cọc và tiếp tục chiếm lịch, không còn chịu hạn giữ chỗ 15 phút. Nếu xác minh biên nhận sai, quản lý hủy ngay, ghi lý do và nhả lịch. | UI theo dõi thời hạn; RPC kiểm hạn khi gửi biên nhận; tác vụ PostgreSQL chạy mỗi phút để nhả lượt hết hạn. |
| BR-03                                                                                                                                                  | **Phụ thu phí:**<br>\- Vượt số khách tiêu chuẩn: Phụ thu 100.000đ mỗi người lớn vượt chuẩn mỗi đêm, tính theo từng phòng; trẻ em tính vào sức chứa.<br>\- Check-in sớm (\< 14:00) / Check-out trễ (\> 12:00), theo UTC+07:00: Phụ thu 30% \- 50% giá phòng; đúng giờ chuẩn không phụ thu. Trả đủ 100% đã chọn nhan_som: miễn phụ thu nhận từ 13:00 ngày nhận; đã chọn tra_muon: miễn phụ thu trả đến 13:00 ngày trả. Chỉ áp dụng đúng chiều quyền lợi đã chọn, cọc 30% không có quyền lợi. | UI kiểm phân bổ, RPC giữ chỗ tính giá từ danh mục và BR-03, lễ tân quyết toán phụ thu nhận sớm/trả trễ. |
| BR-04 | Giữ lịch cho đơn chờ thanh toán còn hiệu lực, chờ duyệt cọc, đã đặt và đang ở. Đơn kết thúc không chiếm lịch. | Giao diện tìm phòng qua RPC lịch bận; RPC tạo giữ chỗ khóa và kiểm trùng lịch của từng phòng trong tổ hợp. |
| Thêm chính sách về thú cưng và trẻ em:                                                                                                                 |                                                                                                                                                                                         |                                                                                                                                                                                                                                       |
| Homestay có cho phép mang thú cưng (Pet-friendly) không? Có phụ thu phí dọn dẹp thú cưng không? Trẻ em dưới bao nhiêu tuổi được miễn phí ở cùng bố mẹ? |                                                                                                                                                                                         |                                                                                                                                                                                                                                       |



## Câu hỏi còn mở cho khách hàng

- **Đã chốt mức trả trước:** Cọc 30% hoặc thanh toán đủ 100%. Trả đủ chọn một quyền lợi lúc chọn phương thức thanh toán: nhận 13:00 hoặc trả 13:00. Cọc 30% không có quyền lợi.

- **Đã chốt giờ chuẩn:** Nhận 14:00, trả 12:00, giờ Việt Nam. Mốc tính hủy cố định 14:00 ngày nhận, không đổi theo quyền lợi. Chi tiết: docs/chinh-sach-dat-phong.md.

- **Hủy đơn tự động:** Có cần gửi Email cảnh báo cho khách trước 5 phút khi hệ thống chuẩn bị hủy đơn (do hết hạn 15 phút giữ phòng) không?

- **Thanh toán:** Homestay có hỗ trợ máy quẹt thẻ (POS) tại quầy không, hay chỉ nhận tiền mặt và chuyển khoản?

## FR-10 — quy tắc kỳ báo cáo chốt ngày 09/12/2026 (#222)

N02-B chốt theo người điều khiển: doanh thu lấy toàn bộ đơn có ngày nhận phòng trong kỳ, không phân bổ tiền theo đêm và không phải dòng tiền theo ngày thanh toán. Ngày đầu A và cuối B đều được tính; nội bộ dùng [A, B+1). Giữ cách tính no_show, thu gốc, phải hoàn, thực hoàn và thu ròng hiện hành. Thẻ, bảng, số đơn chờ/hủy, danh sách cần đối chiếu và CSV dùng cùng kỳ.

Lấp đầy tính riêng từ toàn bộ đêm lưu trú giao kỳ của đơn da_dat, da_nhan_phong, da_tra_phong; không tính giữ chỗ/chờ duyệt/hủy/no_show/hoàn tác. Mỗi phòng-đêm chỉ tính một lần, gồm phòng trong combo; chỉ lấy phòng đang mở bán lúc tính. Mẫu số = số phòng đang mở bán × số ngày trong kỳ; mẫu số 0 hiển thị 0% kèm giải thích. Không suy lại lịch sử mở bán của phòng.

Mặc định tháng hiện tại theo UTC+07:00. Thiếu ngày, ngày không hợp lệ hoặc A>B báo lỗi và giữ kết quả cùng nhãn kỳ đã áp dụng trước đó; A=B hợp lệ. Xem [đặc tả UC-10](dac-ta-UC-10.md). Quy tắc này bổ sung sau bản `f017292` và nằm trong bản nộp sau khi dời thẻ `goi-6` ngày 11/12.
