# ADR-0001 — Dùng chung chính sách vòng đời đơn đặt phòng

**Ngày:** 2026-10-29

**Trạng thái:** chấp nhận

## Bối cảnh

Luật giữ phòng, hoàn cọc và no-show trong README, đặc tả, UI và domain đang khác nhau. Người điều khiển đã chốt lại nghiệp vụ; cần tránh các tầng tính khác nhau ở đúng mốc 72h, 24h, 14:00 và 18:00.

## Các phương án đã cân nhắc

| Phương án | Được | Mất |
|---|---|---|
| A. Tiếp tục tính độc lập ở mỗi màn hình/service | Ít thay đổi kết nối hiện có | Dễ lệch mốc thời gian và tỷ lệ hoàn |
| B. Hàm TypeScript thuần dùng chung cho domain/app/UI; CSDL kiểm tra tại lúc ghi | Không thêm thư viện, kiểm thử không cần CSDL, dùng cùng luật cho UI và app | SQL vẫn cần đối chiếu với hàm thuần; chưa thay thế được kiểm thử PostgreSQL |

## Quyết định

Chọn B: đặt hàm thuần trong src/domain/chinh-sach-dat-phong.ts, không phụ thuộc UI/infra. Domain service và UI sử dụng lại hàm tính hoàn và mốc chính sách. DatPhongUseCase điều phối chuyển trạng thái; repository cập nhật kèm trạng thái kỳ vọng để tránh ghi đè sự kiện khác. Trigger CSDL kiểm tra giao lịch trong transaction và mốc hủy tại thời điểm ghi.

## Hệ quả

- Cập nhật nghiệp vụ phải đối chiếu docs/chinh-sach-dat-phong.md, state.mmd, sequence và test mốc biên.
- Không dùng cache để giả lập ghi CSDL thành công khi thao tác bị từ chối.
- Giữ UI VNPAY ở dạng mô phỏng; webhook thật phải xác thực phía server. Cần scheduler bên ngoài gọi điểm vào src/infra/xuLyDonQuaHan.js sau khi build và áp dụng SQL.
- UI radio chọn một quyền lợi do người điều khiển bổ sung; trường benefit và điểm nối prop đã sẵn sàng.
- Nếu đổi sang backend API thống nhất, chuyển UI sang gọi API và giữ các hàm thuần làm luật phía server.
