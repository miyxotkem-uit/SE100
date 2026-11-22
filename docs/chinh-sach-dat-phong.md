# Chính sách vòng đời đơn đặt phòng

Phụ trách: N02-C

Luật được người điều khiển chốt ngày 29/10/2026. Tài liệu này cùng BR-01 đến BR-04 trong `yeu-cau.md` là căn cứ đồng bộ đặc tả, sơ đồ, mã và test. Mọi giờ là giờ Việt Nam (UTC+07:00).

## Giữ phòng và thanh toán

- Chọn phòng hoặc nhập thông tin chưa giữ lịch. Sau khi điền đủ thông tin, bấm đặt và tạo đơn thành công: `cho_thanh_toan`, giữ 15 phút từ `created_at`.
- Đúng mốc 15 phút chưa thanh toán thành công hoặc tiếp nhận biên nhận: `da_huy`, nhả lịch. Thử lại thanh toán không gia hạn.
- Tiếp nhận biên nhận chuyển khoản trong hạn: `cho_duyet_coc`, đã đặt thành công nhưng chưa được chủ duyệt; tiếp tục chiếm lịch và không áp dụng hạn 15 phút. Duyệt hợp lệ → `da_dat`; biên nhận sai → hủy ngay, ghi lý do và nhả lịch. Biên nhận sai không được coi là tiền đã xác minh để hoàn.
- VNPAY xác nhận thành công trong hạn → `da_dat`.
- Cập nhật Câu 1 ngày 17/11/2026, hạng mục #129. Chuyển khoản chỉ ghi `deposit_paid` khi quản lý duyệt. Khách gửi biên nhận thì tiền đã xác minh bằng 0. Nhân viên và quản lý đọc được biên nhận, chỉ quản lý duyệt hoặc từ chối.
- Biên nhận JPG, PNG hoặc PDF tối đa 10 MB nằm trong bucket riêng tư `booking-receipts`. Khách có mã đơn còn hạn chỉ được tải lên; liên kết đọc ký bằng phiên nhân viên/quản lý hết hạn sau 300 giây, cùng thời hạn kỹ thuật hiện dùng cho ảnh giấy tờ.
- Khi hủy hoặc từ chối đơn `cho_duyet_coc`, không phát sinh hoàn từ số tiền khách tự khai, kể cả dữ liệu được ghi trước khi sửa #129.
- Chọn trả 30% hoặc 100% tổng tiền. Tiền hoàn tính trên số tiền đã trả, không tính phần còn nợ.

## Hủy và hoàn cọc (BR-01)

Mốc cố định **14:00 ngày nhận phòng**. Chỉ hủy trước mốc này và khi chưa nhận phòng thực tế.

| Thời gian còn lại | Hoàn trên số tiền đã trả |
|---|---|
| >72 giờ | 100% |
| 24 đến 72 giờ, gồm hai đầu | 50% |
| >0 và <24 giờ | 30% |
| ≤0 giờ hoặc đã nhận phòng | Không được hủy, 0% |

Đơn chờ thanh toán chưa trả tiền: không phát sinh hoàn. Hủy nhả lịch ngay; theo dõi hoàn tiền riêng qua `refund_status`, không đổi trạng thái đơn khi chuyển khoản hoàn tất.

## Phụ thu và cam kết chưa áp dụng (quyết định nhóm 17/11/2026)

- BR-03: phụ thu **100.000đ/người lớn vượt tiêu chuẩn/đêm**, tính riêng từng phòng của tổ hợp. Người lớn và trẻ em phải được phân bổ vào từng phòng; cả hai nhóm đều tính vào sức chứa tối đa của phòng. Trẻ em chưa có phụ thu đã chốt nên không cộng vào tổng giá.
- Chưa áp dụng mức phí trẻ em hoặc thú cưng. Giao diện không công bố mức tiền hay điều kiện thu cho hai nhóm này khi chưa có luật được nhóm chốt.
- Chưa có cam kết thời hạn xử lý hoàn tiền 72 giờ. Các mốc **trên 72 giờ / 24–72 giờ** trong BR-01 chỉ quyết định **tỷ lệ hoàn cọc theo thời điểm hủy**, không phải thời hạn chuyển tiền hoàn.

## Nhận, trả và vắng mặt

