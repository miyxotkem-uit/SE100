-- Áp sau 20261028_booking_additional_fee.sql và 20261118_staff_booking_settlement.sql.
-- RLS của bookings còn cho khách ghi đơn, nên chặn riêng các cột do lễ tân ghi.
BEGIN;

CREATE OR REPLACE FUNCTION public.guard_staff_booking_settlement()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  settlement_changed boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    settlement_changed := NEW.identity_path IS NOT NULL
      OR NEW.early_checkin_fee IS DISTINCT FROM 0
      OR NEW.late_checkout_fee IS DISTINCT FROM 0
      OR NEW.additional_fee IS DISTINCT FROM 0
      OR NEW.additional_paid IS DISTINCT FROM 0;
  ELSE
    settlement_changed := NEW.identity_path IS DISTINCT FROM OLD.identity_path
      OR NEW.early_checkin_fee IS DISTINCT FROM OLD.early_checkin_fee
      OR NEW.late_checkout_fee IS DISTINCT FROM OLD.late_checkout_fee
      OR NEW.additional_fee IS DISTINCT FROM OLD.additional_fee
      OR NEW.additional_paid IS DISTINCT FROM OLD.additional_paid;
  END IF;

  IF settlement_changed
    AND current_user NOT IN ('postgres', 'service_role')
    AND NOT (
      current_user = 'authenticated'
      AND coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') IN ('staff', 'manager')
    ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501',
      MESSAGE = 'Chỉ nhân viên hoặc quản lý được ghi dữ liệu quyết toán nhận/trả phòng';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_staff_booking_settlement ON public.bookings;
CREATE TRIGGER guard_staff_booking_settlement
  BEFORE INSERT OR UPDATE OF identity_path, early_checkin_fee, late_checkout_fee, additional_fee, additional_paid
  ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_staff_booking_settlement();

COMMIT;
