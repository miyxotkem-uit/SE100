# Quản lý homestay vài phòng — SE100 · Nhóm N02

**Người dùng:** Hệ thống được sử dụng bởi ba đối tượng chính là Khách hàng, Chủ / Quản lý và Nhân viên lễ tân. Nhân viên dọn dẹp liên quan đến FR-13, đang theo dõi ở #172.

**Mục đích:** Quản lý xuyên suốt vòng đời của một lượt đặt phòng từ khi giữ chỗ, đặt cọc, nhận phòng, trả phòng cho đến khi dọn phòng xong.

**Ràng buộc cốt lõi:** Tuyệt đối không được phép xảy ra tình trạng bán trùng một phòng cho nhiều khách khác nhau trong cùng một đêm.

**Luật giữ chỗ:** Sau khi điền đủ thông tin, bấm đặt và tạo đơn thành công, giữ lịch 15 phút. Tiếp nhận biên nhận trong hạn thì chuyển `cho_duyet_coc`, tiếp tục giữ và không áp dụng hạn 15 phút. Biên nhận sai: hủy ngay, nhả lịch.

**Luật hoàn cọc:** Tính theo 14:00 ngày nhận (giờ Việt Nam): >72 giờ hoàn 100%; 24–72 giờ hoàn 50%; >0 và <24 giờ hoàn 30% số tiền đã trả. Từ 14:00 hoặc đã nhận phòng: không hủy, hoàn 0%.

**No-show và quyền lợi:** Sau 18:00 chỉ đơn đã đặt cọc 30% chưa check-in chuyển `no_show` và nhả lịch. Trả đủ 100% giữ đến checkout, được chọn một quyền lợi nhận 13:00 hoặc trả 13:00 tại bước thanh toán. Chính sách đầy đủ: [docs/chinh-sach-dat-phong.md](docs/chinh-sach-dat-phong.md).

## URL

- Bản chạy: https://homestay-se100.netlify.app/
- Pipeline: xem tab Actions

## Thành viên

Danh sách thành viên ở `THANH-VIEN.md` (mã thành viên, tài khoản GitHub, nhóm trưởng). Tệp này do hệ thống đăng ký ghi, nhóm không sửa.

Trong mọi tệp, PR, log và báo cáo, thành viên được gọi bằng mã bút danh `N02-A`, `N02-B`… Không ghi họ tên, MSSV hay email. Mỗi đặc tả, sơ đồ và mục trong bảng tác động ghi mã người phụ trách, ví dụ dòng `Phụ trách: N02-B` đầu tệp `.md` hoặc `%% Phụ trách: N02-B` đầu tệp `.mmd`.

## Cấu trúc kho

```
bao-cao/          báo cáo các gói và review chéo (Markdown); hình đặt trong bao-cao/hinh/
docs/             yêu cầu, phỏng vấn, đặc tả use case, dữ liệu, mẫu thiết kế
diagrams/         sơ đồ Mermaid (.mmd): use case, lớp, tuần tự, trạng thái, C4
adr/              quyết định thiết kế, mỗi quyết định một tệp; có khuôn ADR thường và khuôn ADR xử lý phiếu
phieu-thay-doi/   phiếu thay đổi do agent sinh, dot<k>_N<xx>_TD-xx.md (không sửa)
log-tac-tu/       log của PR dùng agent PR-<số>.md, log phiên tạo phiếu phieu-dot<k>.md
src/              mã nguồn
tests/luat/       test cho luật nghiệp vụ, do nhóm viết
.se100/           bộ agent SE100: mô phỏng thay đổi, tự kiểm gói, luyện vấn đáp, gia sư
.github/          mẫu Hạng mục, mẫu PR và hai kiểm tra tự động kiem-pr, kiem-goi (không sửa)
scripts/          mã của kiểm tra tự động và bộ thử của nó (không sửa)
AGENTS.md         quy tắc và ràng buộc kiến trúc cho agent đọc
THANH-VIEN.md     do hệ thống đăng ký ghi (không sửa)
```

