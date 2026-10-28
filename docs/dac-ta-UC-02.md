# Đặc tả use case — UC-02 Hủy phòng và nhận hoàn cọc

Phụ trách: N02-B

| | |
|---|---|
| **Tác nhân chính** | Khách hàng |
| **Tác nhân phụ** | Ngân hàng / Cổng hoàn tiền |
| **Điều kiện trước** | cho_thanh_toan, cho_duyet_coc hoặc da_dat; chưa nhận phòng thực tế và trước 14:00 ngày nhận (giờ Việt Nam). |
| **Điều kiện sau** | da_huy, nhả lịch, tính hoàn trên số tiền đã trả và theo dõi hoàn tiền riêng. |
| **Truy vết** | FR-05, BR-01 |

## Luồng chính

| Bước | Tác nhân làm | Hệ thống đáp |
|---|---|---|
| 1 | Tra cứu đơn, chọn hủy. | Kiểm tra điều kiện hủy; hiển thị khoản hoàn BR-01. |
| 2 | Nhập lý do, xác nhận hủy. | Kiểm tra lại trạng thái/thời gian, đổi da_huy, nhả lịch, lưu khoản hoàn và khấu trừ. |
| 3 | Nếu có tiền hoàn, cung cấp tài khoản. | Kiểm tra, lưu tài khoản, ghi nhận trạng thái hoàn đang xử lý. |
| 4 | Chủ nhà xác nhận đã chuyển tiền hoàn. | Cập nhật refund_status, đơn vẫn da_huy. |

## Luồng thay thế

- Đổi ý trước xác nhận: giữ nguyên đơn.
- Chưa nhập tài khoản: vẫn da_huy, có thể bổ sung sau.
- Đơn chờ thanh toán chưa trả tiền: không hoàn, không cần tài khoản.

## Luồng lỗi

- Từ đúng 14:00 ngày nhận hoặc đã nhận phòng thực tế: từ chối hủy, hoàn 0%, không đổi trạng thái. Quyền lợi nhận sớm không đổi mốc chính sách.
- Đơn đã hủy, hoàn thành hoặc no_show: không hủy lại.
- Tài khoản thiếu hoặc sai: báo lỗi và nhập lại, đơn vẫn đã hủy.

## Ràng buộc liên quan

- BR-01: so với **14:00 ngày nhận, UTC+07:00**, trên số tiền đã trả:
  - >72 giờ: 100%.
  - 24 đến 72 giờ, gồm hai đầu: 50%.
  - >0 và <24 giờ: 30%.
  - Từ đúng 14:00 hoặc đã nhận phòng: không hủy, 0%.
- HuyPhongUseCase gọi LuatHuyPhongService, lưu qua HuyPhongRepository.
- No-show là sự kiện hệ thống: sau 18:00 chỉ đơn đã đặt cọc 30% chưa nhận phòng mới chuyển no_show, nhả lịch, không hoàn. Trả đủ giữ đến checkout.
