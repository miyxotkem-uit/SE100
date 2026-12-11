# Đo trùng lặp mã

Phụ trách: N02-C

Tuần 3  (2026-10-17): 6741 dòng, 27 khối trùng, 3,96%
Tuần 13 (2026-12-04, `031d1dc`): 22155 dòng, 161 khối trùng, 8,27%

"Dòng" là tổng số dòng `jscpd` quét. Tỷ lệ là số dòng trùng trên tổng số dòng. Mục "Tuần 3" bên dưới giữ nguyên văn bản ghi ngày 17/10 nên còn dấu chấm thập phân (`3.96%`); các phần viết sau dùng dấu phẩy.

## Cách đo

Lệnh, chạy ở gốc kho, không có tệp cấu hình `.jscpd.json`:

```
npx -y jscpd src --min-tokens 30 --reporters console
```

Phạm vi là toàn bộ `src/`. Không truyền `--ignore` và không có tệp cấu hình, nên không có thư mục hay mẫu tệp nào bị loại theo cấu hình. `.gitignore` cũng không được áp dụng (`jscpd` chỉ đọc nó khi có `--gitignore`), vì thế `src/ui/package-lock.json` vẫn được quét ở cả hai lần. Trên `031d1dc`, `src/` có 188 tệp (khớp `git ls-files src`, không có `node_modules` hay `dist` trong `src/`); 41 tệp không vào số "tệp quét":

- 23 tệp `jscpd` không có định dạng để phân tích: 20 ảnh `.png`, `src/ui/.env.example`, `src/ui/.gitignore`, `src/ui/public/_redirects`.
- 18 tệp quá ngắn, dưới ngưỡng `--min-lines` mặc định là 5 dòng (một phần cũng dưới 30 token): 11 tệp `index.js` một dòng trong `components/cancellation/` và `pages/CancellationPage/`, 3 migration 2–4 dòng (`20261028_booking_additional_fee.sql`, `20261130_rooms_select_grant.sql`, `20261130_rooms_revoke_write.sql`) và 4 tệp `.svg` 3 dòng. Hạ cả hai ngưỡng (`--min-lines 1 --min-tokens 5`) thì số tệp quét lên 165 = 147 + 18, nên chính hai ngưỡng này loại chúng, không phải mẫu loại trừ.

Tái lập tuần 3: chạy cùng lệnh trên `6f1e736` (commit ghi số tuần 3) bằng `jscpd` 5.4.1 (bản `npx` kéo về ngày 17/10) và 5.4.3 đều ra 37 tệp, 6741 dòng, 27 khối, 267 dòng trùng (3,96%), khớp số đã ghi.

## Tuần 3

6741 dòng, 27 khối trùng, 3.96%.

Khối trùng ở BookingPage.jsx và PaymentPage.jsx: agent viết cả hai lần khi dựng hai màn hình độc lập.

## Tuần 13