## Bốn dữ liệu sống

Bốn thứ dưới đây cập nhật ngay trong lúc làm, không soạn lại vào cuối gói. Lúc hạn, giảng viên lấy cả bốn cùng bài nộp.

1. **Bảng công việc:** tab **Issues** của kho, mỗi việc một hạng mục theo mẫu **Hạng mục**, gắn milestone `Gói 3`, `Gói 4`, `Gói 5` hoặc `Gói 6`. Được chấm từ Gói 3; `kiem-pr` đòi dòng `Đóng #` ngay từ PR đầu tiên (trừ PR tài liệu và PR từ nhánh `kho-mau`).
2. **Kho mã và log agent:** mỗi PR theo mẫu; PR dùng agent kèm `log-tac-tu/PR-<số>.md`.
3. **Sơ đồ** trong `diagrams/`, khớp mã (`scripts/kiem_moc.py` kiểm).
4. **Sổ quyết định thiết kế:** thư mục `adr/`, kể cả ADR xử lý phiếu thay đổi.

## Quy trình một hạng mục

1. **Tạo hạng mục** ở tab Issues bằng mẫu **Hạng mục**: câu chuyện người dùng (Là… tôi muốn… để…), tiêu chí chấp nhận Given–When–Then, truy vết (UC-xx, BR-xx hoặc mã phiếu TD-xx), cách làm (`agent` hoặc `tay`), người phụ trách (mã). Gắn milestone của gói.
2. **Làm trên nhánh riêng**, mỗi hạng mục một nhánh. Agent chỉ làm trên nhánh này.
3. **Mở PR theo mẫu.** Dòng đầu ghi ba thông tin `Agent: <công cụ> · Điều khiển: N02-B · Review: N02-A` (PR không dùng agent ghi `Agent: không`), dòng sau ghi đúng một `Đóng #<số hạng mục>`. PR dùng agent thêm `log-tac-tu/PR-<số PR>.md` trong chính PR đó (khuôn ở `log-tac-tu/README.md`); mở PR trước để biết số, rồi đẩy thêm commit chứa log. Kiểm tra `kiem-pr` chạy mỗi khi mở PR, sửa mô tả hoặc đẩy thêm commit; chưa đạt thì không merge được. Xem kết quả ở tab Checks của PR. PR sửa, đổi tên hoặc xoá tệp đã có trong `tests/` mà dòng `Sửa hoặc xoá test đã có? Vì sao:` để trống thì `kiem-pr` cảnh báo; cảnh báo không chặn merge.
4. **Review**: một thành viên khác người điều khiển đọc diff, chạy thử và duyệt PR. Có tệp trong `tests/` thì đọc diff của chúng trước diff mã.
5. **Người merge**, sau khi có duyệt và `kiem-pr` đạt.
6. **Nghiệm thu**: Phụ trách yêu cầu kiểm theo từng khối Given–When–Then của hạng mục rồi đóng hạng mục. `Đóng #` không tự đóng hạng mục.

Làm lại sau khi đã merge thì mở PR mới ghi `Đóng #` cùng hạng mục.

**PR tài liệu.** PR chỉ sửa tệp trong `bao-cao/`, `docs/`, `diagrams/`, `adr/`, `phieu-thay-doi/`, `log-tac-tu/phieu-dot<k>.md` hoặc tệp `.md` ở gốc kho (trừ `THANH-VIEN.md`) là PR tài liệu: chỉ cần dòng ba thông tin, không cần `Đóng #`. `kiem-pr` tự nhận ra loại PR này theo danh sách tệp thay đổi. PR tài liệu có dùng agent vẫn phải kèm log: `log-tac-tu/PR-<số>.md`, hoặc `log-tac-tu/phieu-dot<k>.md` với PR đưa phiếu thay đổi vào kho.

