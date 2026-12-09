# Đặc tả use case — UC-02 Hủy phòng và nhận hoàn cọc

Phụ trách: N02-B

|                     |                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Tác nhân chính**  | Khách hàng                                                                                                  |
| **Tác nhân phụ**    | Chủ / Quản lý (xác nhận đã chuyển hoàn), Ngân hàng / Cổng hoàn tiền                                         |
| **Điều kiện trước** | cho_thanh_toan, cho_duyet_coc hoặc da_dat; chưa nhận phòng thực tế và trước 14:00 ngày nhận (giờ Việt Nam). |
| **Điều kiện sau**   | da_huy, nhả lịch, tính hoàn trên số tiền đã trả và theo dõi hoàn tiền riêng.                                |
| **Truy vết**        | FR-05, BR-01                                                                                                |

## Luồng chính

| Bước | Tác nhân làm                                                                                                   | Hệ thống đáp                                                                                                                                                                                                                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Khách hàng mở trang tra cứu đơn đặt phòng bằng mã đơn, chọn mục "Hủy phòng".                                   | Kiểm tra trạng thái đơn. Áp dụng quy tắc BR-01 tính toán tỷ lệ hoàn cọc (100%, 50% hoặc 0%) dựa trên khoảng thời gian còn lại đến giờ check-in. Hiển thị bảng tóm tắt chi phí và số tiền cọc được hoàn dự kiến.                                               |
| 2    | Khách hàng đọc chính sách hoàn tiền, chọn lý do hủy và bấm "Xác nhận hủy phòng".                               | Cập nhật trạng thái đơn thành "da_huy", giải phóng lịch phòng. Chuyển sang màn hình cung cấp tài khoản ngân hàng để nhận tiền hoàn.                                                                                                                           |
| 3    | Khách hàng nhập tên ngân hàng, số tài khoản và họ tên chủ tài khoản thụ hưởng, nhấn "Gửi thông tin nhận tiền". | Kiểm tra tài khoản hợp lệ và tiền hoàn dương. Chỉ cập nhật đơn đã hủy, chưa nhận tài khoản; CSDL ghi `refund_status = 'da_tiep_nhan_tai_khoan'` và thời điểm tiếp nhận. Chỉ sau khi CSDL xác nhận đúng một đơn được cập nhật mới hiển thị màn hình tiếp nhận. |
| 4    | Quản lý chuyển tiền tới tài khoản khách ngoài hệ thống, mở đơn trên cổng quản lý, nhập mã giao dịch và bấm "Xác nhận đã hoàn". | `CancelRefundActions` trên `ManagerPortal` gọi RPC `confirm_booking_cancel_refund`; RPC kiểm phiên quản lý, khóa đơn, kiểm `da_huy`, `refund_amount > 0`, `da_tiep_nhan_tai_khoan`; ghi `da_hoan_tien`, `refund_completed_at`, `refund_transaction_code`. Trang tra cứu của khách hiện khoản hoàn đã hoàn tất. |

## Luồng thay thế

- Đổi ý trước xác nhận: giữ nguyên đơn.
- Chưa nhập tài khoản: vẫn da_huy, có thể bổ sung sau.
- Đơn chờ thanh toán chưa trả tiền: không hoàn, không cần tài khoản.

## Luồng lỗi

- Từ đúng 14:00 ngày nhận hoặc đã nhận phòng thực tế: từ chối hủy, hoàn 0%, không đổi trạng thái. Quyền lợi nhận sớm không đổi mốc chính sách.
- Đơn đã hủy, hoàn thành hoặc no_show: không hủy lại.
- Tài khoản thiếu hoặc sai: báo lỗi và nhập lại, đơn vẫn đã hủy.

**3f. Gửi lại tài khoản hoặc lưu thất bại:**

- 3f.1. Nếu đơn đã có bất kỳ thông tin tài khoản hoặc thời điểm tiếp nhận nào, lần gửi tiếp theo, dù cùng hay khác tài khoản, bị từ chối; tài khoản đã lưu không đổi.
- 3f.2. Nếu CSDL báo lỗi hoặc không cập nhật đúng một đơn, hiển thị lỗi tại form, không chuyển sang màn hình đã tiếp nhận. Khách hàng tải lại để xem trạng thái thực tế trước khi thử tiếp.

**4a. Quản lý xác nhận hoàn không hợp lệ (#221):**

- 4a.1. Tài khoản lễ tân hoặc khách gọi RPC hay ghi thẳng cột hoàn tiền: CSDL từ chối, đơn không đổi.
- 4a.2. Đơn chưa tiếp nhận tài khoản, đã `da_hoan_tien`, `refund_amount = 0` hoặc thiếu mã giao dịch: từ chối với thông báo cụ thể, không ghi đè mã giao dịch cũ.

## Ràng buộc liên quan

- BR-01: so với **14:00 ngày nhận, UTC+07:00**, trên số tiền đã trả:
  - > 72 giờ: 100%.
  - 24 đến 72 giờ, gồm hai đầu: 50%.
  - > 0 và <24 giờ: 30%.
  - Từ đúng 14:00 hoặc đã nhận phòng: không hủy, 0%.
- HuyPhongUseCase gọi LuatHuyPhongService, lưu qua HuyPhongRepository.
- No-show là sự kiện hệ thống: sau 18:00 chỉ đơn đã đặt cọc 30% chưa nhận phòng mới chuyển no_show, nhả lịch, không hoàn. Trả đủ giữ đến checkout.
