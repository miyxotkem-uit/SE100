# Báo cáo Gói 6: Tổng kết

<!-- điền: mã nhóm, đề tài, mã thành viên -->

<!-- 3–4 trang. Mọi nhận định trỏ được tới tệp, PR, log hoặc con số. Viết xong mục nào thì xoá dòng giữ chỗ "điền" của mục đó. -->

## 1. Hệ thống cuối và mức đạt yêu cầu

<!-- điền: hệ thống cuối (URL, luồng chính); yêu cầu nào đạt, yêu cầu nào chưa, trỏ tới docs/yeu-cau.md -->


### Phạm vi FR-09, FR-13, FR-14 theo C10 và #172

N02-B đề xuất, N02-A xác nhận phạm vi FR-13 ngày 01/12/2026. [Quyết định #172](https://github.com/uit-se100-2026-hk1/se100-N02/issues/172#issuecomment-7303521179), [yêu cầu](../docs/yeu-cau.md) và [ADR-0003](../adr/0003-xu-ly-TD-07.md) là nguồn đối chiếu.

| Yêu cầu | Mức đạt trong N02 | Trách nhiệm và phần còn thiếu |
| --- | --- | --- |
| FR-09 Smart Lock | Chưa đạt theo C10 | Có luật và phương thức repository, còn thiếu thao tác cấp mã trên cổng quản lý và tích hợp thiết bị khóa. |
| FR-13 Dọn phòng | Chưa đạt | Nhân viên dọn dẹp xác nhận tại hệ thống quản lý phòng bên ngoài, hệ thống ngoài cập nhật Available. N02 đọc bản sao qua TD-07. Bản sao rooms và luồng đồng bộ TD-07 hiện thiếu dữ liệu biểu diễn trạng thái dọn phòng Available; is_active biểu thị phòng đang mở bán. Cần chốt trường từ API ngoài hoặc cách ánh xạ, bổ sung dữ liệu đó qua TD-07, rồi nghiệm thu bằng mã phòng, thời điểm xác nhận dọn xong, lần đồng bộ và trạng thái Available của cùng phòng. |
| FR-14 Email/SMS | Chưa đạt theo C10 | Chưa tích hợp kênh gửi. Màn hình kết quả trên App ghi: “Hệ thống chưa hỗ trợ gửi xác nhận qua Email/SMS.” |

## 2. Vòng 1 và vòng 3 so với nhau

<!-- điền: số liệu của chính nhóm: số lớp phải sửa, số dòng trùng lặp (docs/trung-lap.md), thời gian làm từng phiếu thay đổi -->

### Ba phiếu thay đổi

Số liệu N02-B bàn giao ngày 01/12/2026, kiểm trên `main 1e5d038`. Đếm hợp đường dẫn trong `src/` theo từng merge PR chính so với cha thứ nhất; module JS/JSX/TS/TSX tách khỏi SQL và tệp phụ. Danh sách, lệnh và SHA đầy đủ ở phần kết quả của từng ADR. Giữ nguyên dự kiến trước hiện thực.

| Phiếu / hạng mục | ADR và PR chính | Dự kiến → thực tế module | SQL / tệp phụ | Phát sinh và nguyên nhân |
| --- | --- | --- | --- | --- |
| Đợt 1 TD-02 · #82 | [ADR-0002](../adr/0002-xu-ly-TD-02.md), #116 | 6 → **14** (12 sửa + 2 thêm), +8 | 3 migration + 1 schema; 3 tệp phụ | Luật hạn mức, chính sách trạng thái mở, client khách, điều phối/repository quản lý và các màn hình đặt/duyệt/thanh toán. Tách trách nhiệm và bảo vệ cả đường UI trực tiếp. |
| Đợt 2 TD-07 · #117 | [ADR-0003](../adr/0003-xu-ly-TD-07.md), #140/#142/#146/#152 | 12 sửa + 2 thêm → **16 sửa + 7 thêm** (23), +9 tổng | 1 migration + 1 schema; 1 JSON mẫu | Tách API giả/thật, giới hạn, đồng bộ, luật tuổi, client và thông báo; sửa cổng nhân viên/quản lý và xác nhận đặt. Khoảng tổng 48 tệp gồm PR khác; tập quy cho TD-07 chỉ 26 tệp. |
| Đợt 3 TD-13 · #147 | [ADR-0004](../adr/0004-xu-ly-TD-13.md), #187/#190; #189 nguồn review | 12 → **17** (14 sửa + 3 thêm), +5 | 2 migration; 0 tệp phụ | Tách luật/helper tiền/thao tác quản lý, sửa nhiều đường đọc. PR UI ghép cả #132 nên số liệu là toàn bộ hai PR, không riêng hoàn tác. Không cộng trùng #189 hoặc các bản sửa sau. |

| Hạng mục | Tạo → đóng hiện tại (UTC) | Ngày đã trôi qua | Mở lại và lý do / giới hạn |
| --- | --- | ---: | --- |
| #82 | `2026-10-29T08:59:33Z` → `2026-11-13T13:10:24Z` | **15.17** | 1 lần (10/11); timeline không có bình luận giải thích nguyên nhân. Chưa có nguồn xác nhận lý do. |
| #117 | `2026-11-13T14:12:52Z` → `2026-11-24T03:43:28Z` | **10.56** | 1 lần (23/11), thiếu kiểm tích hợp/API/cache và phần 5 ADR; cần chốt nghiệm thu sau #132. |
| #147 | `2026-11-20T04:38:47Z` → `2026-11-29T16:00:11Z` | **9.47** | 1 lần (23/11), thiếu điều kiện nghiệm thu. Đóng trước merge UI #190 và duyệt Việc 9; chưa phải mốc hoàn tất toàn bộ TD-13. |

Thời gian = giây từ lần tạo đến `closed_at` hiện tại / 86.400, làm tròn hai chữ số; giữ timestamp UTC để tái tính, không phải số ngày công. Các mốc đóng là **tạm thời theo GitHub** cho tới khi phụ trách xác nhận đủ nghiệm thu. Mỗi timeline được đối chiếu ở ADR tương ứng.

**Nguồn nghiệm thu và bàn giao:** TD-02 có [32/32 SQL 22/11](https://github.com/uit-se100-2026-hk1/se100-N02/issues/102#issuecomment-7080010554) và [32/32 SQL 01/12](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7310964211); lần mới chạy tuần tự, claim SQL, chưa kiểm cạnh tranh/JWT. TD-07 có [cron thật 19:00 ngày 24/11](https://github.com/uit-se100-2026-hk1/se100-N02/issues/131#issuecomment-7124090467) trả HTTP 200, cập nhật 9 phòng; vẫn cần ca phiên đặt mới snapshot 61 phút và API ngừng sau #132. TD-13 có C2/C3, [B1/B3 trên thử](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7266329049) và [Việc 13 UI/CSV/link đánh giá](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7266630851), chi tiết ở ADR-0004. B1 chạy cùng giao dịch SQL rồi rollback, chưa chứng minh hai phiên sau commit; B3 dựng dữ liệu trả sớm; Việc 13 gửi tài khoản bằng RPC, chưa nhập qua form khách và chưa tải tệp CSV về. Thu gốc giữ nguyên, thực hoàn 1.150.000 chỉ giảm thu ròng sau xác nhận; link mời hết hiệu lực. Chưa dùng nguồn này để kết luận kiểm việc ẩn bài đánh giá đã công bố. [Việc 9 đạt theo bằng chứng](https://github.com/uit-se100-2026-hk1/se100-N02/issues/147#issuecomment-7283802457) chỉ áp dụng sáu ca Netlify `9829028`. N02-A/N02-C đối chiếu phần còn thiếu theo từng tiêu chí trên commit ứng viên; không ghi toàn bộ B1/B2/B3 là chưa có bằng chứng. #198/#199/#201 là các sửa tiếp theo, ghi riêng khỏi phạm vi đếm gốc.

N02-A tiếp tục ghép hai lần đo trùng lặp từ #169 vào mục 2 và hoàn thiện các phần báo cáo còn lại; N02-B không viết phản tỉnh cá nhân thay thành viên.


## 3. Cách nhóm dùng agent

<!-- điền: việc giao cho agent, việc làm tay; cách nhóm review và kiểm kết quả của agent -->

### Ba lần thẩm định quan trọng nhất

<!-- điền: ba lần nhóm kiểm kết quả của agent quan trọng nhất cả kỳ. Mỗi lần trỏ tới PR hoặc log-tac-tu/PR-<số>.md; kiểm bằng gì (test, đối chiếu sơ đồ, đọc diff, chạy thử); kết luận đúng hay sai, đã sửa gì. Agent làm đúng mà nhóm chứng minh được vẫn tính -->

## 4. Điều học được từ review chéo

<!-- điền: phát hiện nào của nhóm mình được nhóm kia sửa, phát hiện nào bị bác; nhóm đã sửa gì theo review nhận được -->

## Phụ lục. Phản tỉnh cá nhân

<!-- điền: mỗi thành viên vài dòng, ghi mã của mình, do chính người đó viết, không dùng agent -->
