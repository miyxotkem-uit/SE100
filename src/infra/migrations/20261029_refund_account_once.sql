-- N02-B xem và tự áp dụng trên dự án Supabase thật sau khi review.
-- Chặn ghi lại tài khoản nhận hoàn của một booking, kể cả ghi cùng giá trị.
-- Migration dùng các cột đã có trong public.bookings; không thêm cột.

CREATE OR REPLACE FUNCTION public.guard_refund_account_once()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  legacy_meta jsonb := '{}'::jsonb;
BEGIN
  IF OLD.guest_note LIKE '%[CANCEL_META]:%' THEN
    BEGIN
      legacy_meta := split_part(OLD.guest_note, '[CANCEL_META]:', 2)::jsonb;
    EXCEPTION WHEN invalid_text_representation THEN
      legacy_meta := '{}'::jsonb;
    END;
  END IF;

  IF OLD.refund_received_at IS NOT NULL
     OR NULLIF(BTRIM(OLD.refund_bank), '') IS NOT NULL
     OR NULLIF(BTRIM(OLD.refund_account_number), '') IS NOT NULL
     OR NULLIF(BTRIM(OLD.refund_account_holder), '') IS NOT NULL
     OR OLD.refund_status IN ('da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan', 'da_hoan_tien')
     OR NULLIF(BTRIM(legacy_meta->>'bank'), '') IS NOT NULL
     OR NULLIF(BTRIM(legacy_meta->>'accountNumber'), '') IS NOT NULL
     OR NULLIF(BTRIM(legacy_meta->>'accountHolder'), '') IS NOT NULL
     OR NULLIF(BTRIM(legacy_meta->>'receivedAt'), '') IS NOT NULL
     OR (legacy_meta->>'refundStatus') IN ('da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan', 'da_hoan_tien')
  THEN
    RAISE EXCEPTION 'Tài khoản nhận hoàn đã được tiếp nhận; không thể ghi đè' USING ERRCODE = 'P0001';
  END IF;

  IF OLD.status IS DISTINCT FROM 'da_huy'
     OR NEW.status IS DISTINCT FROM 'da_huy'
     OR COALESCE(OLD.refund_amount, 0) <= 0
     OR COALESCE(NEW.refund_amount, 0) <= 0
     OR OLD.refund_status IS NULL
     OR OLD.refund_status NOT IN ('chua_yeu_cau', 'cho_cap_nhat_tai_khoan')
  THEN
    RAISE EXCEPTION 'Đơn không đủ điều kiện tiếp nhận tài khoản hoàn tiền' USING ERRCODE = 'P0001';
  END IF;

  IF NULLIF(BTRIM(NEW.refund_bank), '') IS NULL
     OR NEW.refund_account_number IS NULL
     OR NEW.refund_account_number !~ '^[0-9]{6,20}$'
     OR NULLIF(BTRIM(NEW.refund_account_holder), '') IS NULL
  THEN
    RAISE EXCEPTION 'Thông tin tài khoản nhận hoàn không hợp lệ' USING ERRCODE = 'P0001';
  END IF;

  NEW.refund_status := 'da_tiep_nhan_tai_khoan';
  NEW.refund_received_at := clock_timestamp();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_refund_account_once ON public.bookings;
CREATE TRIGGER guard_refund_account_once
BEFORE UPDATE OF refund_bank, refund_account_number, refund_account_holder, refund_received_at
ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.guard_refund_account_once();
