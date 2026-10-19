# Luồng lõi (Core Flow) — Đặt phòng Homestay

Phụ trách: N02-C  
Tài liệu Thực hành 2: Xây dựng một luồng nghiệp vụ đi được từ đầu đến cuối  
Sơ đồ tuần tự: `diagrams/seq-dat-phong.mmd`

---

## 1. Định nghĩa Luồng lõi (Core Flow)

> **Câu hỏi quyết định:** Tính năng nào mà thiếu nó thì hệ thống homestay hoàn toàn vô nghĩa?  
> **Trả lời:** Tính năng **Tìm phòng trống $\rightarrow$ Điền thông tin $\rightarrow$ Bấm đặt phòng $\rightarrow$ Nhận mã xác nhận**.  
> Tất cả các tính năng khác (đăng nhập, đánh giá, quản trị phòng) đều để sau. Hôm nay tập trung tối đa làm chạy mượt một luồng duy nhất này.

### Trải nghiệm từ đầu đến cuối của người dùng:
1. **Tìm kiếm & lọc phòng:** Khách hàng nhập ngày nhận phòng (check-in), ngày trả phòng (check-out) và số lượng khách. Hệ thống lọc ra các phòng thỏa mãn sức chứa (BR-03) và không bị trùng lịch (BR-04).
2. **Chọn phòng & Nhập thông tin:** Khách hàng tick chọn phòng mong muốn (mặc định không tick sẵn phòng nào để tránh chọn nhầm), nhập Họ tên, Số điện thoại (bắt đầu bằng số 0, đủ 10–11 số), Email.
3. **Xác nhận & Đặt phòng:** Bấm xác nhận thanh toán/đặt phòng.
4. **Hiển thị kết quả:** Màn hình xác nhận thành công hiển thị mã đặt phòng (ví dụ: `KNOCK-1729...`), phòng được khóa lịch. Tải lại trang dữ liệu đơn đặt phòng vẫn còn nguyên vẹn.

---

## 2. Công nghệ lưu trữ dữ liệu (Database)

* **Công nghệ đã chọn:** **Supabase Database (PostgreSQL)**
* **Lý do chọn:**
  * Lưu trữ đám mây thực tế, dữ liệu tập trung cho cả 4 thành viên cùng kiểm thử và demo.
  * Dữ liệu tồn tại bền vững (persistent), sau khi tải lại trang hoặc đổi thiết bị đơn đặt phòng vẫn còn nguyên.
* **Cấu trúc bảng sử dụng cho luồng lõi:**
  * Bảng `rooms`: Lưu danh mục 9 phòng homestay (id, name, type, price, max_guests, ...).
  * Bảng `bookings`: Lưu các đơn đặt phòng thành công (id, booking_code, room_id, guest_name, guest_phone, check_in, check_out, total_amount, status).

---

## 3. Phân chia 4 phần công việc & 4 nhánh (Thực hành 2)

| Người / Nhánh | Phần việc | Mã nguồn phụ trách | Đầu ra thực tế |
| :--- | :--- | :--- | :--- |
| **Người 1**<br>`ph1-man-hinh` | Màn hình giao diện | `src/ui/pages/RoomResultsPage.jsx`<br>`src/ui/pages/BookingPage.jsx`<br>`src/ui/pages/PaymentPage.jsx` | Giao diện React hiển thị danh sách phòng, form nhập thông tin khách hàng, validation regex SĐT `0\d{9,10}` và trang thanh toán. |
| **Người 2**<br>`ph2-luat` | Luật nghiệp vụ | `src/domain/dat-phong.service.ts`<br>`tests/luat/` | Các hàm kiểm tra thuần túy logic: `kiemTraNgay`, `kiemTraSucChua` (BR-03), `coTrungLich` (BR-04). Không phụ thuộc UI hay DB. |
| **Người 3**<br>`ph3-luu-va-doc` | Lưu và đọc dữ liệu | `src/infra/phong.repository.ts`<br>`src/infra/dat-phong.repository.ts`<br>`src/infra/supabase.ts` | Hàm đọc 9 phòng từ Supabase `rooms`, hàm đọc và lưu đơn đặt phòng vào bảng `bookings`. |
| **Người 4**<br>`ph4-ghep` | Ghép nối luồng lõi & Điều phối | `src/app/dat-phong.service.ts`<br>`tests/khac/dat-phong.use-case.test.js` | Tầng App (`DatPhongUseCase`) gọi `ph3` lấy dữ liệu, đưa qua `ph2` kiểm tra ràng buộc, rồi trả về `ph1` hiển thị. Đảm bảo toàn bộ luồng chạy thông suốt từ đầu đến cuối. |

---

## 4. Cách kiểm tra nghiệm thu (Acceptance Criteria)

- [x] **Luồng chạy thông suốt:** Người dùng vào web, chọn ngày, chọn phòng, điền thông tin và bấm đặt phòng thành công.
- [x] **Dữ liệu còn sau khi tải lại trang:** Đơn đặt phòng mới được ghi thành công vào bảng `bookings` trên Supabase với mã đơn `KNOCK-xxxx`.
- [x] **Bảo vệ luật nghiệp vụ:**
  - Không thể đặt phòng nếu số khách vượt quá sức chứa tối đa (`BR-03`).
  - Không thể đặt trùng khoảng ngày với một đơn đã tồn tại (`BR-04`).
  - Số điện thoại bắt buộc phải đúng định dạng số Việt Nam (`0\d{9,10}`).
- [x] **Kiểm thử tự động:** Toàn bộ 13/13 ca kiểm thử (Domain rules + Use Case ghép nối) chạy pass `npm test`.
