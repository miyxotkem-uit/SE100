# AGENTS.md — quy tắc và ràng buộc kiến trúc cho agent

> Hầu hết agent lập trình đọc tự động tệp này trước khi làm việc trong kho. Trong đây ghi những gì agent **phải** tuân theo và **không được** làm. Phần "Kiến trúc" viết ở Gói 5, sau khi đã có kiến trúc. Trước đó cứ để nguyên "Quy tắc làm việc", "Khi nhận việc" và "Quy ước chung".
>
> Muốn thử xem nó có tác dụng không thì giao cho agent một việc đụng tới ranh giới module. Agent xuyên qua ranh giới nghĩa là ràng buộc viết chưa đủ rõ, sửa tệp này trước rồi hãy sửa mã.

## Quy tắc làm việc (giữ nguyên)

1. Agent không merge và không đẩy thẳng lên nhánh chính. Mọi thay đổi vào nhánh chính đi qua PR, do người merge sau khi một thành viên khác người điều khiển đã review.
2. Mỗi PR ghi ba thông tin ở dòng đầu: `Agent: <công cụ> · Điều khiển: N02-B · Review: N02-A`, dòng sau ghi đúng một `Đóng #<số hạng mục>`. PR tài liệu (chỉ sửa `bao-cao/`, `docs/`, `diagrams/`, `adr/`, `phieu-thay-doi/`, `log-tac-tu/phieu-dot<k>.md` hoặc `.md` ở gốc) không cần `Đóng #`.
3. Agent chỉ làm trên nhánh riêng, không giữ khoá triển khai, không ghi vào cơ sở dữ liệu thật.
4. PR do agent tạo kèm `log-tac-tu/PR-<số>.md` theo khuôn trong `log-tac-tu/README.md`: yêu cầu ban đầu, số vòng, kết quả chạy test cuối, tóm tắt diff, người điều khiển, thời điểm. PR đưa phiếu thay đổi vào kho kèm log phiên `log-tac-tu/phieu-dot<k>.md`.
5. Gọi thành viên bằng mã `N02-A`, `N02-B`… Không ghi họ tên, MSSV, email vào tệp, commit hay log.
6. Agent không viết phụ lục phản tỉnh cá nhân trong `bao-cao/goi6-tong-ket.md`.
7. Test trong `tests/luat/` do người viết và là đặc tả. Agent không sửa, không xoá, không đổi tên, không đánh dấu bỏ qua test nào trong đó, không nới assert, không viết mã xử lý riêng đúng đầu vào của test.
8. Test mâu thuẫn với đặc tả, với test khác, hoặc không qua được nếu không sửa test: dừng lại, báo người điều khiển test nào, mâu thuẫn chỗ nào. Không tự chọn cách hiểu.

## Khi nhận việc (giữ nguyên)

Người điều khiển giao việc theo sáu dòng:

```
Bối cảnh: <đồ án, nhánh, tệp cần đọc>
Việc: <làm gì, xong thì có gì>
Ràng buộc: <tệp được sửa, quy ước phải theo>
Không được: <những gì không đụng tới>
Nhóm sẽ kiểm bằng: <test, đối chiếu sơ đồ, chạy thử, đọc diff>
Hỏi lại nếu: <chỗ chưa rõ thì dừng và hỏi>
```

- Việc gắn với một hạng mục trên Issues: đọc tiêu chí chấp nhận Given–When–Then của hạng mục đó; mã xong phải thoả từng khối.
- Thiếu dòng nào, hoặc việc cần một luật chưa có trong `docs/yeu-cau.md`, đặc tả, `diagrams/` hay `tests/luat/`: hỏi lại người điều khiển trước khi làm. Không tự chọn cách hiểu.
- Không tự thêm luật, giới hạn, con số hay trạng thái mà tài liệu của nhóm chưa có. Thấy cần thì nêu trong phần trả lời, không đưa vào mã.
- Xong việc thì báo: đã sửa tệp nào; đã chạy gì và kết quả nguyên văn; nhóm kiểm theo dòng "Nhóm sẽ kiểm bằng" ở đâu, ví dụ chạy thử ca nào, đối chiếu lớp nào; chỗ nào còn chưa chắc.

## Quy ước chung (giữ nguyên)

- Sơ đồ viết bằng Mermaid trong `diagrams/`, không dùng ảnh.
- Mỗi quyết định kiến trúc một tệp trong `adr/`, theo mẫu `adr/0000-mau.md`; xử lý phiếu thay đổi theo `adr/0000-mau-xu-ly-phieu.md`.
- Không commit khoá API, mật khẩu, tệp `.env`.
- Không sửa `.github/`, `scripts/`, `THANH-VIEN.md` và phiếu đã sinh trong `phieu-thay-doi/`.
- Được bật workflow CI riêng từ vi-du-ci.yml.tat; không sửa kiem-pr.yml, kiem-goi.yml.
- Commit message tiếng Việt hoặc Anh, một dòng, nói **vì sao** chứ không phải cái gì.

