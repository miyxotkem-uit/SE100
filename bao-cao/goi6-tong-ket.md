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

<!-- điền: với từng phiếu đợt 1, 2, 3: mã phiếu, ADR xử lý (adr/NNNN-xu-ly-TD-xx.md), PR hiện thực; số lớp sửa thật so với bảng tác động trong ADR, lớp nào ngoài dự kiến và vì sao. Phần "Kết quả thực tế" của cả ba ADR đã điền -->

## 3. Cách nhóm dùng agent

<!-- điền: việc giao cho agent, việc làm tay; cách nhóm review và kiểm kết quả của agent -->

### Ba lần thẩm định quan trọng nhất

<!-- điền: ba lần nhóm kiểm kết quả của agent quan trọng nhất cả kỳ. Mỗi lần trỏ tới PR hoặc log-tac-tu/PR-<số>.md; kiểm bằng gì (test, đối chiếu sơ đồ, đọc diff, chạy thử); kết luận đúng hay sai, đã sửa gì. Agent làm đúng mà nhóm chứng minh được vẫn tính -->

## 4. Điều học được từ review chéo

<!-- điền: phát hiện nào của nhóm mình được nhóm kia sửa, phát hiện nào bị bác; nhóm đã sửa gì theo review nhận được -->

## Phụ lục. Phản tỉnh cá nhân

<!-- điền: mỗi thành viên vài dòng, ghi mã của mình, do chính người đó viết, không dùng agent -->
