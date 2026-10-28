-- Chạy thủ công trong SQL Editor của đúng dự án Supabase sau khi review.
-- Lưu phụ thu phát sinh khi nhân viên quyết toán check-out.
ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS additional_fee NUMERIC NOT NULL DEFAULT 0;
