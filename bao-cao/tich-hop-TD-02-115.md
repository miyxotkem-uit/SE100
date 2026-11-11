# Tích hợp TD-02 đợt 1 — Hạng mục #115

Phụ trách: N02-A. Ngày: 2026-11-09 (UTC+07:00). Công cụ: Codex.

**Cập nhật 10/11/2026:** hạng mục chính xử lý và nghiệm thu phiếu là #82 theo ADR-0002. Các tiêu chí tích hợp từ #115 được hợp nhất vào #82; các đoạn dưới phản ánh trạng thái lịch sử tại thời điểm kiểm ngày 09/11, không phải hướng dẫn hiện hành để đóng Issue hoặc lập PR.

## Phạm vi và trạng thái

Thực hiện đến bước 3 theo yêu cầu người điều khiển: chuẩn bị Issue, ghép main vào nhánh riêng, hoàn thiện tích hợp và kiểm tra. Chưa tạo PR, chưa push nhánh, chưa merge vào main và chưa đóng Issue.

- Issue #115 đã có trên GitHub, trạng thái mở; bổ sung `hang-muc` cùng `phieu-thay-doi`, milestone `Gói 5` và mã phụ trách N02-A trong nội dung. Không tạo Issue trùng. Yêu cầu gốc là #82, các Issue tầng là #91/#97/#98; #102 theo dõi nghiệm thu toàn Gói 5.
- Nhánh làm việc `ph4-ghep-TD-02` ở worktree riêng. Đầu nhánh trước ghép `8a1b4b8`, main nhập vào `57979b9`; không đổi nhánh đang mở ở worktree UI.
- Kế thừa các PR #92, #100, #101 đã vào nhánh ghép.

## Thay đổi tích hợp

- Giải conflict `src/ui/.env.example`: dùng chung Supabase cho khách/quản lý và RPC đánh giá, giữ `VITE_MAIN_SITE_URL`/`VITE_REVIEW_SITE_URL` cho website đánh giá riêng.
- Giải conflict `src/ui/package-lock.json`: giữ đầy đủ bộ version/resolved/integrity `tough-cookie` 6.1.0 từ nhánh TD-02. Cài sạch thành công cả dependency gốc và UI bằng `npm ci` theo lockfile, không dùng junction dependency của lần kiểm cũ.
- `DatPhongUseCase` nhận `adminOverrideCode`; hợp đồng repository có `demDonMoTheoSoDienThoai`. Sau khi kiểm dữ liệu/lịch, Use Case chuẩn hóa SĐT, đọc số đơn mở, gọi luật `kiemTraTaoDonTheoHanMuc` và chuyển mã đã trim khi cần vào bản ghi lưu. Lỗi đọc/ghi được trả về, không giả định số đếm bằng 0 hoặc tạo thành công. CSDL vẫn khóa/đếm lại/xác minh/tiêu mã để bảo vệ cạnh tranh và các đường REST/tạo mẫu.
- Thêm 14 ca ngoài `tests/luat/`: kiểm từ chối trước lưu, chuyển mã, chuẩn hóa số, lỗi đọc/ghi, số đếm sai; ba ca đi hết Use Case/Domain/repository thật với query API bộ nhớ. Bộ đôi query không được coi là đã kiểm trigger.
- Test UI #98 kế thừa đã được bổ sung mock cho riêng RPC đọc `review_list` bằng POST của luồng đánh giá trên main. Không thay assert về số lần tạo đơn, không nới điều kiện đạt. Lần đầu 8 ca hỏng do mock đếm RPC đọc là ghi; sau khi sửa mock, các ca đó đạt.
- Cập nhật class, sequence đặt phòng, đặc tả UC-01, luồng lỗi, mô hình lớp và kết quả thực tế ADR-0002. Sửa dấu chấm phẩy gây lỗi cú pháp Mermaid trong sequence đặt phòng/đánh giá. Tài liệu dữ liệu giữ cả đánh giá và TD-02, ghi đủ thứ tự ba migration và bỏ nhận định chưa có bằng chứng rằng schema đã chứa trigger bảo vệ toàn bộ vòng đời/trùng phòng.
- Không sửa `tests/luat/`, `.github/`, `scripts/`, `THANH-VIEN.md` hoặc phiếu gốc. Không ghi Supabase thật.

