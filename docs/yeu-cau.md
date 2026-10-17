# Yêu cầu — Homestay vài phòng

_Mốc M1. Script CI kiểm: ≥ 3 tác nhân, ≥ 6 FR, ≥ 3 NFR, ≥ 1 BR, và **mỗi dòng NFR phải có ít nhất một con số kèm đơn vị**. Nhớ giữ đúng tiền tố `FR-`, `NFR-`, `BR-` ở cột đầu, CI đếm theo đó._

## Tác nhân

| Tác nhân | Là ai               | Muốn gì từ hệ thống                                                                                                              |
| :------- | :------------------ | :------------------------------------------------------------------------------------------------------------------------------- |
| A01      | Khách hàng/ Quản lý | Tìm phòng, đặt cọc, nhận phòng, trả phòng và đánh giá.                                                                           |
| A02      | Chủ homestay        | Tạo danh sách phòng, thiết lập giá, <!-- gdoc_comment_begin: c1 -->duyệt đặt phòng (nếu cần)<!-- gdoc_comment_end: c1 -->,&nbsp; |
| A03      | Nhân viên lễ tân    | Bàn giao chìa khóa/mật mã cửa, dọn dẹp vệ sinh phòng, quản lý lịch trống, kiểm tra phòng khi check-in/check-out.&nbsp;           |

&nbsp;

## Yêu cầu chức năng

| \#    | Tác nhân          | Muốn                                                                                               | Để                                                                                      |
| :---- | :---------------- | :------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| FR-01 | Khách hàng        | Lọc phòng trống chính xác theo ngày check-in/out, số lượng người và xem tiện ích riêng từng phòng. | Dễ dàng tìm được phòng phù hợp với nhu cầu lưu trú của bản thân.                        |
| FR-02 | Khách hàng        | Tự động khóa lịch phòng (Hold) 15 phút ngay khi bắt đầu tạo đơn đặt phòng.                         | Tránh tình trạng giữ trùng phòng (Overbooking) với khách hàng khác.                     |
| FR-03 | Khách hàng        | Thanh toán cọc trực tuyến qua VNPAY hoặc chuyển khoản ngân hàng (có tải lên biên nhận).            | Hoàn tất việc đặt phòng một cách nhanh chóng, tiện lợi.                                 |
| FR-04 | Khách hàng        | Xem lịch sử đặt phòng, chi tiết hóa đơn cọc và trạng thái đơn đặt phòng realtime.                  | Chủ động theo dõi, kiểm tra và quản lý các giao dịch đặt phòng của mình.                |
| FR-05 | Khách hàng        | Gửi yêu cầu hủy đơn và hoàn cọc tự động dựa trên quy tắc Business Rule BR-01.                      | Xử lý linh hoạt khi có thay đổi kế hoạch và nhận lại tiền cọc minh bạch.                |
| FR-06 | Khách hàng        | Gửi đánh giá sao (1-5) và bình luận sau khi hoàn thành đơn đặt phòng (Completed).                  | Chia sẻ trải nghiệm thực tế và giúp các khách hàng khác tham khảo.                      |
| FR-07 | Chủ / Quản lý     | Thêm, sửa, xóa thông tin phòng, hình ảnh, giá cơ bản và giá phụ thu theo ngày lễ/cuối tuần.        | Quản lý danh mục phòng linh hoạt và tối ưu hóa doanh thu theo thời điểm.                |
| FR-08 | Chủ / Quản lý     | Duyệt/Xác nhận đơn đặt phòng thủ công đối với trường hợp thanh toán chuyển khoản trực tiếp.        | Đảm bảo tiền cọc đã vào tài khoản thành công trước khi chốt phòng chính thức.           |
| FR-09 | Chủ / Quản lý     | Cấu hình mã Smart Lock tự động hoặc gán mã cho khách trước giờ check-in 2 tiếng.                   | Khách có thể tự check-in (Self check-in) dễ dàng, bảo mật và an toàn.                   |
| FR-10 | Chủ / Quản lý     | Xem báo cáo doanh thu, tỷ lệ lấp đầy phòng (Occupancy rate) theo ngày/tuần/tháng.                  | Nắm bắt tình hình kinh doanh tổng quan và đưa ra các chiến lược phù hợp.                |
| FR-11 | Chủ / Quản lý     | Quản lý lịch khóa phòng thủ công.                                                                  | Phục vụ việc bảo trì, dọn dẹp hoặc đón khách ngoài hệ thống mà không bị trùng lịch.     |
| FR-12 | Nhân viên lễ tân  | Cập nhật trạng thái check-in/check-out của khách và lưu trữ thông tin CCCD/Hộ chiếu.               | Quản lý khách lưu trú thực tế hợp lệ và tuân thủ các quy định khai báo pháp luật.       |
| FR-13 | Nhân viên dọn dẹp | Xem danh sách phòng cần dọn dẹp và cập nhật trạng thái phòng thành Available sau khi dọn xong.     | Đảm bảo phòng luôn sạch sẽ, cập nhật trạng thái kịp thời để sẵn sàng đón khách mới.     |
| FR-14 | Hệ thống          | Tự động gửi Email/SMS xác nhận đặt phòng, mã check-in và tin nhắn nhắc lịch check-out.             | Cung cấp thông tin kịp thời và nâng cao chất lượng trải nghiệm của khách hàng.          |
| FR-15 | Hệ thống          | Tự động nhả khóa phòng (Release hold) nếu đơn quá hạn 15 phút chưa thanh toán thành công.          | Giải phóng phòng trống kịp thời để tối ưu hóa cơ hội bán phòng cho các khách hàng khác. |

