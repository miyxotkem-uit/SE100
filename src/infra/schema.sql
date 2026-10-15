-- ===================================================
-- SE100 HOMESTAY: SCHEMA KHỞI TẠO BẢNG TRÊN SUPABASE
-- Dán toàn bộ vào SQL Editor trên Supabase Dashboard rồi bấm RUN
-- ===================================================

-- 0. Xóa bảng cũ (nếu có) để đặt lại kiểu dữ liệu chính xác (id dạng TEXT thay vì UUID)
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS rooms CASCADE;

-- 1. BẢNG PHÒNG (rooms)
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT,
  description TEXT,
  price NUMERIC NOT NULL,
  max_guests INT DEFAULT 3,
  amenities TEXT[] DEFAULT '{}',
  image TEXT,
  photos TEXT[] DEFAULT '{}',
  area TEXT,
  bed TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Nạp 2 phòng mẫu khớp chính xác giao diện Frontend
INSERT INTO rooms (id, name, type, description, price, max_guests, amenities, image, photos, area, bed)
VALUES 
  (
    'nook1', 
    'Nook1', 
    'Tiêu chuẩn 2 · Tối đa 3 khách', 
    'Một góc vườn yên bình', 
    1200000, 
    3, 
    ARRAY['WiFi', 'Điều hòa', 'Bếp', 'Ban công'],
    'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80',
    ARRAY[
      'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80'
    ],
    '42 m²', 
    '1 giường đôi Queen'
  ),
  (
    'nook2', 
    'Nook2', 
    'Tiêu chuẩn 2 · Tối đa 3 khách', 
    'Đón nắng qua ô cửa', 
    1400000, 
    3, 
    ARRAY['WiFi', 'Điều hòa', 'Bếp', 'Ban công'],
    'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80',
    ARRAY[
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'
    ],
    '38 m²', 
    '1 giường đôi Queen'
  );

-- 2. BẢNG ĐƠN ĐẶT PHÒNG (bookings)
CREATE TABLE bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_code TEXT,
  room_id TEXT REFERENCES rooms(id),
  room_ids TEXT[] DEFAULT '{}',
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  guest_note TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests_count INT DEFAULT 2,
  room_price NUMERIC DEFAULT 0,
  nights INT DEFAULT 1,
  total_price NUMERIC DEFAULT 0,
  payment_method TEXT DEFAULT 'vnpay',
  receipt_url TEXT,
  status TEXT DEFAULT 'da_dat',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. CẤU HÌNH BẢO MẬT ROW LEVEL SECURITY (RLS)
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cho phép đọc danh sách phòng" ON rooms FOR SELECT USING (true);
CREATE POLICY "Cho phép đọc đặt phòng" ON bookings FOR SELECT USING (true);
CREATE POLICY "Cho phép tạo đặt phòng" ON bookings FOR INSERT WITH CHECK (true);
CREATE POLICY "Cho phép cập nhật đặt phòng" ON bookings FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Cho phép hủy/xóa đặt phòng" ON bookings FOR DELETE USING (true);

-- 4. BỔ SUNG CỘT & CẬP NHẬT QUYỀN CHO MÀN HÌNH HỦY PHÒNG & HOÀN CỌC
-- Dán và chạy đoạn này trên Supabase SQL Editor nếu bảng bookings đã tồn tại
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_paid NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_amount NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_deduction NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_bank TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_account_number TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_account_holder TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_status TEXT DEFAULT 'chua_yeu_cau';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_received_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_completed_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_transaction_code TEXT;

-- Cập nhật quyền cập nhật dữ liệu (Row Level Security) cho phép sửa đơn đặt phòng
DROP POLICY IF EXISTS "Cho phép cập nhật đặt phòng" ON bookings;
CREATE POLICY "Cho phép cập nhật đặt phòng" ON bookings FOR UPDATE USING (true) WITH CHECK (true);


