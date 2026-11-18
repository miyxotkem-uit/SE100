# Kiểm preflight TD-02 trên PostgreSQL trong bộ nhớ

`td02-preflight.pglite.cjs` kiểm migration thực tế với bảy bộ dữ liệu cũ, gồm hold hết hạn có/không có biên nhận, thiếu thời điểm, số điện thoại sai và đơn còn hiệu lực. Các ca chạy trên PGlite trong bộ nhớ, không kết nối Supabase; file này được chạy riêng, không nằm trong lệnh test JavaScript mặc định.

Từ gốc repo, cài PGlite **vào thư mục tạm riêng**, không thay package.json/lockfile của dự án, rồi chạy:

```powershell
npm.cmd install --no-save --package-lock=false --prefix tmp/td02-pglite @electric-sql/pglite@0.5.15
$env:NODE_PATH = Join-Path (Get-Location).Path 'tmp/td02-pglite/node_modules'
node --test tests/manual/td02-preflight.pglite.cjs
```

Sau khi áp cả ba migration trong môi trường giả lập, test kiểm trigger dọn đúng hold và hạn mức vẫn chặn nếu thực sự đã có ba đơn mở. Test không xác nhận JWT/RLS hoặc dữ liệu của CSDL thật, cũng không kiểm giao dịch đồng thời trên nhiều kết nối.

## Kiểm migration lưu phí nhận/trả phòng (#124)

Sau khi cài PGlite và đặt `NODE_PATH` như trên, chạy từ gốc repo:

```powershell
$env:NODE_OPTIONS='--require=./tests/support/td02-offline.cjs'
node --test tests/manual/staff-booking-settlement.pglite.cjs
```

Hai ca dùng PostgreSQL trong bộ nhớ để kiểm quyền ghi đường dẫn ảnh và phí khi nhận/trả phòng, rồi kiểm chạy lại migration trên bảng đã có một phần cột và dữ liệu. Ca phân quyền dùng các vai trò PostgreSQL và JWT giả lập để xác nhận khách vẫn tạo được đơn, khách bị chặn ghi cột quyết toán và nhân viên lưu được cả nhận lẫn trả phòng. Nghiệm thu Supabase kiểm thử vẫn cần xác nhận chính sách truy cập và bucket Storage.
