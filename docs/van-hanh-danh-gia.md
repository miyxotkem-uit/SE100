# Vận hành luồng đánh giá

Liên hệ N02-B để nhận cấu hình `.env.local` của giao diện; không đưa khóa bí mật vào biến `VITE_` hoặc commit tệp cấu hình.

1. N02-B xem và tự chạy `src/infra/migrations/20261106_reviews.sql` (nếu chưa áp dụng), sau đó `src/infra/migrations/20261107_review_rpc.sql` trên dự án Supabase đang dùng. Agent không chạy SQL trên dữ liệu thật.
2. Chạy `npm run build`, `npm --prefix src/ui run build`. Với trang đánh giá riêng, đặt `VITE_MAIN_SITE_URL` là URL website chính rồi chạy `npm --prefix src/ui run build:reviews`.
3. Đăng nhập nhân viên, chọn một đơn kiểm thử `da_tra_phong` có `room_id`, bấm **Tạo lời mời đánh giá**. Màn này chỉ xem trước lời mời, chưa gửi email thật. Mở liên kết, gửi 1–5 sao cùng bình luận, tải lại để kiểm tra trạng thái đã gửi.
4. Mở trang chủ và kết quả tìm phòng: phòng chính của đơn phải hiện điểm và nhận xét vừa lưu. Gửi lại cùng liên kết phải báo đã đánh giá. Cấp lời mời mới trước khi gửi sẽ làm liên kết cũ hết hiệu lực.

Điểm và nhận xét công khai được đọc qua RPC; bảng `reviews` không cho tài khoản công khai ghi hoặc đọc trực tiếp. Đánh giá đơn nhiều phòng chỉ hiển thị ở `bookings.room_id`.
