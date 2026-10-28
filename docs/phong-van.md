# **Phỏng vấn**

**Người được phỏng vấn:** Anh Trường \- Bạn học cùng lớp, chủ homestay (gồm các khu Đông, Tây, Nam, Bắc và Trung tâm).

**Mục tiêu:** Khảo sát các khó khăn khi quản lý đặt phòng và mong muốn về hệ thống phần mềm.

# **1\. Khó khăn trong việc tư vấn sức chứa và phụ thu (FR-01, BR-03)**

* **Hiện trạng:** Khách hàng đi theo nhóm đông thường muốn nài nỉ ở chung một phòng để tiết kiệm chi phí, khiến chủ nhà mất nhiều thời gian giải thích về phụ thu và giới hạn người.
* **Giải pháp mong đợi:** Hệ thống cần hiển thị rõ ràng thông tin của 5 hạng phòng đặc trưng (Khu Đông, Tây, Nam, Bắc, VIP Trung tâm), bao gồm sức chứa tiêu chuẩn và sức chứa tối đa của mỗi hạng (ví dụ: phòng VIP tiêu chuẩn 2 người, tối đa 4 người). Khi khách chọn số lượng người vượt tiêu chuẩn, hệ thống tự động tính tiền phụ thu và **chặn ngay** không cho đặt nếu vượt quá sức chứa tối đa.

# **2\. Nỗi lo trùng lịch và quy trình thanh toán (FR-02, BR-04)**

* **Hiện trạng:** Việc chốt đơn thủ công qua tin nhắn/điện thoại thường xuyên dẫn đến tình trạng trùng lịch (hai khách đặt cùng 1 phòng), gây thiệt hại đền bù.
* **Giải pháp mong đợi:** Khách hàng rất ủng hộ cơ chế chống trùng lịch tự động. Cụ thể, sau khi khách điền đủ thông tin, bấm "Đặt phòng" và tạo đơn thành công, hệ thống mới khóa (hold) phòng đó lại. Hệ thống sẽ cho khách thời hạn đúng 15 phút để thực hiện thanh toán (cọc 30% hoặc thanh toán 100%), đủ 15 phút chưa thanh toán thành công hoặc gửi biên nhận thì nhả lịch. Tiếp nhận biên nhận trong hạn chuyển cho_duyet_coc, tiếp tục giữ lịch không áp dụng hạn 15 phút; biên nhận sai thì hủy ngay.

# **3\. Quản lý chính sách hoàn tiền và quy định No-show**

* **Hiện trạng:** Khách hàng thường thắc mắc hoặc tranh cãi về tiền cọc khi muốn hủy phòng sát ngày.
* **Giải pháp mong đợi:** Hệ thống cần hiển thị minh bạch các chính sách để khách yên tâm ngay từ bước đặt:
  * Hủy trước trên 72 giờ: hoàn 100% số tiền đã trả.
  * Hủy trước 24–72 giờ (gồm hai đầu): hoàn 50%; trên 0 đến dưới 24 giờ: hoàn 30%. Từ 14:00 ngày nhận hoặc đã nhận phòng: không được hủy, hoàn 0%.
  * Trường hợp khách không đến nhận phòng (no-show): Sau 18:00 ngày nhận, chỉ đơn đã đặt cọc 30% chưa nhận phòng chuyển no_show và nhả lịch, không hoàn cọc. Đơn trả đủ 100% vẫn giữ đến checkout dù khách không đến.

