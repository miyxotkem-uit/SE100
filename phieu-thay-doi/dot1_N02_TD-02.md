# Phiếu thay đổi đã sinh — TD-02 · Giới hạn trên nhiều đối tượng

| Ô | Nội dung |
|---|---|
| Nhóm | N02 (cụm 1, vị trí 2) |
| Hệ thống | Quản lý homestay vài phòng |
| Đợt | 1 |
| Mã đợt | 6ALT |
| Ngày chạy | 2026-10-31 · người chạy N02-B · công cụ Antigravity |
| Commit kho | 248d1732112667483f3a0286c93a922456c6ef31 |
| Mã phiếu | TD-02 · theo ma trận: đợt 1, vị trí 2 |

## Hồ sơ kho dùng cho phiếu
- Đối tượng trung tâm: Đơn đặt phòng (bookings) · nguồn: `diagrams/state.mmd:3` (`%% Đối tượng trung tâm: một đơn đặt phòng (bookings).`) · theo quy tắc H6.1
- Tác nhân chính: Khách hàng · nguồn: `docs/yeu-cau.md:9` (bảng Tác nhân dòng 1; 6 yêu cầu chức năng FR-01 đến FR-06)
- Trạng thái của ĐTTT: `ChoThanhToan` (cho_thanh_toan), `ChoDuyetCoc` (cho_duyet_coc), `DaXacNhan` (da_dat), `DangO` (da_nhan_phong), `HoanThanh` (da_tra_phong), `DaHuy` (da_huy), `VangMat` (no_show) · nguồn: `diagrams/state.mmd:4-10`. Luồng chính: `cho_thanh_toan` -> `da_dat` -> `da_nhan_phong` -> `da_tra_phong`. Trạng thái kết thúc thành công: `da_tra_phong`. Trạng thái kết thúc không thành công: `da_huy`. Trạng thái kết thúc khác: `no_show`. Trạng thái đang mở (trừ các trạng thái kết thúc): `cho_thanh_toan`, `cho_duyet_coc`, `da_dat`, `da_nhan_phong`.
- Đường tạo ĐTTT:
  + Use case UC2 (Đặt phòng và thanh toán cọc) · nguồn: `diagrams/use-case.mmd:11`, `docs/dac-ta-UC-02.md:1` (Phụ trách: N02-B)
  + Hàm `DatPhongUseCase.datPhong` · nguồn: `src/app/dat-phong.service.ts:191`
  + Hàm `DatPhongRepository.luuDonDatPhong` · nguồn: `src/infra/datPhongRepository.js:12`
  + Hàm `saveBookingToDatabase` (gọi REST API Supabase `POST /rest/v1/bookings`) · nguồn: `src/ui/App.jsx:237, 270`
  + Hàm tạo đơn mẫu `HuyPhongRepository.khoiTaoDonMauHuyPhong` · nguồn: `src/infra/huyPhongRepository.js:279`
  + Hàm tạo đơn mẫu `NhanVienRepository.khoiTaoDonMau` · nguồn: `src/infra/nhanVienRepository.js:372`
  + Hàm tạo đơn mẫu `QuanLyRepository.khoiTaoDonMau` · nguồn: `src/infra/quanLyRepository.js:537`
- Người phụ trách tệp liên quan: `diagrams/class.mmd`: `N02-A`; `diagrams/state.mmd`: `N02-C`; `docs/dac-ta-UC-02.md`: `N02-B`; `diagrams/use-case.mmd`: `N02-C`; `diagrams/seq-dat-phong.mmd`: `N02-C`.

## Tình huống khung (nguyên văn)
Sau một thời gian chạy thử, khách hàng thấy vài <tác nhân chính> giữ rất nhiều <ĐTTT> chưa xong cùng lúc, làm người khác không dùng được. Khách yêu cầu luật mới: mỗi <tác nhân chính> chỉ được có một số <ĐTTT> đang mở. Luật phải đúng dù <ĐTTT> được tạo từ đâu. Quản trị viên được cho một người vượt giới hạn khi có lý do.

## Tình huống may đo
Chào nhóm N02, qua đợt chạy thử hệ thống Quản lý homestay vài phòng, chúng tôi thấy một số Khách hàng tạo giữ quá nhiều Đơn đặt phòng chưa xong cùng lúc, làm khách khác không đặt được phòng. Homestay yêu cầu áp dụng luật mới: mỗi Khách hàng chỉ được có tối đa 3 Đơn đặt phòng đang mở (chờ thanh toán, chờ duyệt cọc, đã xác nhận hoặc đang ở). Lần tạo thứ 4 phải bị từ chối ngay lúc tạo, thông báo nêu rõ giới hạn 3 đơn. Luật phải được kiểm soát ở mọi đường tạo đơn trong hệ thống (gồm use case UC2, DatPhongUseCase và API lưu đơn). Quản trị viên được cho phép vượt giới hạn từng lần: mỗi lần được tạo thêm đúng 1 đơn đặt phòng, bắt buộc ghi rõ lý do; hệ thống lưu mã người duyệt và thời điểm.

