# Kiểm thử luật nghiệp vụ homestay

Bộ test bổ sung do Codex viết theo yêu cầu và xác nhận ngoại lệ của người điều khiển ngày 29/10/2026. Không ghi nhận đây là test do thành viên tự viết. Không sửa hai tệp ví dụ có sẵn hoặc test trong `tests/khac/`.

## Căn cứ và phạm vi

Ưu tiên luật hiện hành trong `docs/yeu-cau.md`, `docs/chinh-sach-dat-phong.md`, đặc tả UC-01/02/03 và `diagrams/state.mmd`. Báo cáo hồi cứu có thể nhắc chính sách cũ; không dùng các chính sách cũ đó làm kết quả mong đợi.

| Tệp | Nội dung kiểm tra | Căn cứ đối chiếu |
|---|---|---|
| `BR01-huy-va-hoan-coc.test.js` | Biên 72h, 24h, 14:00 tới từng mili giây; trạng thái được hủy; hoàn trên tiền thực trả; cọc 30% và trả đủ | BR-01, UC-02, chính sách Hủy và hoàn cọc |
| `BR01-no-show-va-ket-thuc.test.js` | Đúng/sau 18:00; chờ duyệt cũng áp dụng no-show; trả đủ giữ đến checkout 12:00/13:00; không tạo check-in giả; dữ liệu cũ thiếu tỷ lệ | BR-01, chính sách Nhận, trả và vắng mặt; mục Thực thi; sơ đồ trạng thái |
| `BR02-giu-phong-va-thanh-toan.test.js` | Chưa tạo đơn chưa giữ phòng; bắt đầu giữ khi tạo thành công; đủ 15 phút hết hạn; VNPAY/biên nhận; thử lại không gia hạn; duyệt đúng/sai; không thanh toán lại đơn đã chuyển trạng thái | BR-02, FR-02/03/08/15, UC-01 |
| `BR03-suc-chua-va-gia.test.js` | Sức chứa tối đa; phụ thu người lớn vượt chuẩn; giá theo số đêm; tổ hợp phòng; cọc 30%/trả đủ; chỉ chọn một quyền lợi khi trả đủ | BR-03, UC-01/03 và chính sách quyền lợi |
| `BR04-chong-trung-lich.test.js` | Các dạng giao khoảng ngày, hai khoảng chỉ chạm đầu/cuối; khác phòng; mọi trạng thái chiếm/nhả lịch; tổ hợp; kiểm tra lại lúc đặt | BR-04, UC-01, bảng ánh xạ trạng thái |
| `UC01-du-lieu-dat-phong.test.js` | Ngày hợp lệ, số điện thoại, tên/email, phòng tồn tại, sức chứa, lưu số tiền và quyền lợi qua bước thanh toán | UC-01, `docs/luong-loi.md` |
| `UC02-huy-phong-va-tai-khoan-hoan.test.js` | Xem trước không ghi; kiểm tra lại lúc xác nhận; hủy nhả lịch trước khi nhập tài khoản; tài khoản sai; hoàn tiền độc lập trạng thái đơn | UC-02; hợp đồng tiếp nhận tài khoản của domain và test domain hiện có |

Các mã `test_BR01_...` đến `test_BR04_...` truy vết bốn BR đã có. `test_UC01_...` và `test_UC02_...` truy vết điều kiện use case, không tạo thêm mã luật mới.

## Chạy

Tại gốc kho, sau khi đã cài các dependency của dự án:

```powershell
# Build TypeScript và chạy toàn bộ test JavaScript, gồm test cũ.
npm.cmd test

# Chỉ chạy tests/luat/; phải build trước vì test import dist/.
npm.cmd run build
node --test tests/luat/*.test.js

# Tệp ví dụ Python cũ; cần môi trường có pytest.
python -m pytest tests -v
```

Windows hiện chặn `npm.ps1`, vì vậy dùng `npm.cmd` và không cần đổi Execution Policy.

Test dùng domain, use case và repository thật. `tests/support/luat-fixture.cjs` nạp bộ đôi query Supabase có sẵn trước khi import repository, chỉ gieo dữ liệu thử trong bộ nhớ. Không đọc `.env`, không gửi thanh toán, không chạy scheduler thật hoặc ghi CSDL thật. Mỗi ca dùng kho booking rỗng; không bật concurrency cho các ca trong cùng file. Các mốc nghiệp vụ dùng thời gian cố định với múi giờ tường minh.