## Kiểm thử

Test cho luật nghiệp vụ đặt trong `tests/luat/`, tên theo mã luật: `test_BR03_quay_da_nhan_thi_khong_huy_duoc`. Test trong `tests/luat/` do nhóm viết và là đặc tả: agent không sửa, không xoá (`AGENTS.md`, quy tắc 7 và 8).

### Cài và chạy từ bản clone sạch

Dùng **Node.js 24**, bản `ci.yml` và `kiem-goi.yml` cài, cùng npm đi kèm Node.

1. Cài và chép cấu hình mẫu:

   ```powershell
   npm ci
   npm ci --prefix src/ui
   Copy-Item .env.example .env
   Copy-Item src/ui/.env.example src/ui/.env.local
   ```

2. Điền hai biến của **project Supabase thử** vào `src/ui/.env.local`. Xin nhóm trưởng (N02-C) quyền vào project thử hoặc hai giá trị này, không dùng project thật.
   - `VITE_SUPABASE_URL`: URL gốc của project, dạng `https://<id>.supabase.co`, lấy ở trang **Data API** của Dashboard (tab Overview), ô **API URL** ("RESTful endpoint"). Ô này có sẵn đuôi `/rest/v1/`: **bỏ `/rest/v1/` và dấu `/` ở cuối** trước khi dán: mã tự nối `/rest/v1/...`, dán URL có đuôi đó sẽ thành `/rest/v1/rest/v1/...` và trang không tải được phòng. Đăng nhập nhân viên/quản lý (`/auth/v1/...`) và tải biên nhận, ảnh giấy tờ (`/storage/v1/...`) cũng lỗi theo.
   - `VITE_SUPABASE_ANON_KEY`: khóa công khai `anon` hoặc `publishable`, lấy ở Project Settings → API Keys. Không dùng khóa `service_role`/`secret`; khóa này chỉ để ở phía Node, ngoài cấu hình Vite.

3. Chạy giao diện:

   ```powershell
   npm --prefix src/ui run dev
   ```

   Mở URL Vite in ra, `http://127.0.0.1:5173/`. Cổng 5173 cố định: nếu đang bận, Vite báo lỗi chứ không đổi cổng. Sửa `.env.local` sau khi đã chạy thì dừng và chạy lại lệnh này.

- **Khách hàng** mở trang gốc để tìm và đặt phòng; tra đơn hủy theo mã đơn và số điện thoại. Bản chính dùng chuyển khoản có biên nhận. VNPAY mô phỏng đã tắt theo C7.
- **Nhân viên lễ tân** vào `#staff-login` với tài khoản Supabase Auth có `app_metadata.role = staff`.
- **Chủ / Quản lý** vào `#manager-login` với tài khoản Supabase Auth có `app_metadata.role = manager`.

Build trang chính bằng `npm --prefix src/ui run build`. Đặt `VITE_MAIN_SITE_URL` là URL HTTP(S) đầy đủ của trang chính rồi chạy `npm --prefix src/ui run build:reviews` để build trang đánh giá riêng. Nếu triển khai riêng, điền `VITE_REVIEW_SITE_URL` để cổng lễ tân tạo link mời tới trang đó.

Để đồng bộ thủ công trên project thử, điền `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` và `API_PHONG_URL` trong `.env` rồi chạy `node src/infra/dongBoPhong.js`. Xem [thứ tự migration và yêu cầu vận hành](docs/du-lieu.md) trước khi cấu hình lịch đồng bộ.

### Kiểm thử offline và Supabase thử

`npm test` build TypeScript, chặn mạng và thay kết nối Supabase bằng fixture. Lệnh in số ca đạt và hỏng. Các lượt kiểm Vite dùng cấu hình thử riêng, nên có thể chạy lại sau khi điền `src/ui/.env.local` để build trang đánh giá.

