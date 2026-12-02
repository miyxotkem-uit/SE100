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

N02-B đối chiếu trên `main 556dce6` sau PR #205, ngày 01/12/2026 (UTC+07:00). Nguồn nhận là [review N03 → N02 tại #150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150), đọc hai mốc `goi-3` và `goi-4`; nguồn gửi là [báo cáo N02 đọc N01](review-cheo.md) và [N01#20](https://github.com/uit-se100-2026-hk1/se100-N01/issues/20). Kết quả dưới đây phân biệt phản hồi của nhóm với kiểm chứng mã hiện tại; issue đóng không tự chứng minh đủ nghiệm thu.

### N03 → N02: phản hồi từng phát hiện

| Phát hiện | Phản hồi và nơi xử lý | Bằng chứng / phần còn thiếu |
| --- | --- | --- |
| 1. Ẩn danh phỏng vấn, mã mẫu, test mẫu | Nhận; #153 · [#157](https://github.com/uit-se100-2026-hk1/se100-N02/pull/157). `docs/phong-van.md` chỉ còn vai trò Chủ homestay; tài liệu nhóm đổi mã mẫu; hai test ví dụ đã xóa. | [Tổng kết #150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150#issuecomment-7075150115). `.github/pull_request_template.md` vẫn dùng N07 vì nhóm không được sửa `.github/`; mã trong tài liệu mẫu môn học/lịch sử không được coi là mã phân công hiện tại. Agent không xóa hoặc sửa test luật trong lượt tổng hợp này. |
| 2. Mã UC và include tới tác nhân | Nhận; #154 · [#158](https://github.com/uit-se100-2026-hk1/se100-N02/pull/158). `diagrams/use-case.mmd` dùng UC-01 Đặt, UC-02 Hủy, UC-03 Nhận phòng theo đặc tả; tác nhân thanh toán nối bằng liên kết tác nhân. | Bảng mã cũ → mới nằm đầu sơ đồ; phiếu đã sinh giữ nguyên. [Phản hồi #150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150#issuecomment-7044358266). Không hiểu phần hệ thống ngoài hoặc nội dung minh họa trên sơ đồ là đã tích hợp. |
| 3. Sơ đồ lệch mã | Nhận; #155 · [#162](https://github.com/uit-se100-2026-hk1/se100-N02/pull/162): `xacNhanHuyPhong(req)`, `xuLyDonQuaHan(hienTai)`, `handleAccountSubmit` và các lớp nhân viên/quản lý khớp mã; BR-01 ghi đúng mốc 14:00 và tỷ lệ. | Cập nhật Gói 6: [#203](https://github.com/uit-se100-2026-hk1/se100-N02/pull/203) nối hoàn tác qua lớp Supabase; [#204](https://github.com/uit-se100-2026-hk1/se100-N02/pull/204) vẽ ba RPC khách cho tra đơn/hủy/tài khoản hoàn, phân biệt đường app chạy test với đường web. M3 đạt không thay việc đọc từng mũi tên theo mã. |
| 4a. Trạng thái thiếu no_show, thừa cancelled | Nhận; #156 · [#159](https://github.com/uit-se100-2026-hk1/se100-N02/pull/159). Kiểu nhân viên và quản lý dùng chung `TrangThaiDatPhong`. | Hệ quả doanh thu theo #160 đã vào main bằng [#177](https://github.com/uit-se100-2026-hk1/se100-N02/pull/177) (`3465f1f`): no_show tính tiền thực nhận, không tạo công nợ. [#161](https://github.com/uit-se100-2026-hk1/se100-N02/pull/161) từng merge vào nhánh phụ sau khi nhánh đó đã ghép; không dùng riêng trạng thái Merged của #161 làm bằng chứng mã có trên main. |
| 4b. Entity và phụ thuộc @nestjs/common | Chưa tái cấu trúc. [C12, N02-A chốt 23/11](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7091645085) chọn giữ cấu trúc hiện tại trong Gói 6; không ghi là đã sửa theo đề xuất N03. | Đánh đổi: tránh đổi rộng use case/repository/test ở gói cuối, chấp nhận Domain còn phụ thuộc framework và chưa có Entity như đề xuất. [ADR-0001](../adr/0001-monolith-phan-tang-tren-supabase.md) vẫn ghi đề xuất tại commit đối chiếu; **N02-A còn phải ghi đánh đổi và đồng bộ trạng thái theo #170**. [Phản hồi cũ 4b](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150#issuecomment-7080193948) được đọc theo quyết định mới C12, không diễn giải thành cam kết tái cấu trúc trong gói này. |
| 5. Sai BR-01, khóa viết cứng, POST tạo đơn hai lần | Nhận các lỗi cụ thể; [#110](https://github.com/uit-se100-2026-hk1/se100-N02/pull/110), [#112](https://github.com/uit-se100-2026-hk1/se100-N02/pull/112), [#114](https://github.com/uit-se100-2026-hk1/se100-N02/pull/114) sửa gửi lặp, dùng chính sách chung và biến môi trường. Đề xuất đưa mọi lời gọi vào infra không áp dụng nguyên dạng vì module Node không dùng trong trình duyệt; UI dùng adapter riêng. | [Phản hồi #150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150#issuecomment-7044360218). Phần khách #132: [#186](https://github.com/uit-se100-2026-hk1/se100-N02/pull/186) thêm SQL `get_booking_for_guest` và `create_booking_hold`; [#190](https://github.com/uit-se100-2026-hk1/se100-N02/pull/190) thêm cả SQL và lời gọi UI cho `cancel_guest_booking`, `submit_guest_refund_account`. Giữ chỗ, hủy và tài khoản hoàn qua RPC; không giữ kết luận lịch sử rằng CancellationPage vẫn PATCH bookings trực tiếp. `booking-submit.js` có kiểm gửi lặp/thử lại; key công khai không thay quyền RLS/RPC. |
| 6. ADR gãy, TD-02 chưa kiểm CSDL | Nhận; liên kết ADR sửa trong [#157](https://github.com/uit-se100-2026-hk1/se100-N02/pull/157); hiện thực TD-02 ghép qua [#116](https://github.com/uit-se100-2026-hk1/se100-N02/pull/116). | [32/32 SQL ngày 22/11 tại #102](https://github.com/uit-se100-2026-hk1/se100-N02/issues/102#issuecomment-7080010554), [cập nhật phản hồi 6](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150#issuecomment-7080149081), và [32/32 kiểm lại trên thử ngày 01/12](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7310964211). BR-04: lượt 22/11 kiểm `bookings_no_room_overlap` cho phòng chính, ca C15/C18 bị constraint chặn với `23P01`; chưa chứng minh chặn phòng phụ combo ở thời điểm đó. Lượt 01/12 gọi `create_booking_hold`, ca C15/C18 trả `P0001 BOOKING_ROOM_OVERLAP` trước INSERT nên chưa kiểm lại constraint. Cả hai lượt chạy tuần tự trong một giao dịch, **chưa kiểm hai giao dịch cạnh tranh**. Theo [ADR-0002](../adr/0002-xu-ly-TD-02.md) sau #205, claim SQL cũng không thay bước ký/xác minh JWT PostgREST; không suy từ 32/32 thành mọi bất biến đã được nghiệm thu. |

### N02 → N01: trạng thái phản hồi

Kiểm [N01#20](https://github.com/uit-se100-2026-hk1/se100-N01/issues/20) ngày 01/12/2026: issue còn mở, chưa có bình luận phản hồi. Ba phát hiện dưới đây giữ phạm vi hai mốc N01 đã review, không phải kết luận mã N01 hiện tại vẫn có lỗi.

| Phát hiện N02-B gửi | Nguồn gốc | Kết quả đối chiếu phản hồi |
| --- | --- | --- |
| 1. Nội dung sách đưa vào innerHTML | [app.js tại goi-4](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/src/js/app.js#L14-L23); rủi ro suy ra từ mã, chưa thử khai thác | **Chưa có phản hồi tại thời điểm đối chiếu**; chưa có nguồn để ghi đã sửa hoặc bị bác. |
| 2. Import sai đường dẫn trong luật mượn | [borrowRules.js tại goi-4](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/src/service/borrowRules.js#L2) | **Chưa có phản hồi tại thời điểm đối chiếu**; chờ PR/commit hoặc lý do kỹ thuật từ N01. |
| 3. Tên trạng thái UC khác mô hình | [UC-05 tại goi-4](https://github.com/uit-se100-2026-hk1/se100-N01/blob/goi-4/docs/dac-ta-UC-05.md#L24-L27), đối chiếu state/class trong [báo cáo gốc](review-cheo.md) | **Chưa có phản hồi tại thời điểm đối chiếu**; không suy ra N01 đã đổi tên hoặc bác phát hiện. |

N02-B kiểm lại N01#20 trước mỗi lần bàn giao. Có phản hồi thì đối chiếu bằng chứng theo từng dòng. Nếu đến **09/12/2026** vẫn chưa trả lời, ghi “chưa có phản hồi tính đến 09/12/2026” và bàn giao N02-A theo [#166](https://github.com/uit-se100-2026-hk1/se100-N02/issues/166). Báo cáo hiện tại không ghi trước kết quả của ngày 09/12; #166 tiếp tục mở trong lúc chờ. N02-A có thể dùng ngay bảng N03 → N02 và trạng thái chờ này cho #165, đồng thời xử lý phần ADR C12 theo #170.

### Điều rút ra từ đối chiếu

Kiểm tự động xanh chỉ xác nhận những điều script kiểm: nhóm vẫn phải đọc tên hàm, giao kèo RPC và nhánh nghiệp vụ trên sơ đồ so với mã. Trường hợp #161 cho thấy cần kiểm commit đã vào main, thay vì chỉ nhìn nhãn Merged. Bằng chứng offline, SQL giả lập claim, trình duyệt và CSDL thật phải được ghi đúng phạm vi; khi thiếu phản hồi từ nhóm bạn thì giữ trạng thái chờ, không coi im lặng là đã sửa hoặc đồng ý. Đây là kết luận kỹ thuật từ review, không thay phần phản tỉnh cá nhân.

## Phụ lục. Phản tỉnh cá nhân

<!-- điền: mỗi thành viên vài dòng, ghi mã của mình, do chính người đó viết, không dùng agent -->
