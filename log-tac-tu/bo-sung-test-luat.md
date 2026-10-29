# Log phiên bổ sung kiểm thử luật nghiệp vụ

- Người điều khiển: N02-C.
- Thời điểm: 29/10/2026, UTC+07:00.
- Công cụ agent: Codex.
- Số vòng giao việc: 2 (yêu cầu ban đầu và xác nhận tiếp tục viết dù có ràng buộc vị trí test).
- Nhánh: `test/bo-sung-luat-nghiep-vu`.
- Bộ test được commit và đẩy lên nhánh `goi-4-mo-hinh`; chưa tạo PR, không tự đặt số PR/hạng mục.
- Theo yêu cầu của người điều khiển, author/committer dùng cấu hình Git sẵn có như commit trước; mã thành viên trong log là N02-C.

## Yêu cầu ban đầu

> dựa vào toàn bộ mã nguồn và các file tài liệu hãy viết cho tui đầy đủ các test/luat đi

Xác nhận của người điều khiển sau khi agent nêu quy tắc test do người viết:

> cứ viết đi đừng quan tâm cái này

Ngoại lệ áp dụng cho lần viết test này; không sửa AGENTS.md hay các test có sẵn.

## Kết quả chạy test cuối

Lệnh `npm test` ban đầu không khởi chạy vì PowerShell chặn `npm.ps1`. Dùng `npm.cmd` để chạy cùng script, không thay đổi thiết lập máy.

`npm.cmd test` — build TypeScript thành công, exit code 1 vì ca kiểm hợp đồng domain bên dưới:

```text
1..231
# tests 231
# suites 0
# pass 230
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1125.5309
```

`node --test tests/luat/*.test.js` — exit code 1:

```text
1..190
# tests 190
# suites 0
# pass 189
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 734.958
```

Ca thất bại ở cả hai lệnh:

```text
test_UC02_tu_choi_tiep_nhan_tai_khoan_lan_hai_theo_hop_dong_domain
error: 'Missing expected rejection.'
code: 'ERR_ASSERTION'
```

`python -m pytest tests -v` — exit code 1, môi trường thiếu pytest; thông báo lỗi nguyên văn không kèm đường dẫn Python của máy:

```text
No module named pytest
```

Không sửa dependency để chạy hai ca Python ví dụ. Không coi phần Python là đã đạt.

## Tóm tắt diff

- Thêm 7 tệp `.test.js` trong `tests/luat/`, tổng cộng 188 ca mới, kiểm BR-01 đến BR-04 và điều kiện UC-01/02.
- Thêm `tests/support/luat-fixture.cjs`: ghép domain/app/repository thật với query Supabase trong bộ nhớ có sẵn; không sao chép luật vào mã giả.
- Thêm `tests/luat/README.md`: bảng truy vết, lệnh chạy, kết quả, lỗi phát hiện và phần chưa đặc tả/triển khai.
- Thêm log phiên này. Không sửa mã ứng dụng, test cũ, sơ đồ, tài liệu yêu cầu hoặc tệp bị cấm.
- Tệp `log-tac-tu/dong-bo-trang-thai.md` đã có ở trạng thái untracked trước phiên; không sửa hoặc đưa nội dung của nó vào thay đổi lần này.

## Thẩm định kỹ thuật và điểm cần nhóm xác nhận

Ca thất bại bộc lộ sự không thống nhất giữa hợp đồng domain và luồng ghép nối:

1. `src/domain/luat-huy-phong.service.ts`, `tiepNhanTaiKhoanHoan()`: chỉ nhận khi trạng thái tài khoản là `chuaNhan`. Test domain có sẵn cũng kiểm từ chối `daNhan`.
2. `src/app/huy-phong.service.ts`, `capNhatTaiKhoanHoan()`: dựa trên `thongTin.refundStatus` để ánh xạ `daNhan`.
3. `src/infra/huyPhongRepository.js`, `docThongTinHuyPhong()`: tính biến `refundStatus` nhưng thiếu trường này trong đối tượng trả về, nên app vẫn nhận lần hai.

Giữ nguyên ca thất bại, không nới assert, không thêm skip và không sửa mã ứng dụng để làm xanh. Tách ca từ chối lần hai khỏi ca hoàn tiền thành công để vẫn kiểm được trọn bước chuyển tiền hoàn. UC-02 chưa nêu rõ khả năng sửa/gửi lại tài khoản; nhóm cần chốt hợp đồng domain hiện có trước khi sửa ứng dụng hoặc thay đổi chính sách.

Nhóm kiểm theo bảng truy vết tại `tests/luat/README.md`, đối chiếu đặc tả và `diagrams/state.mmd`, chạy lại các lệnh đã ghi. Chưa có xác nhận review của thành viên; log không thay cho kết luận thẩm định của nhóm.

Giới hạn: không kiểm transaction/trigger PostgreSQL hoặc overbooking đồng thời, tích hợp thanh toán/Smart Lock thật, chính sách trẻ em/thú cưng, mức phụ thu nhận sớm/trả muộn chưa chốt, hoặc toàn bộ UC-03/NFR. Không ghi vào CSDL thật.