## Kết quả ngày 29/10/2026

- Bổ sung 188 ca trong 7 tệp JavaScript.
- Toàn bộ JavaScript: 231 ca, 230 đạt, 1 thất bại.
- Riêng `tests/luat/`: 190 ca, 189 đạt, 1 thất bại. Hai ca còn lại là ví dụ JavaScript cũ.
- Python chưa chạy được vì trình Python hiện tại thiếu `pytest`.
- Kết quả nguyên văn và nguyên nhân ca thất bại: `log-tac-tu/bo-sung-test-luat.md`.

### Ca thất bại được giữ lại

`test_UC02_tu_choi_tiep_nhan_tai_khoan_lan_hai_theo_hop_dong_domain` mong lần gửi tài khoản thứ hai bị từ chối, theo `LuatHuyPhongService.tiepNhanTaiKhoanHoan()` và ca domain hiện có trong `tests/khac/luat-huy-phong.test.js`.

`HuyPhongUseCase.capNhatTaiKhoanHoan()` đọc `thongTin.refundStatus` để biết đã nhận tài khoản chưa. `HuyPhongRepository.docThongTinHuyPhong()` có tính biến `refundStatus` nhưng không đưa trường này vào đối tượng trả về. Bởi vậy luồng ghép nối luôn coi là chưa nhận và cho gửi lại. Test không bỏ qua hoặc đổi kỳ vọng để che lỗi; mã ứng dụng giữ nguyên.

UC-02 chưa nói rõ quyền sửa/gửi lại tài khoản. Nhóm cần xác nhận hợp đồng chỉ nhận lần đầu đang có ở domain; nếu muốn cho phép sửa, phải thống nhất đặc tả và hợp đồng domain trước. Đây là điểm chưa thống nhất, không phải yêu cầu mới do bộ test tự đặt.

## Phần chưa thể kết luận từ bộ test này

- **Trẻ em/thú cưng:** tài liệu yêu cầu còn câu hỏi mở. UI có tính phí trẻ em nhưng chưa có chính sách nhóm chốt để lấy làm kết quả mong đợi. Các ca phụ thu mới chỉ dùng người lớn.
- **Phụ thu nhận trước 12:00/trả sau 14:00:** tài liệu chỉ ghi khoảng 30–50%, chưa có bảng chọn mức cụ thể và chưa có API nghiệp vụ tính phí này. Không tự chọn một mức để viết test.
- **UC-03 đầy đủ:** repository có thao tác ghi check-in/out nhưng chưa có use case bảo vệ toàn bộ điều kiện, kiểm giấy tờ, cấp Smart Lock và gửi thông báo. Các ràng buộc sức chứa, đã nhận phòng không hủy và no-show được kiểm ở phần đã có; không coi đó là nghiệm thu toàn bộ UC-03.
- **Đồng thời và trigger PostgreSQL:** bộ đôi query không thực thi SQL/transaction/row lock trong `schema.sql`. Test BR-04 kiểm logic và luồng tuần tự, không chứng minh NFR-05 với nhiều giao dịch đồng thời. Cần kiểm thử tích hợp trên CSDL thử riêng để kết luận.
- **Tính năng chưa triển khai và NFR:** đánh giá sau hoàn thành, quản trị, khóa bảo trì, webhook VNPAY thật, hiệu năng, bảo mật, uptime và các tích hợp bên ngoài cần bộ kiểm tương ứng; không thể tuyên bố đạt chỉ bằng test luật không CSDL.

## Dùng làm bằng chứng ô 3 báo cáo Gói 4

Thành viên đối chiếu từng hàng của bảng truy vết với tài liệu, chạy lệnh trên và ghi kết quả thực tế, bao gồm ca thất bại. Ghi rõ bộ test được agent hỗ trợ viết và nhóm đã kiểm lại. Hai tệp `vi-du.test.js` và `test_vi_du.py` tự chứa mã minh họa, không phải bằng chứng mã homestay đáp ứng luật nghiệp vụ.
