# ADR-0001 — Hệ thống là một khối phân tầng trên Supabase: luật nghiệp vụ thuần ở `domain`, giao diện gọi thẳng Supabase, CSDL giữ các bất biến có nhiều người ghi

**Ngày:** 2026-11-03

**Trạng thái:** chấp nhận (03/12/2026, N02-A; kèm quyết định C12 tại [#170](https://github.com/uit-se100-2026-hk1/se100-N02/issues/170#issuecomment-7091645085), xem mục "Bổ sung 03/12/2026")

**Cập nhật đối chiếu:** N02-A, 12/11/2026. Giữ quyết định A và số ADR của bản đề xuất; bổ sung hiện trạng đánh giá/TD-02 và liên kết C4 khi gộp hai nhánh tài liệu. Đây không phải một quyết định thay thế cần ADR-0003.

**Cập nhật 03/12/2026:** N02-A chuyển trạng thái sang chấp nhận cho Gói 6. Hai bổ sung bên dưới ghi nơi triển khai website chính (A1, #167) và việc giữ cấu trúc `src/domain/` hiện tại (C12, #170). Quyết định A giữ nguyên.

## Bối cảnh

Nhóm cần chốt kiến trúc cho Gói 5 theo đúng mã đang có trên `main`. Hai sơ đồ [C4 context](../diagrams/c4-context.mmd) và [C4 container](../diagrams/c4-container.mmd), [AGENTS.md](../AGENTS.md) và [thiết kế dữ liệu](../docs/du-lieu.md) cùng mô tả hiện trạng sau PR #116 và các bản sửa đã vào main:

- `src/domain/` (TypeScript, một số lớp còn decorator NestJS, không gọi CSDL hay mạng) chứa luật đặt, hủy, lễ tân, quản lý, đánh giá và hạn mức: `chinh-sach-dat-phong.ts`, `luat-huy-phong.service.ts`, `luat-nhan-vien.service.ts`, `luat-quan-ly.core.ts`, `luat-danh-gia.service.ts`, `luat-han-muc-don.ts`. Test luật không cần CSDL. NestJS decorator không có nghĩa kho đã triển khai HTTP server riêng.
- `src/app/` có use case (`DatPhongUseCase`, `huy-phong.service.ts`) và interface repository; `src/infra/` cài các repository bằng `@supabase/supabase-js`, cùng `xuLyDonQuaHan.js` làm điểm vào cho scheduler.
- `src/ui/` (React + Vite) dùng luật tương thích trình duyệt ở domain và gọi Supabase qua `guest-booking-client.js`, `staff-client.js`, `manager-repository.js`, `refund-account.js`, `review-rpc.js`. `App.jsx` điều phối form và client khách; `booking-submit.js` chặn gửi lặp và dùng lại mã khi thử lại. PR #114 đã gom URL/key khách về biến Vite.
- Website chính chứa cả `CancellationPage` cho hủy phòng/hoàn cọc và tuyến đánh giá. `App.jsx` nhận URL `#/dat-phong/<mã>/huy` hoặc `#cancellation`, dựng trang hủy trong cùng entry `main.jsx`; `CancellationPage.jsx` hiện đọc/PATCH `bookings` trực tiếp qua REST, còn `refund-account.js` nhận tài khoản hoàn. Không có entry/config build hủy phòng riêng trong main. `vite.reviews.config.js` tạo thêm bản build chỉ có đánh giá, có thể triển khai riêng; đó là lý do C4 tách ô đánh giá tùy chọn nhưng ghi hủy/hoàn cọc trong ô website chính. Hai bản frontend phải trỏ cùng nguồn dữ liệu. `domain/app/infra/ui` là module mã, không phải bốn container chạy độc lập.
- Supabase là hệ thống ngoài do nhà cung cấp vận hành: PostgreSQL giữ `rooms`, `bookings`, `reviews`, `review_invitations`, `booking_override_grants`; Storage giữ ảnh trong bucket `guest-identification`; Auth xác minh tài khoản nhân viên/quản lý. Phiên trong trình duyệt là bản lưu để đăng nhập, không phải nguồn cấp quyền.
- Đánh giá đọc/ghi qua RPC xác minh lời mời và trạng thái đơn, `UNIQUE(booking_id)` chặn gửi trùng. TD-02 dùng RPC quản lý cấp mã và trigger khóa theo SĐT/tiêu mã trong giao dịch. C4 giữ Supabase ở dạng hệ thống ngoài; không mô hình hóa tiến trình nội bộ nhà cung cấp như server của nhóm.

Ràng buộc: NFR-04 nhắm 100 CCU trên kiến trúc nguyên khối, một CSDL quan hệ; NFR-05 yêu cầu 0% overbooking; BR-04 đặt việc chống trùng lịch ở tầng CSDL; nhóm sinh viên, thời gian theo gói, chưa có server riêng chạy liên tục. Đây là mục tiêu thiết kế, không phải kết quả tải hoặc cạnh tranh đã được nghiệm thu.

## Các phương án đã cân nhắc

| Phương án | Được | Mất |
|---|---|---|
| A. Khối phân tầng `domain` / `app` / `infra` / `ui`; UI gọi Supabase qua adapter; bảo vệ phía dữ liệu bằng RLS/trigger/RPC | Chưa cần triển khai server API riêng. Có thể tái sử dụng luật domain ở UI/use case, test luật không cần CSDL. Trigger và RPC bảo vệ các thao tác quản lý, hoàn tiền, đánh giá và hạn mức ở nơi ghi dữ liệu. | Kiểm trình duyệt có thể bị bỏ qua; vẫn còn đường UI (`guest-booking-client.js`) song song app/repository, phải đối chiếu nhiều nơi khi đổi luật. Policy bookings còn rộng; TypeScript và PL/pgSQL cần giữ đồng bộ. Trigger hiện có không bảo đảm mọi bất biến đã được hiện thực. |
| B. Thêm server API riêng chạy `src/app` + `src/infra`; UI chỉ gọi API | Có thể gom đường ghi về server, đặt luật ở nơi khách không sửa được và siết quyền truy cập bảng. Có một chỗ điều phối giao dịch/khóa khi thiết kế bảo vệ BR-04. | Phải bổ sung endpoint, xác thực và triển khai một tiến trình mới; chuyển adapter UI và kiểm lại các luồng. Tăng công vận hành; chỉ thêm server chưa tự tạo bảo vệ cạnh tranh nếu thiếu transaction/ràng buộc đúng. |
| C. Dồn các thao tác nghiệp vụ ghi vào CSDL (hàm RPC, trigger); UI chỉ gọi RPC | Có thể gom bảo vệ giao dịch gần dữ liệu, không cần server API của nhóm. | Phải chuyển các đường REST hiện có sang RPC và thiết kế lại quyền. Test luật TypeScript vẫn hữu ích nhưng không chứng minh PL/pgSQL/RLS; cần thêm môi trường kiểm CSDL và tăng lượng migration cần review. |

## Quyết định

Giữ đề xuất chọn **A**: ghi nhận kiến trúc đang chạy, chưa thêm server API riêng, giữ được test luật không cần CSDL và bảo vệ thêm ở RLS/trigger/RPC. Chấp nhận cái mất là còn đường UI trực tiếp song song app/repository, cần giữ luật đồng bộ và policy `bookings` còn rộng. BR-04/NFR-05: migration `20261118_booking_no_overlap.sql` (PR #137) chặn trùng lịch ở CSDL theo phòng chính `room_id`; các phòng còn lại trong `room_ids` của combo chưa được CSDL chặn, chờ RPC ở #132. Trigger hạn mức SĐT của TD-02 không thay bảo vệ đó. Các điểm này ghi ở `docs/du-lieu.md` mục 5, 6, 8. Ngày 03/12/2026 N02-A chuyển ADR sang chấp nhận, cùng các đánh đổi của mục C12 bên dưới.

## Hệ quả

- Từ nay phải: đặt luật dùng chung vào domain và tái sử dụng ở UI/use case phù hợp; giữ test luật do nhóm viết trong `tests/luat/`, agent chỉ thêm test ngoài thư mục đó. Thao tác cần quyền hoặc bất biến nhiều người ghi phải được kiểm phía dữ liệu bằng migration/RPC/policy tương ứng, không chỉ kiểm form. Cập nhật trạng thái ghi có điều kiện trạng thái cũ (`conditionalBookingUpdate`, `expectedStatus`).
- Từ nay không được: để `src/domain/` import Supabase, React hay bất cứ thứ gì có I/O; đặt khóa service role của Supabase vào mã UI; coi vai trò lưu trong `localStorage`/`sessionStorage` là bằng chứng quyền (phải xác minh qua `/auth/v1/user` và RLS); sửa migration đã áp dụng thay vì thêm migration mới.
- TD-02 đã vào main qua PR #116, truy vết `phieu-thay-doi/dot1_N02_TD-02.md` và ADR-0002. `DatPhongUseCase` đã đếm đơn và chuyển mã duyệt xuống repository; UI chỉ gửi mã khi INSERT; trigger khóa, đếm lại, xác minh/tiêu mã và lưu dấu duyệt. `expire_holds_before_open_limit` dọn hold quá hạn chưa có biên nhận cho đúng SĐT giao dịch đang chạm tới. Chưa có scheduler toàn hệ thống; đơn của số khác vẫn cần tác vụ quá hạn. Mốc 15 phút ở mã TypeScript, repository và SQL phải được đối chiếu cùng nhau.
- Migration `20261108_td02_kiem_chuoi_trang.sql` thống nhất lý do duyệt và biên nhận trắng của TD-02; `20261109_kiem_chuoi_trang.sql` sửa bình luận đánh giá và biên nhận duyệt chuyển khoản chỉ có tab/xuống dòng. Đây là SQL trong kho, chưa xác nhận mọi môi trường thật đã áp dụng. Danh sách sai lệch mã/schema được duy trì tại [`docs/du-lieu.md` mục 8](../docs/du-lieu.md#8-lệch-giữa-mã-và-schema-cần-xử-lý); test giả không chứng minh các phần tích hợp này đã chạy đúng.
- VNPAY còn mô phỏng, lời mời đánh giá chưa gửi email thật, mã khóa chưa là tích hợp thiết bị. Vì vậy C4 không thêm các hệ thống ngoài chưa được mã gọi. Supabase lỗi thì frontend tĩnh đã tải có thể còn hiển thị nhưng không xác nhận giao dịch mới; lỗi Auth chặn thao tác đặc quyền, lỗi Storage chặn lưu/đọc ảnh. Không có failover tự động được cấu hình trong kho.
- Nơi triển khai website chính: xem mục "Bổ sung 23/11/2026" bên dưới.
- Nếu sau này đổi ý: sang B thì `src/domain/` và `src/app/` giữ nguyên, phải dựng server, chuyển mọi lời gọi Supabase trong `src/ui/` sang API và siết RLS `bookings`; sang C thì phải viết lại luật bằng PL/pgSQL và đổi cách chạy test sang cần PostgreSQL.

## Bổ sung 23/11/2026 — nơi triển khai website chính (#167, A1)

**Bối cảnh.** Website chính (`src/ui`, bản build Vite tĩnh) chạy trên Cloudflare Pages tại `https://homestay-se100.pages.dev/`. `scripts/kiem_moc.py` (M5) gọi URL ở dòng `Bản chạy:` của README bằng `urllib` của Python và nhận `403`, nội dung `Error code: 1010`, trong khi `curl` và trình duyệt nhận `200`. Kiểm ngày 23/11: ba site `*.pages.dev` khác của người ngoài nhóm cũng trả 403 với User-Agent `Python-urllib/3.12`. Tài liệu Cloudflare ([Pages known issues](https://developers.cloudflare.com/pages/platform/known-issues/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)) ghi Browser Integrity Check trên `pages.dev` và `workers.dev` không tắt được, kể cả với tên miền riêng gắn vào dự án Pages. Nhóm không được sửa `scripts/` để đổi User-Agent.

| Phương án | Được | Mất |
|---|---|---|
| Giữ Cloudflare Pages, nộp bằng chứng thay cho mục URL của `kiem_moc` | Không đổi gì; bản chạy tự deploy khi `main` đổi | M5 không đạt mục URL ở bất kỳ máy nào; cần lớp chấp nhận bằng chứng thay thế |
| Chuyển sang Cloudflare Workers (`*.workers.dev`) | Cùng nhà cung cấp | Vẫn bị Browser Integrity Check như `pages.dev`, không sửa được 403 |
| Workers trên tên miền riêng, tắt Browser Integrity Check trong zone | Giữ Cloudflare, tự quyết luật bảo mật | Phải có tên miền; A1 đã chốt không mua |
| **Netlify bậc miễn phí** | `urllib` mặc định nhận 200; không cần tên miền | Deploy tay bằng Netlify CLI vì chưa kết nối được kho của tổ chức; bản chạy không tự theo `main`; team mới mặc định bật đăng nhập Netlify cho site, phải tắt riêng cho site này |

**Quyết định.** Chuyển bản chạy sang Netlify tại `https://homestay-se100.netlify.app/`, theo A1 bước 2 của kế hoạch Gói 6. Đã kiểm ngày 23/11 trước khi đổi README:
- `urllib` mặc định 200;
- `curl` với ba User-Agent (`curl/8`, `Mozilla/5.0`, `Python-urllib/3.12`) đều 200;
- trang chủ (tải 9 phòng từ Supabase), tìm phòng, `#staff-login`, `#manager-login` mở được trong trình duyệt.

Bản deploy đầu là build của `main` `e29c5b2`.

**Hệ quả.**
- Mỗi lần cần cập nhật bản chạy (nhất là commit gắn `goi-6`): build `src/ui` đúng commit đó trên clone sạch, với `src/ui/.env.local` chỉ có `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`; chạy `npx netlify-cli deploy --prod --no-build --site homestay-se100 --dir src/ui/dist --message "<commit>"`; ghi commit đã deploy vào issue của việc. Không đưa khóa service role vào bản build.
- Bước `build:reviews` trong `.github/workflows/ci.yml` dùng `VITE_MAIN_SITE_URL` là URL này; đổi `Bản chạy:` thì đổi cả dòng đó.
- Bản build đánh giá riêng (`dist-reviews`) chưa được deploy lên Netlify.
- `src/ui/public/_redirects` (`/* /index.html 200`) trả `index.html` cho đường dẫn lạ trên Netlify, giữ hành vi SPA mặc định của Cloudflare Pages. Cloudflare Pages cũng đọc `_redirects`; luật này chỉ lặp lại [hành vi SPA mặc định của Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/#single-page-application-spa-rendering) nhưng chưa được kiểm trên Pages, nên khi rollback phải mở thử `/` và `/abc` trên `pages.dev`.
- Dự án Cloudflare Pages cũ (`https://homestay-se100.pages.dev/`) giữ nguyên để rollback, không dùng làm bản chạy nộp. Rollback: đổi dòng `Bản chạy:` của README và `VITE_MAIN_SITE_URL` trong `ci.yml` về URL đó; mục URL của `kiem_moc` M5 sẽ lại trả 403.
- Nếu sau này có tên miền riêng, hoặc Netlify kết nối được kho để tự deploy, ghi lại vào mục này.

## Bổ sung 03/12/2026 — giữ cấu trúc `src/domain/` hiện tại: chưa tách Entity, còn `@nestjs/common` (C12, #170)

**Bối cảnh.** Review chéo của N03 ([#150](https://github.com/uit-se100-2026-hk1/se100-N02/issues/150), phát hiện 4b) đề xuất tách Entity (ví dụ `DonDatPhong`, `Phong`) và bỏ phụ thuộc `@nestjs/common` khỏi `src/domain/`. Trên `main` `c3b4a84`, ba tệp domain còn import `@nestjs/common`: `luat-dat-phong.module.ts` (`Module`), `luat-dat-phong.service.ts` và `luat-quan-ly.service.ts` (`Injectable`). `src/app/dat-phong.service.ts`, `src/infra/xuLyDonQuaHan.js`, bốn test trong `tests/luat/` (BR02, BR03, BR04, UC01) và tám test trong `tests/khac/` dùng hai service này. Kho chưa có server NestJS; không có container NestJS nào chạy, decorator không đổi hành vi nghiệp vụ. Phần luật cần dùng trong trình duyệt đã tách sang module không phụ thuộc framework, như `luat-quan-ly.core.ts`. Gói 6 đóng băng mã từ 06/12/2026, và agent không được sửa `tests/luat/`.

| Phương án | Được | Mất |
|---|---|---|
| **Giữ cấu trúc hiện tại trong Gói 6** | Không đổi use case, repository hay test ở gói cuối; `tests/luat/` giữ nguyên; không thêm rủi ro hồi quy trước khi đóng băng | Domain còn phụ thuộc một framework không dùng khi chạy; chưa có Entity như đề xuất của N03; phát hiện 4b không được ghi là đã sửa |
| Bỏ `@nestjs/common`, giữ service dạng lớp thường | Domain không còn phụ thuộc framework; ít tệp phải đổi | Phải đổi ba tệp domain, `src/app/`, `xuLyDonQuaHan.js` và các test dùng `Module`/DI; nếu chữ ký thay đổi thì đụng `tests/luat/`, phần do người viết |
| Tách Entity và bỏ `@nestjs/common` | Đúng đề xuất N03; mô hình lớp rõ hơn | Đổi rộng domain, use case, repository, sơ đồ lớp và test; không kịp nghiệm thu lại trước 06/12/2026 |

**Quyết định.** Chọn giữ cấu trúc hiện tại trong Gói 6, theo C12 do N02-A chốt ngày 23/11/2026. Lý do: gói cuối ưu tiên nghiệm thu các phiếu và luồng đã có, tránh đổi rộng mã và test ngay trước khi đóng băng. Chấp nhận các mất sau: domain còn phụ thuộc `@nestjs/common` và chưa có Entity.

**Hệ quả.**
- Báo cáo và phản hồi review chéo ghi 4b là "giữ theo C12", không ghi là đã sửa.
- Từ nay không được: thêm import framework mới vào `src/domain/` ngoài ba tệp trên; đưa ba tệp này vào bundle trình duyệt. Luật dùng chung cho UI vẫn đặt ở module không phụ thuộc framework (`*.core.ts`, `chinh-sach-dat-phong.ts`).
- Nếu sau này đổi ý: bỏ `@nestjs/common` trước (ba tệp domain và các nơi khởi tạo service), rồi mới tách Entity. Cả hai bước cần người viết test duyệt thay đổi ở `tests/luat/`, và phải cập nhật `diagrams/class.mmd` cùng `docs/mo-hinh-lop.md`.