## Kết quả kiểm cuối

| Kiểm | Kết quả |
|---|---|
| Cài sạch dependency gốc/UI theo lockfile | Đạt cả hai |
| TypeScript build | Đạt |
| Tất cả tệp test JavaScript trong tests/luat và tests/khac | 389 tests, 389 pass, 0 fail, 0 skipped |
| Tất cả test Python trong tests/ | 2 passed |
| SQL ba migration TD-02 bằng PostgreSQL WASM bộ nhớ | 11 tests, 11 pass, 0 fail, 0 skipped |
| Vite build website chính | Đạt |
| Vite build website đánh giá riêng | Đạt, có VITE_MAIN_SITE_URL |
| M3 | 8/8 đạt |
| Mermaid parse class, seq-dat-phong, seq-danh-gia | Cả ba đạt với parser thật |
| git diff --check, marker conflict, danh sách tệp chưa giải conflict | Đạt, không còn conflict |

Lệnh kiểm ứng dụng từ gốc repo:

```powershell
npm.cmd ci --no-audit --no-fund
npm.cmd --prefix src/ui ci --no-audit --no-fund
npm.cmd run build
node --experimental-strip-types --require ./tests/support/td02-offline.cjs --test tests/luat/*.test.js tests/khac/*.test.js tests/khac/*.test.cjs
npm.cmd --prefix src/ui run build
$env:VITE_MAIN_SITE_URL='https://homestay-se100.pages.dev/'
npm.cmd --prefix src/ui run build:reviews
python -B scripts/kiem_moc.py M3
python -m pytest tests -v
git diff --check
```

Máy hiện tại dùng Python 3.13.3 đi kèm pgAdmin do alias Python mặc định không chạy được. Pytest cài riêng dưới `.tools/pytest` trong workspace; Python nhúng bỏ qua PYTHONPATH nên lần chạy dùng `sys.path.insert` trước `pytest.main(['tests', '-v'])`. Không sửa cài đặt Python hệ thống. Hai test Python là ví dụ cũ của kho, không phải bằng chứng thêm cho TD-02.

Kiểm SQL bổ sung bằng `node --test D:/UIT/SE100/.audit-goi5-20261109/td02-sql.test.cjs`, chạy với cwd của worktree này để đọc ba migration hiện tại. Đây là bộ kiểm ngoài repo đã có trong workspace, phụ thuộc PGlite cài ở thư mục kiểm PR #100. Kiểm Mermaid dùng `td02-pr-ghep/kiem-mermaid.mjs` và thư viện có sẵn ở `.tools/mermaid-goi5`; không thêm dependency này vào dự án. Log JavaScript cuối lưu ngoài repo tại `td02-pr-ghep/tests-ghep.log`.

Vite có cảnh báo bundle chính lớn hơn 500 kB; các test Vite chạy song song có cảnh báo cổng WebSocket 24678 đang dùng. Các tiến trình kiểm tương ứng vẫn trả mã 0, không có ca bị bỏ qua.

## Giới hạn và phần tiếp theo

Chưa có review độc lập, nghiệm thu trình duyệt thật, JWT/RLS Supabase thật, kiểm toàn bộ schema/migrations cùng nhau hoặc cạnh tranh từ nhiều kết nối PostgreSQL. 11 ca SQL dùng bảng tối thiểu/JWT giả lập; không suy rằng đã đạt các điều kiện thực tế đó. Chưa xác minh migration `20261108_td02_kiem_chuoi_trang.sql` đã được người phụ trách áp lên dự án thật.

Hiện hành: PR #116 từ `ph4-ghep-TD-02` vào main ghi một dòng `Đóng #82`, có `log-tac-tu/PR-116.md` và truy vết ADR-0002. Sau review/CI và người merge, nghiệm thu từng tiêu chí của #82 trên main rồi mới kết luận phiếu hoàn tất.
