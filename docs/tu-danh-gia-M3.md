# Tự đánh giá cohesion / coupling — Gói 4

Phạm vi: 13 thành phần trong `diagrams/class.mmd`. Sơ đồ gồm lớp nghiệp vụ, use case, interface, repository, giao diện và dịch vụ ngoài; `Supabase` không phải lớp do nhóm viết.

| Lớp | Trách nhiệm (một câu) | Phụ thuộc vào | Lớp nào phụ thuộc vào nó | Tự chấm |
|---|---|---|---|---|
| `LuatDatPhongModule` | Đăng ký provider luật trong NestJS. | `LuatDatPhongService` và các service đăng ký | Module bên ngoài | ✅ một trách nhiệm |
| `LuatDatPhongService` | Kiểm ngày, sức chứa, giữ/trùng lịch và tính tiền. | `chinh-sach-dat-phong.ts` | `DatPhongUseCase`, module | ⚠️ nhiều nhóm luật đặt |
| `DatPhongUseCase` | Điều phối tìm, tạo đơn, thanh toán và duyệt cọc. | `LuatDatPhongService`, hai interface repository | Bên gọi use case | ❌ nhiều luồng |
| `IPhongRepository` | Định nghĩa hợp đồng đọc phòng. | Không phụ thuộc CSDL | `DatPhongUseCase`, `PhongRepository` | ✅ một trách nhiệm |
| `IDatPhongRepository` | Định nghĩa hợp đồng đọc và ghi đơn. | Không phụ thuộc CSDL | `DatPhongUseCase`, `DatPhongRepository` | ⚠️ đọc và ghi |
| `PhongRepository` | Đọc phòng từ `rooms`. | `Supabase` | `DatPhongUseCase` qua interface | ✅ một trách nhiệm |
| `DatPhongRepository` | Đọc, tạo, cập nhật và xóa `bookings`. | `Supabase` | `DatPhongUseCase` qua interface | ⚠️ nhiều thao tác cùng dữ liệu |
| `LuatHuyPhongService` | Kiểm hủy, tính hoàn và kiểm tài khoản hoàn. | `chinh-sach-dat-phong.ts` | `HuyPhongUseCase` | ⚠️ hủy và hoàn |
| `HuyPhongUseCase` | Điều phối tra cứu, hủy và nhận/hoàn tiền. | `LuatHuyPhongService`, `IHuyPhongRepository` | Bên gọi use case | ❌ nhiều bước |
| `IHuyPhongRepository` | Định nghĩa hợp đồng đọc/ghi dữ liệu hủy. | Không phụ thuộc CSDL | `HuyPhongUseCase`, `HuyPhongRepository` | ⚠️ đọc và ghi |
| `HuyPhongRepository` | Đọc và cập nhật dữ liệu hủy/hoàn trong `bookings`. | `Supabase` | `HuyPhongUseCase` qua interface | ⚠️ đọc và ghi |
| `CancellationPage` | Hiển thị luồng hủy và gửi dữ liệu từ trình duyệt. | `Supabase` trực tiếp, chính sách hủy | `App.jsx` | ❌ UI và dữ liệu |
| `Supabase` | Cung cấp CSDL bên ngoài. | Dịch vụ ngoài | Ba repository, `CancellationPage`; mã `App.jsx` cũng gọi trực tiếp | Ngoài phạm vi chấm |

## Ba câu

**Lớp nào đang gánh nhiều trách nhiệm nhất?** `DatPhongUseCase` vừa tìm phòng/kiểm lịch, vừa tạo đơn/xử lý thanh toán và duyệt cọc. Các nhóm phương thức thay đổi vì lý do khác nhau. Nên tách điều phối tìm phòng khỏi đặt và thanh toán khi sửa luồng này, giữ hợp đồng repository ổn định; hiện chưa tách.

**Nếu đổi cơ sở dữ liệu, phải sửa những lớp nào?** Trong luồng đặt/hủy có ít nhất **5 thành phần truy cập lưu trữ trực tiếp**: `PhongRepository`, `DatPhongRepository`, `HuyPhongRepository`, `CancellationPage` và `App.jsx` (ngoài sơ đồ lớp). Ba repository là chỗ đổi adapter; hai UI là coupling cao vì gọi REST Supabase trực tiếp. Nút `Supabase` trên sơ đồ cũng phải cập nhật. Đổi CSDL toàn hệ thống còn chạm adapter/repository nhân viên và quản lý. Use case và interface có thể giữ nếu hợp đồng dữ liệu không đổi.

**Nếu khách hàng đổi một luật nghiệp vụ, phải sửa những lớp nào?** Chọn **BR-03**, mức phụ thu khách vượt chuẩn. Trong sơ đồ, **1 lớp** cần sửa là `LuatDatPhongService`. Mã hiện còn tính giá ở `src/ui/guest-pricing.js` và dùng kết quả trong `src/ui/App.jsx`, nên có thể phải sửa thêm **2 module UI**, tổng **3 thành phần**. `PhongRepository`, `DatPhongRepository`, `HuyPhongRepository` không cần sửa nếu dữ liệu đầu vào/đầu ra giữ nguyên. Đây là chỗ chính sách giá rò sang UI, cần thống nhất nguồn luật trước khi đổi.
