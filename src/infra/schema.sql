-- ===================================================
-- SE100 HOMESTAY: SCHEMA KHỞI TẠO BẢNG TRÊN SUPABASE (9 PHÒNG)
-- Dán toàn bộ vào SQL Editor trên Supabase Dashboard rồi bấm RUN
-- ===================================================

-- 1. BẢNG PHÒNG (rooms)
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT,
  description TEXT,
  price NUMERIC NOT NULL,
  price_min NUMERIC,
  price_max NUMERIC,
  standard_guests INT DEFAULT 2,
  max_guests INT DEFAULT 3,
  amenities TEXT[] DEFAULT '{}',
  image TEXT,
  photos TEXT[] DEFAULT '{}',
  area TEXT,
  bed TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. NẠP ĐẦY ĐỦ 9 PHÒNG HOMESTAY (Nook 1 đến Nook 9) KHỚP GIAO DIỆN FRONTEND
INSERT INTO rooms (id, name, type, description, price, price_min, price_max, standard_guests, max_guests, amenities, image, photos, area, bed)
VALUES 
  (
    'nook1', 
    'Nook 1 - Vườn Yên', 
    'Tiêu chuẩn 2 · Tối đa 3 khách', 
    'Một góc vườn yên bình, cửa kính lớn nhìn ra vườn hoa nhỏ', 
    1200000, 1200000, 1500000, 2, 3, 
    ARRAY['WiFi', 'Điều hòa', 'Bếp', 'Ban công', 'Nước nóng'],
    'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80', 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80'],
    '42 m²', '1 giường đôi Queen'
  ),
  (
    'nook2', 
    'Nook 2 - Nắng Mai', 
    'Tiêu chuẩn 2 · Tối đa 3 khách', 
    'Đón nắng qua ô cửa gỗ mộc, không gian ấm cúng và thoáng đãng', 
    1400000, 1400000, 1800000, 2, 3, 
    ARRAY['WiFi', 'Điều hòa', 'Bếp', 'Ban công', 'Bồn tắm'],
    'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80', 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80'],
    '38 m²', '1 giường đôi Queen'
  ),
  (
    'nook3', 
    'Nook 3 - Gió Chiều', 
    'Phòng Đôi Ban Công · Tối đa 2 khách', 
    'Ban công thoáng gió nhìn ra rặng thông, thích hợp cho cặp đôi', 
    1100000, 1100000, 1300000, 2, 2, 
    ARRAY['WiFi', 'Điều hòa', 'Ban công', 'Máy sấy', 'Nước nóng'],
    'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80'],
    '32 m²', '1 giường đôi Queen'
  ),
  (
    'nook4', 
    'Nook 4 - Áp Mái', 
    'Studio Áp Mái · Tối đa 2 khách', 
    'Phòng áp mái lãng mạn với cửa sổ trời ngắm sao đêm', 
    1300000, 1300000, 1600000, 2, 2, 
    ARRAY['WiFi', 'Điều hòa', 'Bếp mini', 'Cửa sổ trời', 'Nước nóng'],
    'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80'],
    '30 m²', '1 giường đôi Queen'
  ),
  (
    'nook5', 
    'Nook 5 - Gia Đình', 
    'Phòng Gia Đình · Tối đa 4 khách', 
    'Không gian rộng rãi cho gia đình nhỏ hoặc nhóm bạn 4 người', 
    1900000, 1900000, 2400000, 4, 4, 
    ARRAY['WiFi', 'Điều hòa', 'Bếp đầy đủ', 'Ban công lớn', 'Sofa', 'Tủ lạnh'],
    'https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80'],
    '56 m²', '2 giường đôi Queen'
  ),
  (
    'nook6', 
    'Nook 6 - Mộc Trầm', 
    'Phòng Deluxe · Tối đa 2 khách', 
    'Thiết kế nội thất gỗ tự nhiên mộc mạc, yên tĩnh thư giãn', 
    1350000, 1350000, 1600000, 2, 2, 
    ARRAY['WiFi', 'Điều hòa', 'Bàn làm việc', 'Ban công', 'Máy pha cà phê'],
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'],
    '36 m²', '1 giường đôi King'
  ),
  (
    'nook7', 
    'Nook 7 - Cỏ May', 
    'Phòng Twin 2 Giường · Tối đa 2 khách', 
    'Trang bị 2 giường đơn êm ái, phù hợp cho đôi bạn đi du lịch cùng nhau', 
    1050000, 1050000, 1250000, 2, 2, 
    ARRAY['WiFi', 'Điều hòa', 'Tủ lạnh mini', 'Nước nóng'],
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'],
    '30 m²', '2 giường đơn 1m2'
  ),
  (
    'nook8', 
    'Nook 8 - Vườn Trà', 
    'Phòng Tiêu Chuẩn · Tối đa 3 khách', 
    'Lối đi riêng hướng ra đồi xanh, hiên thưởng trà thoáng mát', 
    1250000, 1250000, 1500000, 2, 3, 
    ARRAY['WiFi', 'Điều hòa', 'Hiên thưởng trà', 'Bếp mini'],
    'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80'],
    '40 m²', '1 giường Queen + 1 sofa bed'
  ),
  (
    'nook9', 
    'Nook 9 - Panorama Penthouse', 
    'Phòng Cao Cấp · Tối đa 4 khách', 
    'Tầm nhìn 360 độ toàn cảnh thung lũng, ban công rộng và bồn tắm thư giãn', 
    2200000, 2200000, 2800000, 2, 4, 
    ARRAY['WiFi', 'Điều hòa', 'Bồn tắm view núi', 'Bếp cao cấp', 'Ban công Panorama'],
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
    ARRAY['https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80'],
    '68 m²', '2 giường King lớn'
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  type = EXCLUDED.type,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  price_min = EXCLUDED.price_min,
  price_max = EXCLUDED.price_max,
  standard_guests = EXCLUDED.standard_guests,
  max_guests = EXCLUDED.max_guests,
  amenities = EXCLUDED.amenities,
  image = EXCLUDED.image,
  photos = EXCLUDED.photos,
  area = EXCLUDED.area,
  bed = EXCLUDED.bed;

-- 3. BẢNG ĐƠN ĐẶT PHÒNG (bookings)
CREATE TABLE IF NOT EXISTS bookings (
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
  actual_check_in TIMESTAMPTZ,
  actual_check_out TIMESTAMPTZ,
  guests_count INT DEFAULT 2,
  room_price NUMERIC DEFAULT 0,
  nights INT DEFAULT 1,
  total_price NUMERIC DEFAULT 0,
  payment_method TEXT DEFAULT 'vnpay',
  receipt_url TEXT,
  status TEXT DEFAULT 'da_dat',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  deposit_paid NUMERIC DEFAULT 0,
  deposit_percent INT,
  benefit TEXT,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  refund_amount NUMERIC DEFAULT 0,
  refund_deduction NUMERIC DEFAULT 0,
  refund_bank TEXT,
  refund_account_number TEXT,
  refund_account_holder TEXT,
  refund_status TEXT DEFAULT 'chua_yeu_cau',
  refund_received_at TIMESTAMPTZ,
  refund_completed_at TIMESTAMPTZ,
  refund_transaction_code TEXT
);

-- 4. BẢO MẬT ROW LEVEL SECURITY (RLS)
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phép đọc danh sách phòng" ON rooms;
CREATE POLICY "Cho phép đọc danh sách phòng" ON rooms FOR SELECT USING (true);

DROP POLICY IF EXISTS "Cho phép đọc đặt phòng" ON bookings;
CREATE POLICY "Cho phép đọc đặt phòng" ON bookings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Cho phép tạo đặt phòng" ON bookings;
CREATE POLICY "Cho phép tạo đặt phòng" ON bookings FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phép cập nhật đặt phòng" ON bookings;
CREATE POLICY "Cho phép cập nhật đặt phòng" ON bookings FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phép hủy/xóa đặt phòng" ON bookings;
CREATE POLICY "Cho phép hủy/xóa đặt phòng" ON bookings FOR DELETE USING (true);

-- ===================================================
-- NÂNG CẤP CƠ SỞ DỮ LIỆU HIỆN CÓ (CHẠY TRÊN SUPABASE SQL EDITOR NẾU ĐÃ CÓ BẢNG):
-- ===================================================
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS actual_check_in TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS actual_check_out TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS room_ids TEXT[] DEFAULT '{}';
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

-- Chính sách 29/10/2026: không suy đoán tỷ lệ cho đơn lịch sử.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_percent INT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS benefit TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE bookings ALTER COLUMN status SET DEFAULT 'cho_thanh_toan';

-- Kiểm tra và ghi cùng transaction; khóa các phòng theo thứ tự để chống trùng lịch.
CREATE OR REPLACE FUNCTION bao_ve_vong_doi_dat_phong() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
  ids TEXT[];
  dang_chiem BOOLEAN;
  gio_nhan TIMESTAMPTZ;
  so_gio NUMERIC;
  ti_le NUMERIC;
BEGIN
  ids := CASE WHEN cardinality(NEW.room_ids) > 0 THEN NEW.room_ids ELSE ARRAY[NEW.room_id] END;
  gio_nhan := (NEW.check_in + TIME '14:00') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  IF NEW.deposit_percent IS NOT NULL AND NEW.deposit_percent NOT IN (30, 100) THEN
    RAISE EXCEPTION 'Tỷ lệ thanh toán phải là 30 hoặc 100';
  END IF;
  IF NEW.benefit IS NOT NULL AND (NEW.benefit NOT IN ('nhan_som', 'tra_muon') OR NEW.deposit_percent IS DISTINCT FROM 100) THEN
    RAISE EXCEPTION 'Quyền lợi chỉ dành cho khách trả đủ 100%%';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'cho_thanh_toan' AND NEW.status IN ('cho_duyet_coc', 'da_dat')
      AND clock_timestamp() >= OLD.created_at + INTERVAL '15 minutes' THEN
      RAISE EXCEPTION 'Đơn đã hết thời hạn thanh toán';
    END IF;
    IF OLD.status = 'da_nhan_phong' AND NEW.status = 'da_huy' THEN
      RAISE EXCEPTION 'Đã nhận phòng, không được hủy';
    END IF;
    IF OLD.status = 'da_dat' AND NEW.status = 'da_huy' AND clock_timestamp() >= gio_nhan THEN
      RAISE EXCEPTION 'Từ 14:00 ngày nhận không được hủy';
    END IF;
    IF OLD.status IN ('da_huy', 'no_show', 'da_tra_phong') AND NEW.status <> OLD.status THEN
      RAISE EXCEPTION 'Đơn đã kết thúc, không được mở lại';
    END IF;
    IF NEW.status = 'no_show' AND OLD.status <> 'no_show' AND
      (OLD.status NOT IN ('da_dat', 'cho_duyet_coc') OR NEW.deposit_percent IS DISTINCT FROM 30 OR
       clock_timestamp() <= (NEW.check_in + TIME '18:00') AT TIME ZONE 'Asia/Ho_Chi_Minh') THEN
      RAISE EXCEPTION 'Chỉ no-show sau 18:00 cho đơn đã đặt cọc 30%% chưa nhận phòng';
    END IF;
    IF OLD.status IN ('da_dat', 'cho_duyet_coc') AND NEW.status = 'da_huy'
      AND NOT (OLD.status = 'cho_duyet_coc' AND NEW.cancellation_reason = 'Biên nhận không hợp lệ') THEN
      IF clock_timestamp() >= gio_nhan THEN RAISE EXCEPTION 'Đã qua mốc hủy 14:00'; END IF;
      so_gio := EXTRACT(EPOCH FROM (gio_nhan - clock_timestamp())) / 3600;
      ti_le := CASE WHEN so_gio > 72 THEN 1 WHEN so_gio >= 24 THEN 0.5 ELSE 0.3 END;
      NEW.refund_amount := ROUND(OLD.deposit_paid * ti_le);
      NEW.refund_deduction := OLD.deposit_paid - NEW.refund_amount;
    END IF;
  END IF;
  IF NEW.status = 'cho_duyet_coc' AND COALESCE(NEW.receipt_url, '') = '' THEN
    RAISE EXCEPTION 'Chờ duyệt phải có biên nhận';
  END IF;
  IF NEW.status = 'no_show' THEN NEW.refund_amount := 0; END IF;
  dang_chiem := NEW.status IN ('cho_duyet_coc', 'da_dat', 'da_nhan_phong')
    OR (NEW.status = 'cho_thanh_toan' AND NEW.created_at + INTERVAL '15 minutes' > clock_timestamp());
  IF dang_chiem THEN
    PERFORM id FROM rooms WHERE id = ANY(ids) ORDER BY id FOR UPDATE;
    IF EXISTS (SELECT 1 FROM bookings b WHERE b.id <> NEW.id
      AND (b.status IN ('cho_duyet_coc', 'da_dat', 'da_nhan_phong')
        OR (b.status = 'cho_thanh_toan' AND b.created_at + INTERVAL '15 minutes' > clock_timestamp()))
      AND NEW.check_in < b.check_out AND b.check_in < NEW.check_out
      AND ids && CASE WHEN cardinality(b.room_ids) > 0 THEN b.room_ids ELSE ARRAY[b.room_id] END) THEN
      RAISE EXCEPTION 'Phòng đã được đặt hoặc đang giữ trong khoảng ngày này';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS kiem_tra_vong_doi_dat_phong ON bookings;
CREATE TRIGGER kiem_tra_vong_doi_dat_phong BEFORE INSERT OR UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION bao_ve_vong_doi_dat_phong();
