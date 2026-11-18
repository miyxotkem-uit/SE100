-- #124: cổng nhân viên cần lưu kết quả nhận/trả phòng trên public.bookings.
-- Người phụ trách CSDL áp dụng sau khi PR được review.
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS identity_path TEXT,
  ADD COLUMN IF NOT EXISTS early_checkin_fee NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS late_checkout_fee NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS additional_paid NUMERIC NOT NULL DEFAULT 0;