**Đo ngày 04/12 trên `031d1dc` (main), `jscpd` 5.4.3, cùng lệnh tuần 3.** Nhóm đo trước mốc đóng băng 06/12 vì không còn thay đổi `src/` nào sắp vào: `src/` không đổi từ `c3b4a84` (đo thử 03/12, ra cùng số) đến `031d1dc`, và PR khác đang mở duy nhất (#211) chỉ sửa tài liệu. Nếu commit gắn `goi-6` có thay đổi trong `src/` so với `031d1dc`, chạy lại cùng lệnh trên commit đó và thay số (E3).

**Quyết định về đo sớm và `Đóng #169` (N02-C, 04/12).** Tiêu chí đầu của #169 ghi đo trên commit sau đóng băng 06/12. Nhóm chấp nhận đo sớm trên `031d1dc` vì lý do ở trên và giữ `Đóng #169` trong PR #213, để báo cáo #165 có số ngay. Đánh đổi: merge PR sẽ đóng #169, nên việc kiểm E3 không còn hạng mục mở để theo dõi; thay vào đó, việc kiểm được ghi thành checklist dưới đây và người phụ trách tệp này (N02-C) làm vào ngày 12/12. Nếu kiểm ra có thay đổi `src/` thì mở lại #169.

- [x] Ngày 12/12: chạy `git diff --stat 031d1dc goi-6 -- src/`. Làm sớm ngày 09/12 trên commit nộp, chạy lại trên thẻ ngày 10/12.
- [x] Rỗng: đã kiểm, số tuần 13 giữ nguyên. `goi-6` trỏ `f017292960d2411e8a844bee97a66c6efe55bba9`. [E3 ở #170](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7538207045)
- Không áp dụng vì kết quả rỗng: mở lại #169, chạy lại lệnh ở mục "Cách đo" trên `goi-6`, thay số trong tệp này và bảng vòng 3 của báo cáo #165.

**Dời thẻ ngày 11/12.** Nhóm dời thẻ `goi-6` từ `f017292` sang commit merge của PR dời thẻ, gồm #221, #222, #227 và #231. `git diff --stat 031d1dc origin/main -- src/` trên `896849b` không còn rỗng: 10 tệp, thêm 306 dòng, xóa 30 dòng. Hai mục kiểm ở trên đúng với thẻ cũ.

- [ ] Mở lại #169, chạy lại lệnh ở mục "Cách đo" bằng `jscpd` 5.4.3 trên commit gắn thẻ mới, thay số trong tệp này và bảng vòng 3 ở `bao-cao/goi6-tong-ket.md`. Chưa làm: máy của N02-A chặn tệp chạy `jscpd` theo chính sách Application Control. Số tuần 13 bên dưới vẫn là số đo trên `031d1dc`.

| Định dạng | Dòng trùng tuần 3 | Dòng trùng tuần 13 |
| --- | ---: | ---: |
| sql | 0 (0%) | 548 (18,39%) |
| jsx | 16 (0,96%) | 444 (7,40%) |
| css | 89 (2,59%) | 450 (6,96%) |
| javascript | 32 (15,53%) | 159 (4,98%) |
| json | 124 (14,11%) | 150 (11,74%) |
| typescript | 6 (2,17%) | 64 (3,02%) |
| markup | 0 | 17 |
| **Tổng** | **267 / 6741 (3,96%)** | **1832 / 22155 (8,27%)** |

### Tăng hay giảm, vì sao

Tăng từ 3,96% lên 8,27%, trong khi mã quét được tăng khoảng 3,3 lần. Ba nguồn dưới đây gộp lại 1391 trong 1832 dòng trùng (khoảng 76%):

1. **SQL migration: 548 dòng trùng.** Quy tắc của nhóm là không sửa migration đã áp dụng, nên mỗi lần đổi hàm phải định nghĩa lại cả hàm trong migration mới. Khối lớn nhất là `get_booking_for_guest`: `20261128_booking_guest_rpc.sql` trùng với `20261130_booking_guest_receipt_status.sql` và `20261130_guest_undo_refund_details.sql` (76–77 dòng mỗi khối). Đây là trùng lặp có chủ ý trong lịch sử migration, không phải mã chạy song song.
2. **Hai cổng nhân viên và quản lý: 393 trong 444 dòng JSX trùng.** `ManagerPortal.jsx` ↔ `StaffPortal.jsx` có 19 khối, 280 dòng (khối lớn nhất 49, 47, 23); `ManagerLoginPage.jsx` ↔ `StaffLoginPage.jsx` có 9 khối, 113 dòng (khối lớn nhất 42). Cả hai cổng do agent Codex làm, N02-A điều khiển. Cổng quản lý được dựng trên khung cổng nhân viên đã có (PR #78, `f954b2c`, 22/10, log `log-tac-tu/PR-78.md`), nên giống cổng nhân viên (PR #76, `8db0ada`) ở bố cục, đăng nhập và bảng. `ManagerLoginPage.jsx` được tách từ `StaffLoginPage.jsx` khi giải conflict ở merge `bbb3199` của PR #84 (29/10, điều khiển N02-B, `log-tac-tu/PR-84.md`). Nguồn gốc hai cổng nằm trong kho, không đến từ mã chép bên ngoài.
3. **CSS: 450 dòng trùng, chia theo cặp tệp từ kết quả 5.4.3.** Mỗi khối trùng có hai đầu tệp; "cùng tệp" là khối lặp lại trong một tệp.
   - *Nhóm hủy phòng (`components/cancellation/*` và `pages/CancellationPage/`): 253 dòng.* Mỗi component có tệp CSS riêng và lặp lại cùng kiểu thẻ, tiêu đề, ô nhập, nút. Cặp lớn nhất là `ConfirmCancelForm.css` ↔ `RefundAccountForm.css`: 8 khối, 79 dòng (khối lớn nhất 19). Tiếp theo: `ConfirmCancelForm.css` cùng tệp 17; `ReceivedAccountInfo.css` ↔ `CancellationPage.css` 15; `ReceivedAccountInfo.css` ↔ `RefundTimeline.css` 15; `BookingInfoCard.css` cùng tệp 14; `ReceivedAccountInfo.css` ↔ `RefundCompleteInfo.css` 14; `BookingInfoCard.css` ↔ `CancellationSummary.css` 10; `RefundAccountForm.css` ↔ `RefundTimeline.css` 9; còn lại 12 cặp, mỗi cặp 6–8 dòng, cộng 80 dòng. Nhóm này vào main qua PR #68 (#45, "Tạo UI màn hình hủy phòng theo mẫu Figma", agent Codex, điều khiển N02-A) rồi được ghép ở PR #71 (23/10). `log-tac-tu/PR-68.md` ghi phiên agent đó chỉ kiểm diff và soạn mô tả, không ghi phiên nào sinh mã giao diện, nên tệp này không khẳng định ai viết các tệp CSS.
   - *Trang khách (`App.css`, `pages/LandingPage.css`, `components/RoomSearchForm.css`): 172 dòng.* `App.css` cùng tệp 75 (10 khối), `App.css` ↔ `LandingPage.css` 35, `RoomSearchForm.css` cùng tệp 25, `App.css` ↔ `RoomSearchForm.css` 21, `LandingPage.css` cùng tệp 16. Tuần 3, toàn bộ 89 dòng CSS trùng nằm trong bốn tệp CSS có lúc đó (ba tệp này và `index.css`), nên phần tăng ở nhóm này là trùng lặp cũ lớn thêm theo trang khách.
   - *Hai cổng (`ManagerPortal.css`, `StaffPortal.css`): 25 dòng.* `ManagerPortal.css` ↔ `StaffPortal.css` 11, mỗi tệp cùng tệp 7. Cùng nguồn gốc với mục 2.

Phần còn lại (441 dòng) rải ở `javascript` 159, `json` 150 (toàn bộ là khối lặp trong `src/ui/package-lock.json`, tệp do npm sinh), `typescript` 64, JSX ngoài hai cổng 51 và `markup` 17. Ngoài `package-lock.json`, cặp lớn nhất trong phần này là `nhanVienRepository.js` ↔ `quanLyRepository.js` 37 dòng, rồi `datPhongRepository.js` cùng tệp 35 và `manager-repository.js` ↔ `staff-client.js` 29.

Như vậy câu "ai viết cả hai bản" có câu trả lời cho hai cổng: agent viết cả hai lần, bản sau dựng từ bản trước. PR #76 khai `Agent: không` nên lúc đó không có log; log hồi cứu `log-tac-tu/PR-76.md` được bổ sung qua #212 (theo trả lời của N02-A trên #169 ngày 03/12).
