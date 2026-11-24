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
3. **Xác nhận & Đặt phòng:** Điền đủ thông tin và bấm đặt; kiểm hạn mức TD-02 theo SĐT rồi tạo đơn cho_thanh_toan thành công, giữ lịch 15 phút. Đã có 3 đơn mở thì cần mã duyệt hợp lệ cho đúng một lần tạo thêm.
4. **Thanh toán và kết quả:** Chọn cọc 30% hoặc trả đủ 100%. VNPAY thành công → da_dat; gửi biên nhận → cho_duyet_coc, không áp dụng hạn 15 phút nữa. Chủ duyệt → da_dat; biên nhận sai → da_huy, nhả lịch. Chi tiết giờ, hoàn cọc và no-show: docs/chinh-sach-dat-phong.md.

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
| **Người 2**<br>`ph2-luat` | Luật nghiệp vụ | `src/domain/luat-dat-phong.service.ts`<br>`tests/luat/` | Các hàm kiểm tra thuần túy logic: `kiemTraNgay`, `kiemTraSucChua` (BR-03), `coTrungLich` (BR-04). Không phụ thuộc UI hay DB. |
| **Người 3**<br>`ph3-luu-va-doc` | Lưu và đọc dữ liệu | `src/infra/phongRepository.js`<br>`src/infra/datPhongRepository.js`<br>`src/infra/supabaseClient.js` | Hàm đọc 9 phòng từ Supabase `rooms`, hàm đọc và lưu đơn đặt phòng vào bảng `bookings`. |
| **Người 4**<br>`ph4-ghep` | Ghép nối luồng lõi & Điều phối | `src/app/dat-phong.service.ts`<br>`tests/khac/dat-phong.use-case.test.js` | Tầng App (`DatPhongUseCase`) gọi `ph3` lấy dữ liệu, đưa qua `ph2` kiểm tra ràng buộc, rồi trả về `ph1` hiển thị. Đảm bảo toàn bộ luồng chạy thông suốt từ đầu đến cuối. |

---

## 4. Cách kiểm tra nghiệm thu (Acceptance Criteria)

- [x] **Luồng chạy thông suốt:** Người dùng vào web, chọn ngày, chọn phòng, điền thông tin và bấm đặt phòng thành công.
- [x] **Dữ liệu còn sau khi tải lại trang:** Đơn đặt phòng mới được ghi thành công vào bảng `bookings` trên Supabase với mã đơn `KNOCK-xxxx`.
- [x] **Bảo vệ luật nghiệp vụ:**
  - Không thể đặt phòng nếu số khách vượt quá sức chứa tối đa (`BR-03`).
  - Không thể đặt trùng khoảng ngày với một đơn đã tồn tại (`BR-04`).
  - Số điện thoại bắt buộc phải đúng định dạng số Việt Nam (`0\d{9,10}`).
- Kết quả kiểm thử chính sách hiện hành được ghi trong log-tac-tu/dong-bo-trang-thai.md; không dùng số lượng ca của phiên cũ để chứng minh luật mới.

## 5. Luồng lỗi và duyệt vượt TD-02 đợt 1

Truy vết: phiếu `dot1_N02_TD-02.md`, ADR-0002, hạng mục #82 và PR tích hợp #116.