- Chuẩn nhận 14:00, trả 12:00. Theo kết luận Câu 7 ngày 17/11/2026, BR-03 thu nhận sớm khi nhận trước 14:00 và trả trễ khi trả sau 12:00 (UTC+07:00); đúng giờ chuẩn không phụ thu. Lễ tân chọn tỷ lệ phụ thu 30% hoặc 50% giá phòng như hiện hành.
- Trả đủ 100% đã chọn `nhan_som`: nhận từ 13:00 ngày nhận không phụ thu nhận sớm; đã chọn `tra_muon`: trả đến 13:00 ngày trả không phụ thu trả trễ. Trước/sau mốc quyền lợi tương ứng vẫn phụ thu; quyền lợi không miễn phí cho chiều còn lại.
- Khách chọn **một** quyền lợi tại bước thanh toán: `nhan_som` (13:00 ngày nhận) **hoặc** `tra_muon` (13:00 ngày trả). Khi tính phụ thu, chỉ áp dụng quyền lợi hợp lệ trên đơn ghi nhận trả đủ 100% và có số tiền trả trước bằng tổng đơn. Đơn thiếu dữ liệu xác nhận đủ điều kiện áp dụng mốc chuẩn. Quyền lợi không làm thay đổi mốc hủy 14:00. Trang thanh toán lưu lựa chọn vào trường `benefit` của đơn.
- Sau 18:00 ngày nhận (đúng 18:00 chưa quá mốc), đơn đã đặt cọc 30% chưa check-in → `no_show`, lưu lý do/thời điểm, nhả lịch, không hoàn cọc.
- Báo cáo doanh thu tính đơn `no_show` theo tiền thực nhận (tiền cọc + tiền thu thêm), không tính phần còn lại của tổng đơn và không ghi công nợ (#160). Đơn không tính vào số đơn hiệu lực, số đơn hủy hay tỷ lệ lấp đầy.
- Đơn ghi nhận tỷ lệ 100% không chuyển no-show. Nếu khách không đến, giữ đến checkout rồi chuyển `da_tra_phong`. Với đơn đã xác nhận, chỉ giữ đến 13:00 khi có `tra_muon` và số tiền trả trước bằng tổng đơn. Các đơn còn lại trong nhóm này áp dụng giờ trả chuẩn 12:00. Không tạo dữ liệu check-in thực tế giả.
- Khách đã check-in: `da_nhan_phong`; lễ tân xác nhận checkout → `da_tra_phong`.

Quy tắc no-show và kết thúc thời gian giữ cũng áp dụng cho đơn đã gửi biên nhận cho_duyet_coc theo tỷ lệ khách khai đã chuyển, vì trạng thái này được tính là đã đặt. Duyệt biên nhận chỉ áp dụng khi đơn vẫn đang cho_duyet_coc.

## Ánh xạ trạng thái

| bookings.status | Chiếm lịch |
|---|---|
| cho_thanh_toan | Có, trong hạn 15 phút |
| cho_duyet_coc | Có, không áp dụng hạn 15 phút |
| da_dat | Có |
| da_nhan_phong | Có |
| da_tra_phong | Không |
| da_huy | Không |
| no_show | Không, giữ riêng để truy vết |

Đối tượng trung tâm của `diagrams/state.mmd` là **đơn đặt phòng**. Vệ sinh/bảo trì thuộc vòng đời phòng riêng.

## Thực thi

- `src/domain/chinh-sach-dat-phong.ts`: mốc giờ, hoàn cọc, quyền lợi và chuyển trạng thái quá hạn.
- `DatPhongUseCase`: tạo đơn, nhận thanh toán, duyệt cọc; `xuLyDonQuaHan()` là điểm gọi cho scheduler.
- `src/infra/schema.sql`: các cột lưu trạng thái, tỷ lệ đã chọn, quyền lợi và thời điểm hoàn thành. Không tự suy đoán tỷ lệ cho dữ liệu lịch sử thiếu thông tin.
- Kho chưa có scheduler hoặc webhook VNPAY hoạt động. Khi triển khai cần nối scheduler vào `xuLyDonQuaHan()` và xác thực webhook trước `ghiNhanThanhToan()`. UI VNPAY vẫn mô phỏng.
- Chưa áp dụng migration hay chạy tác vụ trên CSDL thật trong phiên agent.

Điểm vào scheduler có sẵn: sau build, chạy node src/infra/xuLyDonQuaHan.js trong môi trường triển khai đã cấu hình Supabase. Lệnh này ghi dữ liệu; agent không chạy nó trong phiên này. Khi thiếu tỷ lệ thanh toán ở đơn lịch sử, tác vụ trả cảnh báo để quản lý xác minh và không tự hủy đơn đó.
