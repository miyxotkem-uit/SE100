# Báo cáo review chéo — N02 đọc N01

**Người thực hiện:** N02-B. **Thời điểm đọc:** 12/11/2026; đối chiếu hai mốc của N01 sau Gói 3 ([`goi-3`](https://github.com/uit-se100-2026-hk1/se100-N01/tree/goi-3)) và sau Gói 4 ([`goi-4`](https://github.com/uit-se100-2026-hk1/se100-N01/tree/goi-4)). Nhận xét hướng vào mã và tài liệu, không đánh giá thành viên N01.

## 1. Phạm vi đã đọc

Đọc [PR #8–#9](https://github.com/uit-se100-2026-hk1/se100-N01/pull/9) (Gói 3), [PR #10–#12](https://github.com/uit-se100-2026-hk1/se100-N01/pull/12) (mô hình Gói 4); các đặc tả `docs/dac-ta-UC-03.md`, `docs/dac-ta-UC-05.md`, `docs/dac-ta-UC-09.md`, `docs/yeu-cau.md`, `docs/tu-danh-gia-M3.md`; sơ đồ lớp, trạng thái và ba sơ đồ tuần tự; mã `src/js/app.js`, `src/service/borrowRules.js`, `src/data/data.js`, `functions/api/borrow-requests.js` và migration `001_initial.sql`. Không đọc toàn bộ lịch sử commit, không chạy ứng dụng hay kết nối CSDL N01 vì đây là review chỉ đọc trên GitHub. Đã loại khỏi các phát hiện những hạn chế N01 tự ghi trong `docs/tu-danh-gia-M3.md` và `bao-cao/goi3-dac-ta.md`.

## 2. Ba phát hiện

### Phát hiện 1 — Nội dung sách có thể được diễn giải thành HTML

**N02-B.** [`src/js/app.js:14–23`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/src/js/app.js#L14-L23) đưa `title` và `author` từ API vào `innerHTML` mà không mã hóa. Nếu dữ liệu sách chứa thẻ HTML hoặc mã sự kiện, trình duyệt có thể thực thi nội dung đó khi hiển thị danh sách. Đây là rủi ro suy ra từ mã, chưa được thử khai thác. Nên tạo phần tử DOM và gán `textContent` cho dữ liệu sách.

### Phát hiện 2 — Đường import của luật gửi yêu cầu không tồn tại

**N02-B.** [`src/service/borrowRules.js:2`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/src/service/borrowRules.js#L2) import `./data.js`, nhưng cây tệp ở [`goi-4`](https://github.com/uit-se100-2026-hk1/se100-N01/tree/goi-4/src) chỉ có `src/data/data.js`. Khi một màn hình import `borrowRules.js`, trình duyệt sẽ không tải được module, nên `validateBorrowRequest` và `submitBorrowRequest` không chạy. Cần sửa đường dẫn và kiểm thử import thật từ trang dùng luật.

### Phát hiện 3 — Tên trạng thái phiếu khác nhau giữa đặc tả và mô hình

**N02-B.** [`docs/dac-ta-UC-05.md:24–27`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/docs/dac-ta-UC-05.md#L24-L27) dùng `CHO_NGUOI_MUON_XAC_NHAN_NHAN_SACH`, còn [`diagrams/state.mmd:12–15`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/diagrams/state.mmd#L12-L15) và enum trong [`class.mmd`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/diagrams/class.mmd) dùng `CHO_NHAN_SACH`. Hai tên cho cùng bước giao sách có thể khiến phần lưu trữ hoặc kiểm trạng thái dùng sai giá trị, làm hỏng luồng xác nhận nhận sách. Cần chốt một tên và cập nhật mọi chỗ trong UC-05.

## 3. Một điều làm tốt

[`001_initial.sql:83–85`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/supabase/migrations/001_initial.sql#L83-L85) tạo unique index cho cặp người mượn–sách khi yêu cầu còn `PENDING`. Cách này bảo vệ quy tắc không gửi trùng ở CSDL, kể cả khi hai yêu cầu được gửi gần như đồng thời; nó bổ sung cho bước kiểm tra ở [`functions/api/borrow-requests.js`](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/functions/api/borrow-requests.js).

## 4. Đề xuất

N01 nên (1) thay `innerHTML` bằng dựng DOM với `textContent` và thử tiêu đề sách chứa thẻ HTML; (2) sửa import thành đường dẫn tới `src/data/data.js`, rồi chạy kiểm tra tải module; (3) thống nhất `CHO_NHAN_SACH` trong UC-05 với `class.mmd` và `state.mmd`, sau đó tìm toàn kho tên trạng thái cũ để loại hết chỗ lệch.