## Kiến trúc

Phụ trách: N02-A. Đối chiếu [ADR-0001](adr/0001-monolith-phan-tang-tren-supabase.md), [C4 context](diagrams/c4-context.mmd), [C4 container](diagrams/c4-container.mmd) và [thiết kế dữ liệu](docs/du-lieu.md). ADR-0001 đã được chấp nhận ngày 03/12/2026, kèm quyết định C12 (giữ `@nestjs/common` và chưa tách Entity trong `src/domain/`). Không tạo ADR mới cho việc gộp tài liệu.

### Phân tầng và đường chạy thực tế

- `src/domain/`: luật đặt/hủy phòng, nhân viên, quản lý và đánh giá. Không import từ `app`, `infra` hoặc `ui`; không gọi mạng hay CSDL. Giữ phần luật thuần tách khỏi decorator/phụ thuộc Node khi cần dùng trong trình duyệt, như `luat-quan-ly.core.ts`.
- `src/app/`: `DatPhongUseCase`, `HuyPhongUseCase` và hợp đồng repository. Được import domain, nhận repository qua constructor; không import Supabase client hoặc React, không trực tiếp gọi HTTP/CSDL.
- `src/infra/`: hiện thực repository, Supabase client, schema và migrations. Được dùng domain/app để lưu dữ liệu và điều phối điểm vào `xuLyDonQuaHan.js`; `dongBoPhong.js`, `apiPhongClient.js`, `boGioiHanGoi.js` và bản giả `apiPhongGia.js` đồng bộ bản sao `rooms` (TD-07). Không import UI. Lịch chạy nền dùng bản trong Supabase: hàm SQL `xu_ly_don_qua_han()` (`20261124_xu_ly_don_qua_han.sql`) và Edge Function `supabase/functions/dong-bo-phong` (bản ESM `dong-bo.ts` của `dongBoPhong.js`, `apiPhongClient.js`, `boGioiHanGoi.js`).
- `src/ui/`: React + Vite, có thể dùng luật tương thích trình duyệt ở domain. UI gọi Supabase qua `guest-booking-client.js`, `staff-client.js`, `manager-repository.js`, `refund-account.js`, `review-rpc.js`, `room-replica-client.js` (đọc bản sao phòng) và `booking-receipts.js` (biên nhận trong Storage); `App.jsx` dựng dữ liệu đơn và gọi client khách, `booking-submit.js` điều phối gửi một lần/thử lại bằng mã đơn cũ. Không giả định mọi đường UI đều chạy qua app/repository.
- Website chính bao gồm `CancellationPage` cho hủy phòng/hoàn cọc, được `App.jsx` mở qua `#/dat-phong/<mã>/huy` hoặc `#cancellation`; đây là trang trong cùng build mặc định. `CancellationPage.jsx` hiện tự gọi REST để đọc và PATCH hủy `bookings`, còn `refund-account.js` xử lý đường tiếp nhận tài khoản hoàn. Website chính và bản build đánh giá riêng là hai đầu ra frontend; hiện không có entry/config build hủy phòng riêng trong main. Cả hai phải dùng cùng nguồn dữ liệu Supabase; PostgreSQL giữ dữ liệu nghiệp vụ, Storage giữ ảnh giấy tờ và biên nhận chuyển khoản, Auth xác minh tài khoản nhân viên/quản lý. Kho chưa có server API NestJS. Lịch chạy nền là `pg_cron` trong Supabase (#131, ADR-0003): job `xu-ly-don-qua-han` gọi `xu_ly_don_qua_han()` mỗi phút, job `dong-bo-phong` gọi Edge Function cùng tên 15 phút một lần; thư mục `domain/app/infra/ui` không phải các tiến trình/container riêng.

### Bất biến nghiệp vụ — KHÔNG được vi phạm

Các mục dưới là ràng buộc theo đặc tả và hướng phát triển phải giữ. Chúng không có nghĩa mọi đường FE/BE hiện đã đồng bộ; danh sách sai lệch hiện tại nằm ở [tài liệu dữ liệu, mục 8](docs/du-lieu.md#8-lệch-giữa-mã-và-schema-cần-xử-lý).

- BR-02/BR-04: giữ phòng 15 phút từ lúc tạo đơn thành công; `cho_duyet_coc` tiếp tục chiếm lịch, không hết hạn theo hold. Một phòng không có hai đơn giao ngày còn hiệu lực, kể cả combo `room_ids`. Luật thời gian và giao ngày nằm ở `chinh-sach-dat-phong.ts`, `LuatDatPhongService`, `DatPhongUseCase`; CSDL chặn trùng lịch theo phòng chính bằng exclude constraint `bookings_no_room_overlap` (`20261118_booking_no_overlap.sql`); các phòng khác trong `room_ids` của combo chưa được CSDL chặn (chờ #132), không được tuyên bố BR-04 đã được bảo đảm cho combo.
- BR-01: tính hoàn cọc so với 14:00 ngày nhận theo UTC+07:00; đã nhận phòng hoặc từ mốc này không hủy; chỉ đơn cọc 30% chưa nhận phòng mới no-show sau 18:00, trả đủ giữ đến checkout. Dùng `chinh-sach-dat-phong.ts`, `LuatHuyPhongService` và use case; không tự thay mốc hoặc tỷ lệ trong UI.
- BR-03: sức chứa, giá và phụ thu phải theo `docs/chinh-sach-dat-phong.md` và luật tương ứng trong domain; khi sửa phải đối chiếu cả use case lẫn `guest-pricing.js` và các luồng nhân viên, không chỉ sửa con số hiển thị.
- FR-06: chỉ gửi đánh giá sau `da_tra_phong`, mỗi đơn một đánh giá cho phòng chính `bookings.room_id`. `review_submit` xác minh mã đơn/token và trạng thái, khóa đơn; `UNIQUE(booking_id)` chặn trùng. Tạo lời mời phải qua `review_create_invitation` với tài khoản staff/manager, không lấy role hoặc trạng thái do trình duyệt tự gửi làm bằng chứng.
- TD-02 đợt 1 đã vào main qua PR #116: `luat-han-muc-don.ts`, `DatPhongUseCase` và repository kiểm sớm hạn mức theo SĐT; `guard_booking_open_limit` khóa, đếm lại và tiêu mã đúng một lần khi ghi. `issue_booking_override` chỉ cho manager cấp mã kèm lý do; không tin dấu duyệt client tự gửi. `expire_holds_before_open_limit` chỉ dọn hold quá 15 phút chưa có biên nhận của SĐT đang được giao dịch chạm tới, không thay scheduler toàn hệ thống.
- TD-07: `rooms` là bản sao chỉ đọc của hệ thống phòng ngoài. Chỉ hai đường ghi `rooms`, cùng qua RPC `sync_rooms_snapshot` bằng khóa service role phía máy chủ: `src/infra/dongBoPhong.js` (Node) và Edge Function `dong-bo-phong` (Deno, từ chối lượt gọi thiếu header `x-dong-bo-phong-secret` bằng 401); không thêm đường ghi `rooms` từ UI hay repository khác. Gọi API phòng ngoài chỉ qua `apiPhongClient.js` và bộ giới hạn `boGioiHanGoi.js` (60 lệnh/phút, chỉ dùng chung trong một tiến trình), hoặc bản tương ứng trong `dong-bo.ts`; sửa luật ở bản Node thì sửa cả `dong-bo.ts`, `tests/khac/td07-dong-bo-edge.test.cjs` so hai bản. Luật tuổi dữ liệu 1 giờ ở `luat-tuoi-du-lieu-phong.ts`, được gọi ở `DatPhongUseCase` và `guestBookingClient.save`; CSDL chưa kiểm tuổi dữ liệu (chờ #132); `pg_cron` chạy đồng bộ 15 phút một lần (#131).
- Quyền duyệt chuyển khoản và tài khoản hoàn tiền ghi một lần được bảo vệ bởi `guard_manager_transfer`, `guard_refund_account_once`; mã phòng trong đơn được kiểm bởi `guard_booking_room_ids` khi áp các migration tương ứng. `guard_manager_room_status` đã bị `20261118_rooms_ban_sao.sql` bỏ. Khi đổi luồng phải đọc điều kiện trigger, không chỉ kiểm hàm giả trong test.

### Ranh giới — agent KHÔNG được

- Không đặt khóa service role, mật khẩu hoặc token thật trong UI, biến `VITE_`, commit hay log. Chỉ dùng khóa công khai cho trình duyệt và kiểm quyền ở phía Supabase.
- Không tin `localStorage`/`sessionStorage`, tham số URL hay cờ preview như bằng chứng quyền. Giữ bước xác minh phiên qua Auth trong `staff-client.js` và `manager-repository.js`, cùng bảo vệ RLS/trigger/RPC.
- Không thêm lời gọi Supabase rải rác trong page/component mới; dùng adapter UI tương ứng. `CancellationPage.jsx` là ngoại lệ **đang có** với lệnh đọc/PATCH `bookings` trực tiếp, không phải mẫu để thêm đường ghi mới; khi đổi luật hủy/hoàn phải kiểm đường này. Luồng đánh giá phải qua `review-rpc.js` hoặc `DanhGiaRepository` gọi RPC, không mở quyền đọc/ghi trực tiếp `reviews` hoặc `review_invitations` để vượt kiểm token.
- Không đưa module dùng `node:crypto`, `process.env` hoặc Supabase SDK phía Node vào bundle trình duyệt. Giữ luật dùng chung ở module tương thích môi trường của nơi gọi.
- Không thêm import framework (`@nestjs/*` hay framework khác) vào `src/domain/` ngoài ba tệp đang có theo C12 của ADR-0001: `luat-dat-phong.module.ts`, `luat-dat-phong.service.ts`, `luat-quan-ly.service.ts`. Không đưa ba tệp này vào bundle trình duyệt; luật UI cần dùng đặt ở module không phụ thuộc framework (`*.core.ts`, `chinh-sach-dat-phong.ts`).
- Không sửa migration đã được áp dụng để đổi lịch sử; thêm migration mới. Không đổi schema mà bỏ qua đường REST trực tiếp trong UI hoặc đường app/repository; cả hai phải được đối chiếu khi thay luật ghi dữ liệu.
- Không thêm trạng thái hoặc luật ngoài đặc tả; không ghi scheduler, VNPAY, email/SMS, thiết bị Smart Lock hay TD-02 là đã chạy trên main khi chưa có mã/cấu hình và bằng chứng tương ứng.
- Không thêm thư viện hay thay cấu trúc triển khai mà chưa ghi lý do và đánh đổi trong ADR phù hợp.

### Sai lệch hiện có cần đối chiếu khi sửa luồng

Nguồn theo dõi các sai lệch mã/schema là [`docs/du-lieu.md` mục 8](docs/du-lieu.md#8-lệch-giữa-mã-và-schema-cần-xử-lý). Đọc lại mục đó và mã hiện tại trước mỗi thay đổi; không coi bảng mô tả, sơ đồ hoặc fixture test là bằng chứng CSDL dựng từ kho đã đủ hay luồng tích hợp đã được nghiệm thu.

### Khi thêm tính năng mới

1. Đọc yêu cầu, tiêu chí Given–When–Then, phiếu/ADR liên quan và `docs/chinh-sach-dat-phong.md`. Phiếu đợt 1 hiện là `dot1_N02_TD-02.md`; không coi tên TD-02 là số đợt.
2. Cập nhật đặc tả, lớp/sequence/trạng thái bị tác động trước khi viết mã. Chỉ cập nhật C4 khi tác nhân, hệ thống ngoài, container hoặc giao kèo giữa chúng thay đổi; không vẽ mỗi lớp thành một container.
3. Đổi luật ghi dữ liệu thì liệt kê các đường UI trực tiếp (kể cả `CancellationPage.jsx`), use case/repository và migration cần bảo vệ; giữ lỗi CSDL được trả về cho người dùng, không tạo thành công giả khi ghi thất bại.
4. Đối chiếu tên bảng/cột với schema và toàn bộ migrations cùng các giới hạn ở `docs/du-lieu.md` mục 8–10. Lịch `pg_cron` gọi hàm SQL `xu_ly_don_qua_han()`, không gọi điểm vào JS `xuLyDonQuaHan.js`; đổi luật hết hạn giữ chỗ hay no-show thì sửa cả hai bản và chạy `tests/khac/xu-ly-don-qua-han-so-sanh.cjs`. Đồng bộ phòng trên lịch chạy bằng Edge Function, không qua `dongBoPhong.js`. Không suy ra bảo đảm chống trùng phòng cho combo từ exclude constraint theo `room_id` hay trigger hạn mức TD-02, hoặc tự động hóa từ việc chỉ có hàm tác vụ.
5. Chạy kiểm sơ đồ và test phù hợp, ghi kết quả và giới hạn vào log PR. Test repository cũ có thể đọc `.env` và ghi thật: trước khi chạy toàn bộ phải bỏ cấu hình thật, chặn mạng và dùng fixture offline. Không dùng kết quả test giả để tuyên bố JWT/RLS/trigger hoặc giao dịch cạnh tranh trên Supabase thật đã đạt.

## Kiểm thử

- Test cho luật nghiệp vụ nằm trong `tests/luat/`, đặt tên theo mã luật (`test_BR03_quay_da_nhan_thi_khong_huy_duoc`), chạy không cần cơ sở dữ liệu.
- Test agent viết thêm đặt ngoài `tests/luat/`, ví dụ `tests/khac/`.
- Xong việc thì chạy toàn bộ test và dán kết quả cuối vào log.
- Chạy `npm test` ở gốc kho.