`npm run test:tich-hop` kiểm danh mục phòng và lịch bận qua RPC trên project Supabase thử của nhóm. Cấp riêng `SE100_TEST_SUPABASE_KEY` trong biến môi trường phiên chạy. Lệnh không đọc `.env`. Trong PowerShell, đặt `$env:SE100_TEST_SUPABASE_URL` thành URL project thử do nhóm cung cấp. Hai biến này phải cùng thuộc project thử. Lệnh từ chối URL khác project thử trước khi gọi mạng.

Cách viết test từ ví dụ Given–When–Then, cách giao việc cho agent theo kiểu test trước, chạy test khi không có laptop: tờ tra cứu TC8.

## Ba quy tắc agent

1. **Agent không merge.** Mọi thay đổi vào nhánh chính do người merge, sau khi một thành viên khác người điều khiển phiên agent đã review.
2. **Mỗi PR ghi ba thông tin:** `Agent: <công cụ> · Điều khiển: N02-B · Review: N02-A`. PR không dùng agent ghi `Agent: không`.
3. **Agent chỉ làm trên nhánh riêng**, không giữ khoá triển khai, không ghi vào cơ sở dữ liệu thật.

Vi phạm quy tắc 1: tiêu chí 1 của gói tương ứng bằng 0. Vi phạm quy tắc 2 hoặc 3: trừ ở tiêu chí 1 theo mức.

## Phiếu thay đổi

Agent mô phỏng thay đổi (`.se100/01_mo_phong_thay_doi.md`, kèm danh mục `.se100/01a_danh_muc_phieu.md`) là **bắt buộc ở cả ba đợt**. Đầu tuần 7, 9, 11 (năm nay thứ Hai 19/10, 02/11, 16/11), giảng viên công bố mã đợt; trong tuần đó nhóm chạy agent với mã nhóm và mã đợt, đưa phiếu và log phiên vào kho qua một PR tài liệu, rồi xử lý phiếu: một hạng mục nhãn `phieu-thay-doi`, một ADR theo khuôn `adr/0000-mau-xu-ly-phieu.md`, một PR hiện thực có `Đóng #` hạng mục đó. Chi tiết trong `phieu-thay-doi/README.md`.

## Các gói

| Gói         | Hạn năm nay (23:59)                            | Thẻ           | Nộp gì                                                                                                                                           | Báo cáo                         |
| ----------- | ---------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| 2           | CN 18/10, cuối tuần 6 (từ năm sau cuối tuần 5) | `goi-2`       | Luồng chính chạy trên URL deploy, hồi cứu vòng 1, `docs/yeu-cau.md`, `docs/phong-van.md`, `docs/cau-hoi-khach-hang.md`                           | `bao-cao/goi2-vong1-yeu-cau.md` |
| 3           | CN 25/10, cuối tuần 7                          | `goi-3`       | `diagrams/use-case.mmd`, ba `docs/dac-ta-UC-*.md`, ít nhất hai `diagrams/seq-*.mmd`; user story và Given–When–Then trên Issues (milestone Gói 3) | `bao-cao/goi3-dac-ta.md`        |
| 4           | CN 08/11, cuối tuần 9                          | `goi-4`       | `diagrams/class.mmd`, `diagrams/state.mmd`, mã khớp sơ đồ, `docs/tu-danh-gia-M3.md`; phiếu thay đổi đợt 1, log phiên, ADR xử lý phiếu            | `bao-cao/goi4-mo-hinh.md`       |
| Review chéo | CN 15/11, cuối tuần 10                         | `review-cheo` | Một báo cáo tối đa 2 trang về kho của nhóm mình review                                                                                           | `bao-cao/review-cheo.md`        |
| 5           | CN 22/11, cuối tuần 11                         | `goi-5`       | `diagrams/c4-context.mmd`, `c4-container.mmd`, `docs/du-lieu.md`, `adr/0001-*.md`, `AGENTS.md`; phiếu thay đổi đợt 2, log phiên, ADR xử lý phiếu | `bao-cao/goi5-kien-truc.md`     |
| 6           | CN 13/12, tuần 14                              | `goi-6`       | Pipeline xanh, URL sống, ba phiếu thay đổi đã làm thật (phiếu đợt 3, log phiên, ADR), `docs/trung-lap.md`, kho bàn giao được                     | `bao-cao/goi6-tong-ket.md`      |