&nbsp;

## Yêu cầu phi chức năng

| \#     | Chỉ số                             | Ngưỡng                | Điều kiện đo                                                                                     | Cách đo | Ảnh hưởng tới thiết kế nào                                                                                                                        |
| :----- | :--------------------------------- | :-------------------- | :----------------------------------------------------------------------------------------------- | :-- | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-01 | Thời gian phản hồi (Response Time) | \< 2 giây             | Khi 100 người dùng truy cập đồng thời thực hiện tìm kiếm và lọc phòng trống.                     | Chạy thử 100 người dùng đồng thời, ghi thời gian phản hồi khi tìm và lọc phòng. | Thiết kế Caching (Redis/Memcached), Indexing cơ sở dữ liệu và tối ưu truy vấn.                                                                    |
| NFR-02 | Độ sẵn sàng (Availability)         | ≥ 99.5% uptime        | Hoạt động liên tục 24/7 trong suốt một tháng.                                                    | Ghi thời gian hệ thống hoạt động trong tháng, tính tỷ lệ uptime. | Kiến trúc dự phòng (Redundancy), Load Balancing, Multi-AZ deployment.                                                                             |
| NFR-03 | Bảo mật dữ liệu (Data Security)    | Mã hóa 100%           | Áp dụng cho dữ liệu nhạy cảm: lưu trữ mật khẩu (Bcrypt) và giao dịch thanh toán (TLS 1.3/HTTPS). | Kiểm tra mật khẩu lưu bằng Bcrypt và kết nối thanh toán dùng TLS 1.3/HTTPS. | Thiết kế Database Security, Network Security và quản lý Key mã hóa.                                                                               |
| NFR-04 | Khả năng chịu tải (Scalability)    | Chịu tải 100 CCU      | Trong giờ cao điểm hoặc mùa du lịch bùng nổ đặt phòng.                                           | Chạy thử 100 người dùng đồng thời, ghi nhận hệ thống có xử lý được yêu cầu. | Thiết kế kiến trúc **Monolithic (Nguyên khối)** chạy trên 1 VPS đơn giản hoặc các nền tảng như Vercel/Render kết hợp 1 Database PostgreSQL/MySQL. |
| NFR-05 | Tính toàn vẹn (Integrity)          | 0% lỗi Overbooking    | Khi hệ thống xử lý đồng thời nhiều giao dịch giữ phòng trong cùng 1 giây.                        | Gửi đồng thời nhiều yêu cầu giữ cùng một phòng, đếm số đơn bị trùng. | Chỉ cần sử dụng **Database Transaction (ACID)** và **Row-level locking (Pessimistic Locking)** của CSDL quan hệ là hoàn toàn đủ sức xử lý.        |
| NFR-06 | Thời gian phục hồi (RTO)           | \< 30 phút            | Khi xảy ra sự cố sập server hoặc lỗi cơ sở dữ liệu.                                              | Mô phỏng sự cố, đo thời gian từ lúc ngừng hoạt động đến khi phục hồi. | Chiến lược Backup & Restore (Replication/Snapshot), cơ chế Automated Failover.                                                                    |
| NFR-07 | Khả năng sử dụng (Usability)       | ≤ 3 bước              | Hoàn tất luồng đặt phòng trên giao diện Khách hàng (Mobile Web).                                 | Thực hiện đặt phòng trên Mobile Web và đếm số bước đến khi hoàn tất. | Thiết kế UI/UX, đơn giản hóa luồng Checkout (Checkout Flow).                                                                                      |
| NFR-08 | Tương thích (Compatibility)        | Hiển thị tốt trên 98% | Hỗ trợ các trình duyệt Chrome, Safari, Edge, Firefox trên cả Mobile & Desktop.                   | Kiểm tra hiển thị trên các trình duyệt và thiết bị nêu trên, tính tỷ lệ đạt. | Lựa chọn Frontend Framework, Responsive Design (CSS) và Polyfills.                                                                                |

