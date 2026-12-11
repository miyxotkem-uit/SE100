# Diễn tập khôi phục có bấm giờ (NFR-06)

Phụ trách: N02-C. Hạng mục #224. Ngưỡng NFR-06 ở [`docs/yeu-cau.md`](yeu-cau.md): RTO dưới 30 phút.

Kịch bản đo thời gian từ lúc bắt đầu dựng lại (thư mục sạch, CSDL trống) đến lúc trang tìm phòng trả danh sách phòng. Mỗi bước ghi giờ bắt đầu và kết thúc theo UTC+07:00. Không chạy trên project thật `canlufoxuqllcbjquyjo`.

## Chuẩn bị (không tính giờ)

- Một project Supabase trống hoặc một nhánh Supabase trống do N02-C tạo. Ghi lại project ref.
- Lấy URL và khóa publishable của project đó. Không dùng khóa `service_role` trong frontend, log hay commit.
- Máy có Node.js 24 (theo README), Git, PowerShell.

## Bước 1 · Dựng CSDL trống

Thứ tự lấy đúng [docs/du-lieu.md mục 9](du-lieu.md#9-di-trú). Mở SQL Editor của project trống và dán lần lượt:

| # | Tệp | Ghi chú |
|---|---|---|
| 1 | `src/infra/schema.sql` | Dựng mới nên chạy cả phần tạo bảng, RLS và dữ liệu phòng mẫu |
| 2 | `migrations/20261028_booking_additional_fee.sql`, `20261118_staff_booking_settlement.sql`, `20261118_staff_booking_settlement_guard.sql` | |
| 3 | `migrations/20261028_staff_identity_storage.sql` | Tạo trước bucket riêng tư `guest-identification` trong Storage (migration không tạo bucket) |
| 4–11 | `20261029_manager_access.sql`, `20261029_refund_account_once.sql`, `20261103_booking_open_limit.sql`, `20261104_booking_expire_holds.sql`, `20261106_reviews.sql`, `20261107_review_rpc.sql`, `20261108_td02_kiem_chuoi_trang.sql`, `20261109_kiem_chuoi_trang.sql` | Bước 6 đọc preflight trước |
| 12–14 | `20261118_transfer_receipts.sql`, `20261118_booking_no_overlap.sql`, `20261118_rooms_ban_sao.sql` | CSDL trống nên preflight bước 13 không báo mã trùng |
| 15–16 | `20261124_xu_ly_don_qua_han.sql`, `20261124_lich_dong_bo_phong.sql` | Bước 16 cần Edge Function `dong-bo-phong` và Vault secrets đã cấu hình; nếu chưa có thì ghi lại là bỏ qua |
| 17–25 | `20261125_current_booking_receipt.sql`, `20261128_booking_guest_rpc.sql`, `20261128_booking_undo.sql`, `20261128_booking_guest_ui.sql`, `20261130_booking_guest_receipt_status.sql`, `20261130_rooms_select_grant.sql`, `20261130_rooms_revoke_write.sql`, `20261130_guest_undo_refund_details.sql`, `20261201_thu_hoi_ham_la.sql` | |

Danh sách trên khớp bản `f017292`, nơi thẻ `goi-6` trỏ tới trước ngày 11/12. Dựng từ `main` sau #221 hoặc từ thẻ `goi-6` sau khi dời thì áp thêm bước 26, `20261209_confirm_cancel_refund.sql`.

Kiểm nhanh sau bước 1, chạy trong SQL Editor:

```sql
select count(*) from rooms;                         -- > 0
select id, public from storage.buckets;             -- guest-identification, booking-receipts đều public = false
select proname from pg_proc where proname in ('get_rooms_availability', 'create_booking_hold');
```

Nếu chỉ mất schema `public` trên project đang dùng, schema `booking_receipts_private` cùng policy và trigger của nó trên `storage.objects` vẫn còn. Bước 17 tạo policy không kèm `drop policy if exists` nên sẽ báo đã tồn tại. Phải xóa schema đó (`cascade`) trước khi dựng lại; bước 12 và 17 tạo lại đủ.

Bước này chỉ dựng lại cấu trúc và phòng mẫu. Nếu khôi phục cả dữ liệu đơn từ bản sao lưu thì thêm bước nạp bản sao lưu và tính vào giờ.

## Bước 2 · Build frontend từ thẻ `goi-6` trên thư mục sạch

Chạy trong PowerShell. Thay hai giá trị đầu bằng URL và khóa publishable của project vừa dựng.

```powershell
$url = 'https://<ref>.supabase.co'; $key = '<khóa publishable>'
$dir = Join-Path $env:TEMP "khoi-phuc-$(Get-Date -Format yyyyMMddHHmmss)"
$t = [Diagnostics.Stopwatch]::StartNew()
# Biến môi trường của tiến trình đè lên .env.local: xóa để bundle không trỏ nhầm project thật.
Remove-Item Env:VITE_SUPABASE_URL, Env:VITE_SUPABASE_ANON_KEY -ErrorAction SilentlyContinue
git clone -q --depth 1 --branch goi-6 https://github.com/uit-se100-2026-hk1/se100-N02.git $dir
# Ghi không BOM; Set-Content -Encoding utf8 của PowerShell 5.1 thêm BOM làm Vite bỏ qua biến đầu tiên.
[IO.File]::WriteAllText("$dir/src/ui/.env.local", "VITE_SUPABASE_URL=$url`nVITE_SUPABASE_ANON_KEY=$key`n")
npm ci --prefix "$dir/src/ui"
npm --prefix "$dir/src/ui" run build
"build xong sau {0:N0} giây" -f $t.Elapsed.TotalSeconds
Select-String -Path "$dir/src/ui/dist/assets/*.js" -Pattern 'canlufoxuqllcbjquyjo' -List   # phải rỗng
```

## Bước 3 · Deploy và kiểm trang tìm phòng

- Kéo thư mục `src/ui/dist` vào Netlify (deploy thủ công) hoặc chạy `npm --prefix "$dir/src/ui" run preview` nếu chỉ diễn tập cục bộ. Ghi rõ đã dùng cách nào.
- Mở trang, bấm **Tìm phòng**, giữ ngày mặc định và tìm. Dừng đồng hồ khi danh sách phòng hiện ra. Chụp màn hình có giờ hệ thống.

## Kết quả ngày 09/12/2026

| Bước | Bắt đầu (UTC+07:00) | Kết thúc | Thời lượng | Ghi chú |
|---|---|---|---|---|
| 1 · Dựng CSDL | 19:07:36 | 19:16:08 | 8 phút 32 giây | Project thử `yfiryuxeubayzwihxgtx` sau khi xóa sạch schema `public`, dữ liệu và object Storage; giữ lại Auth, Edge Function `dong-bo-phong`, Vault. Đủ 25 bước, không bỏ bước nào. Lịch `dong-bo-phong` tự chạy lúc 19:15:04 và nạp 9 phòng |
| 2 · Build từ `goi-6` | 19:16:16 | 19:16:39 | 23 giây | Clone `goi-6` (`f017292`) vào thư mục tạm, `npm ci` + `vite build` trong `src/ui`; bundle chứa ref thử, không chứa ref thật |
| 3 · Deploy và trang tìm phòng trả dữ liệu | 19:16:39 | 19:17:34 | 55 giây | `vite preview` cục bộ, Chrome. Trang tìm phòng gọi `get_rooms_availability` trả 200, hiện "9 phòng đang trống" |
| **Tổng** | 19:07:36 | 19:17:34 | **9 phút 58 giây** | Dưới ngưỡng 30 phút |

Giới hạn của lượt đo: migration được dán qua công cụ quản trị Supabase thay cho SQL Editor (cùng nội dung, bỏ dòng chú thích); người đo đã có sẵn nội dung từng tệp nên chưa tính thời gian tìm tệp; không khôi phục dữ liệu đơn từ bản sao lưu; Auth, Edge Function và Vault không được dựng lại nên chưa tính giờ cho phần này.

## Kết quả ngày 10/12/2026, có nạp dữ liệu và deploy Netlify

Giờ tính từ lúc xóa schema. Các việc chạy gối nhau nên bảng ghi mốc hoàn thành, không cộng thời lượng từng bước.

| Mốc | Lúc (UTC+07:00) | Từ khi xóa | Ghi chú |
|---|---|---|---|
| Xóa schema `public` và `booking_receipts_private` | 22:19:23 | 0 | Project thử `yfiryuxeubayzwihxgtx`. Giữ Auth, Vault, cấu hình Edge Function và 13 tệp Storage |
| Build frontend | 22:19:33 | 10 giây | Thư mục làm việc của PR #231, thư viện đã cài sẵn; bundle không chứa ref thật |
| Dựng CSDL và nạp dữ liệu | 22:21:34 | 2 phút 11 giây | N02-C dán một tệp gộp vào SQL Editor: schema, 26 bước và dữ liệu sao lưu. 5 đơn, 9 phòng khớp MD5 với bản sao lưu. Gồm cả một lần dán nhầm |
| Đồng bộ phòng chạy lại | 22:22:41 | 3 phút 18 giây | Deploy lại `dong-bo-phong` rồi gọi bằng đúng lệnh của lịch. Không deploy lại `api-phong-gia` vì nó đóng vai hệ thống phòng ngoài |
| Trang tìm phòng trên Netlify hiện dữ liệu | 22:25:22 | **5 phút 59 giây** | N02-C kéo bản build vào một site Netlify thử riêng, không phải URL nộp. Tìm 20–22/12 hiện 8 phòng trống, `nook3` kín vì đơn đã khôi phục. Giờ này là lúc nhận ảnh chụp, nên là cận trên |

Đối chiếu sau khôi phục: thân và quyền của 28 hàm, quyền bảng, trigger, policy và hai lịch `pg_cron` khớp trước khi xóa. Khách đọc được `rooms`, đọc thẳng `bookings` bị từ chối 42501.

Giới hạn của lượt đo:

- Bản sao lưu chụp 21 giây trước khi xóa. Tệp khôi phục đã soạn và chạy thử trên PostgreSQL cục bộ trước khi bấm giờ. Lượt này không đo thời gian phát hiện sự cố, tìm bản sao lưu hay soạn tệp.
- Không dựng lại Auth, Vault, secret của Edge Function và tệp Storage, nên chưa đo ca mất cả project.
- Build không từ thư mục sạch và không từ thẻ `goi-6`.
- Chưa đăng nhập lại cổng nhân viên, quản lý sau khi khôi phục.
- Bản sao lưu được chụp tay cho lượt này, không lấy từ một lịch sao lưu tự động.