Lớp đổi hạn thì theo thông báo của lớp. Báo cáo các gói 2–5 có bốn ô dài một trang: đã làm gì; ba quyết định thiết kế lớn nhất; thẩm định (hai lần nhóm kiểm kết quả của agent: kiểm bằng gì, kết luận đúng hay sai; agent làm đúng mà chứng minh được vẫn đạt); retro ba dòng. Gói 2 thêm hồi cứu vòng 1; Gói 4 thêm phần xử lý phiếu đợt 1; Gói 5 thêm phần trả lời review chéo và phần xử lý phiếu đợt 2. Báo cáo Gói 6 dài 3–4 trang. Khung có sẵn trong `bao-cao/`; viết xong mục nào thì xoá dòng giữ chỗ `<!-- điền: … -->` của mục đó.

Biểu mẫu Gói 1 và phiếu đánh giá đồng đẳng nộp qua biểu mẫu riêng, không đặt trong kho.

## Nộp bài bằng thẻ

Nộp một gói là gắn thẻ trên nhánh chính và đẩy thẻ lên trước 23:59 ngày hạn. Mọi tệp của gói phải merge vào nhánh chính trước khi gắn thẻ.

```bash
git checkout main && git pull
git tag goi-3 && git push origin goi-3
```

Tên thẻ: `goi-2` … `goi-6`, báo cáo review chéo gắn thẻ `review-cheo`. **Thẻ đã đẩy không xoá hay dời được**, nên chỉ gắn thẻ khi gói đã sẵn sàng. Bài được chấm tại commit mà thẻ trỏ tới.

## Kiểm gói

Khi đẩy thẻ, kiểm tra `kiem-goi` tự chạy. **Chạy tay trước khi gắn thẻ**: tab **Actions** → **kiem-goi** → **Run workflow** → chọn gói. Xem kết quả: chọn lần chạy → **Summary**.

`kiem-goi` kiểm:

- báo cáo của gói đúng tên và không còn dòng giữ chỗ;
- các tệp và sơ đồ của gói: đếm yêu cầu, sơ đồ parse được, participant trong sequence là lớp trong sơ đồ lớp, mọi lớp có trong `docs/`, ADR có ít nhất hai phương án…;
- Gói 3–6: có ít nhất một hạng mục gắn milestone của gói;
- Gói 4, 5, 6: có phiếu thay đổi của đợt 1, 2, 3 (`phieu-thay-doi/dot<k>_N<xx>_TD-xx.md`), log phiên `log-tac-tu/phieu-dot<k>.md`, và một ADR trong `adr/` nhắc mã phiếu đó;
- review chéo: đủ bốn phần, mỗi phát hiện trỏ tới tệp, dòng hoặc PR.

Mục **Cảnh báo** (email, dãy 8 chữ số giống MSSV trong tệp `.md`, hạng mục chưa gắn milestone) không làm gói trượt nhưng cần xem lại.

Chạy ở máy, tại gốc kho:

```bash
python scripts/kiem_goi.py --goi 4     # kiểm cả gói; phần Issues chỉ kiểm được trên Actions
python scripts/kiem_moc.py M3          # chỉ phần sơ đồ và tài liệu của Gói 4
```

Gói 2 = M0 + M1, Gói 3 = M2, Gói 4 = M3, Gói 5 = M4, Gói 6 = M5.

Kết quả kiểm gói là kiểm thủ tục, không phải điểm. Lần chạy có mục chưa đạt hiện dấu đỏ; thẻ vẫn được ghi nhận là đã nộp.