| Điều kiện | Kết quả và cách xử lý |
|---|---|
| SĐT sai định dạng | Domain/Use Case từ chối; REST bị CSDL chặn với `TD02_BAD_PHONE`. Sửa SĐT 10–11 số bắt đầu bằng 0. |
| Đã có ít nhất 3 đơn mở, thiếu mã | `kiemTraTaoDonTheoHanMuc` từ chối trước lưu; trigger đếm lại và báo `TD02_LIMIT_3` nếu cần. Thông báo tối đa 3 đơn mở, không tạo rồi hủy. |
| Mã sai, đã dùng hoặc khác SĐT | CSDL trả `TD02_INVALID_CODE`, rollback giao dịch; UI giữ dữ liệu form, không chuyển sang thanh toán. |
| Lỗi đọc số đơn hoặc lỗi ghi | Trả lỗi cho người gọi, không mặc định số đếm bằng 0 hoặc giả lập lưu thành công. |
| Không phải manager hoặc chưa đăng nhập mà cấp mã | UI chặn chế độ preview/không đủ quyền; RPC kiểm JWT thực và trả `TD02_MANAGER_ONLY` hoặc lỗi quyền. |
| Lý do duyệt rỗng hoặc chỉ ký tự trắng | RPC từ chối với `TD02_BAD_GRANT`; chưa cấp lượt duyệt. |
| Khách quay lại sửa SĐT khi đơn đang được giữ và SĐT mới đã đủ 3 đơn mở | UI cập nhật đơn cũ bằng PATCH và không gửi mã duyệt kèm theo. CSDL kiểm lại hạn mức cho SĐT mới và từ chối; form không thể dùng mã duyệt cho lần đổi SĐT này. Giữ nguyên số cũ để tiếp tục hoặc bắt đầu luồng đặt mới theo quy trình hiện có; việc này chưa chứng minh đã hủy hold cũ. |

Quản lý cấp mã cho SĐT và lý do; Use Case/UI chuyển mã đã trim, CSDL chỉ tiêu khi thực sự cần duyệt vượt và tạo được đơn. Trigger dọn hold quá hạn chưa có biên nhận của SĐT đó trước khi đếm, khóa theo SĐT và khóa mã chưa dùng; chỉ một giao dịch có thể tiêu một mã. Các đơn `cho_duyet_coc`, `da_dat`, `da_nhan_phong` và hold còn hạn được tính; trạng thái kết thúc không tính. Đổi SĐT hoặc đưa đơn kết thúc trở lại trạng thái mở cũng phải qua hạn mức. Kiểm chứng cạnh tranh thực tế cần môi trường PostgreSQL có nhiều kết nối; không suy từ mock UI.

## 6. Luồng lỗi dữ liệu phòng từ hệ thống ngoài (TD-07 đợt 2)

Truy vết: phiếu `dot2_N02_TD-07.md`, ADR-0003 (T3), hạng mục #117, #133, #134, #136.

| Điều kiện | Kết quả và cách xử lý |
|---|---|
| Bản sao `rooms` trống, hoặc phòng thiếu `fetched_at` | `DatPhongUseCase` báo `LOI_KHONG_TAI_DUOC_PHONG`; UI hiện "Không tải được dữ liệu phòng", không giữ phòng, không tạo đơn. |
| Bản sao cũ hơn 1 giờ (`luat-tuoi-du-lieu-phong.ts`) | UI vẫn hiện phòng kèm cảnh báo (`RoomReplicaNotice`), khóa nút xác nhận. `DatPhongUseCase.giuPhong`, `datPhong` và `guestBookingClient.save` khi tạo đơn đều từ chối với thông báo dữ liệu đã cũ hơn 1 giờ. |
| Đang có lượt giữ còn hạn, đúng phòng và ngày đã giữ, nhưng bản sao vừa quá 1 giờ | Tiếp tục được trong hạn giữ 15 phút. Đổi phòng hoặc ngày thì App kiểm lại tuổi dữ liệu trước PATCH và chặn nếu đã cũ (#136, PR #152). |
| Mã phòng không có trong bản sao, hoặc phòng `is_active=false` khi tạo đơn mới | Trigger `guard_booking_room_ids` từ chối với `TD07_ROOM_UNKNOWN` hoặc `TD07_ROOM_INACTIVE`. |
| API phòng ngoài lỗi, ngừng, vượt 60 lệnh/phút hoặc trả rỗng khi đồng bộ | `dongBoPhong.js` dừng, bản sao và `fetched_at` giữ nguyên; tuổi dữ liệu tiếp tục tăng cho tới lần đồng bộ thành công. |

Giới hạn: kiểm tuổi dữ liệu mới ở App/UI; lệnh ghi thẳng `bookings` qua REST chưa bị CSDL chặn theo tuổi dữ liệu (chờ #132). Chưa có lịch chạy `dongBoPhong.js` (#131).