&nbsp;

## Ràng buộc nghiệp vụ — điều KHÔNG được phép xảy ra

| \#                                                                                                                                                     | Ràng buộc                                                                                                                                                                               | Ai chịu trách nhiệm bảo vệ (lớp nào, điền ở M3)                                                                                                                                                                                       |
| :----------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR-01                                                                                                                                                  | **Chính sách hủy & hoàn cọc:**<br>\- Hủy trước 3 ngày: Hoàn 100%.<br>\- Hủy trước 1-2 ngày: Hoàn 50%.<br>\- Hủy trong vòng 24h / No-show: Không hoàn cọc.                               | **Tầng Logic Nghiệp vụ (Service Layer):** Xử lý tính toán tỷ lệ hoàn tiền khi nhận API Request hủy đơn.<br>**Tầng Background Job:** Chạy lịch trình tự động chuyển trạng thái thành No-show khi quá giờ.                              |
| BR-02                                                                                                                                                  | **Giữ phòng chờ thanh toán:**<br>Tự động hủy đơn và nhả phòng nếu khách không thanh toán cọc trong vòng 15 phút sau khi bấm xác nhận.                                                   | **Tầng Background Job / Message Queue:** Sử dụng Delayed Queue (ví dụ: RabbitMQ/Redis) hoặc Scheduler để tự động kích hoạt tiến trình giải phóng phòng sau đúng 15 phút.                                                              |
| BR-03                                                                                                                                                  | **Phụ thu phí:**<br>\- Vượt số khách tiêu chuẩn: Phụ thu 100 000 VNĐ/người (không vượt tối đa).<br>\- Check-in sớm (\< 12:00) / Check-out trễ (\> 14:00): Phụ thu 30% \- 50% giá phòng. | **Tầng Giao diện (Frontend/UI Layer):** Chặn không cho người dùng chọn vượt quá số khách tối đa.<br>**Tầng Logic Nghiệp vụ (Pricing Service):** Thực hiện tính toán lại tổng tiền dựa trên giờ check-in/out và số người thực tế.      |
| BR-04                                                                                                                                                  | **Chống trùng lịch (Overbooking):**<br>Không tồn tại 2 đơn đặt trùng thời gian cho 1 phòng đang ở trạng thái _Confirmed_ hoặc _Pending Payment_.                                        | **Tầng Cơ sở dữ liệu (Database Layer):** Áp dụng cơ chế khóa Database (Pessimistic Locking / Row-level lock) và Transaction để chặn thao tác ghi đè đồng thời.<br>**Tầng Logic Nghiệp vụ:** Check trạng thái phòng trước khi tạo đơn. |
| Thêm chính sách về thú cưng và trẻ em:                                                                                                                 |                                                                                                                                                                                         |                                                                                                                                                                                                                                       |
| Homestay có cho phép mang thú cưng (Pet-friendly) không? Có phụ thu phí dọn dẹp thú cưng không? Trẻ em dưới bao nhiêu tuổi được miễn phí ở cùng bố mẹ? |                                                                                                                                                                                         |                                                                                                                                                                                                                                       |

&nbsp;

## Câu hỏi còn mở cho khách hàng

- **Mức đặt cọc (Deposit):** Khách bắt buộc phải thanh toán cọc 100% tổng tiền phòng, hay chỉ cần thanh toán cọc 50%, số còn lại thu khi check-in/check-out?

- **Khung giờ check-in/check-out tiêu chuẩn:** Giờ check-in và check-out mặc định là mấy giờ? (Thường là 14h check-in, 12h check-out).

- **Hủy đơn tự động:** Có cần gửi Email cảnh báo cho khách trước 5 phút khi hệ thống chuẩn bị hủy đơn (do hết hạn 15 phút giữ phòng) không?

- **Thanh toán:** Homestay có hỗ trợ máy quẹt thẻ (POS) tại quầy không, hay chỉ nhận tiền mặt và chuyển khoản?