## Tham số cố định
- Mỗi Khách hàng có tối đa **3** Đơn đặt phòng đang mở. "Đang mở" là ở bất kỳ trạng thái nào trừ trạng thái kết thúc (`da_tra_phong`, `da_huy`, `no_show`), cụ thể là `cho_thanh_toan`, `cho_duyet_coc`, `da_dat`, `da_nhan_phong`.
- Lần tạo thứ 4 bị từ chối ngay lúc tạo, thông báo nêu rõ giới hạn 3. Không được tạo rồi mới huỷ.
- Luật áp ở **mọi** đường tạo Đơn đặt phòng có trong kho (liệt kê trong mục Chi tiết may đo) và mọi đường thêm sau này.
- Quản trị viên cho phép vượt từng lần: mỗi lần cho tạo thêm đúng **1** Đơn đặt phòng, bắt buộc ghi lý do; hệ thống lưu mã người cho phép và thời điểm.

## Chi tiết may đo
- Ô băm: Phiếu TD-02 không có ô băm ngẫu nhiên.
- Danh sách mọi đường tạo Đơn đặt phòng trong kho:
  1. Use case: `UC2` (Đặt phòng và thanh toán cọc) — `diagrams/use-case.mmd:11`, đặc tả `docs/dac-ta-UC-02.md:1`
  2. Tầng ứng dụng: hàm `DatPhongUseCase.datPhong` — `src/app/dat-phong.service.ts:191`
  3. Tầng hạ tầng: hàm `DatPhongRepository.luuDonDatPhong` — `src/infra/datPhongRepository.js:12`
  4. Giao diện người dùng: hàm `saveBookingToDatabase` (gọi REST API Supabase `POST /rest/v1/bookings`) — `src/ui/App.jsx:237, 270`
  5. Các hàm khởi tạo đơn mẫu trong repository:
     - `HuyPhongRepository.khoiTaoDonMauHuyPhong` — `src/infra/huyPhongRepository.js:279`
     - `NhanVienRepository.khoiTaoDonMau` — `src/infra/nhanVienRepository.js:372`
     - `QuanLyRepository.khoiTaoDonMau` — `src/infra/quanLyRepository.js:537`

## Giá trị trung gian để kiểm lại
- K = `N02-6ALT` · S = 500 (tính theo mã ASCII: 78 + 48 + 50 + 45 + 54 + 65 + 76 + 84 = 500)
- Hồ sơ: H6 xác định đối tượng trung tâm `Đơn đặt phòng (bookings)` trực tiếp từ dòng 3 của `diagrams/state.mmd` theo H6.1 (không có hoà, không cần S_0)
- TD-02 không có ô băm may đo

## Việc nhóm phải làm
1. Một hạng mục trên tab Issues, nhãn `phieu-thay-doi`, ô Truy vết ghi TD-02. Given–When–Then dùng đúng các con số ở mục Tham số cố định.
2. Một ADR `adr/NNNN-xu-ly-TD-02.md` theo khuôn `adr/0000-mau-xu-ly-phieu.md`, năm phần:
   1. bảng tác động lập trước khi sửa: lớp hay module phải sửa; lớp không phải sửa và vì sao; chỗ thiết kế làm việc khó hơn mức cần;
   2. ít nhất hai phương án thiết kế, mỗi phương án được gì, mất gì;
   3. phương án chọn và người quyết;
   4. cái phải đánh đổi, sơ đồ nào phải cập nhật;
   5. kết quả thực tế: số lớp đã sửa thật so với bảng tác động, PR hiện thực; điền ở Gói 5.
3. Một PR hiện thực có `Đóng #<số hạng mục>`, xong trước hạn Gói 6.

## Điều nhóm phải chứng minh
Luật trên một tập đối tượng nằm ở một lớp chịu trách nhiệm rõ, mọi đường tạo đều đi qua lớp đó, không nằm ở controller hay giao diện; phân biệt luật của một đối tượng với luật của nhiều đối tượng; đặc tả (luồng lỗi) và sequence cập nhật đúng chỗ kiểm.

## Kiến thức cần
Buổi 5 (luật nghiệp vụ), 6 (luồng lỗi), 7 (sequence), 8 (trách nhiệm lớp), 9 (bảng tác động).

## Gợi ý bảng tác động
Mỗi đường tạo một dòng; lớp nào hiện biết "người này đang có mấy Đơn đặt phòng mở"; quyền vượt giới hạn là use case mới hay luồng thay thế.

## Gói nộp
Gói 4, hạn cuối tuần 9 (năm nay CN 08/11) · nộp kèm: tệp phiếu này, log phiên, ADR phần 1–4.

## Chỗ không đủ dữ liệu, kho thiếu hoặc kho đã có
- Kho đã có sơ đồ lớp `diagrams/class.mmd` và sơ đồ trạng thái `diagrams/state.mmd` được bổ sung chuẩn hóa cho Gói 4.
- Kho chưa có lớp người dùng/tài khoản khách hàng riêng (thông tin khách hàng lưu theo từng đơn đặt phòng).
- Kho có đường tạo đơn trực tiếp từ giao diện lên REST API Supabase (`src/ui/App.jsx:270`) song song với Use Case backend (`DatPhongUseCase.datPhong`). Nhóm cần lưu ý điều này khi lập bảng tác động để đảm bảo mọi đường tạo đều được kiểm soát bởi luật mới.

