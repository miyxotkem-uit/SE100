-- #221: quản lý xác nhận đã chuyển tiền hoàn cho đơn khách hủy (da_huy).
-- Áp sau 20261128_booking_undo.sql (cần confirm_booking_undo_refund để trigger nhận diện chủ RPC).
-- Agent không áp dụng SQL; người phụ trách xem lại rồi chạy trên Supabase thử trước.
begin;

create or replace function public.confirm_booking_cancel_refund(
  p_booking_id uuid, p_transaction_code text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_booking public.bookings%rowtype;
  v_transaction text := regexp_replace(coalesce(p_transaction_code, ''), '^\s+|\s+$', '', 'g');
  v_completed_at timestamptz;
begin
  if auth.uid() is null or (select auth.jwt()->'app_metadata'->>'role') is distinct from 'manager' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if v_transaction = '' then
    raise exception using errcode = '22023', message = 'INVALID_REFUND';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'BOOKING_NOT_FOUND';
  end if;
  if v_booking.status is distinct from 'da_huy' then
    raise exception using errcode = 'PT409', message = 'INVALID_REFUND_STATUS';
  end if;
  if v_booking.refund_status in ('da_hoan_tien', 'refunded')
    or nullif(btrim(v_booking.refund_transaction_code), '') is not null then
    raise exception using errcode = 'PT409', message = 'REFUND_ALREADY_COMPLETED';
  end if;
  if coalesce(v_booking.refund_amount, 0) <= 0 then
    raise exception using errcode = 'PT409', message = 'NO_REFUND_AMOUNT';
  end if;
  -- 'da_nhan_tai_khoan' là giá trị cũ, guard_refund_account_once cũng coi là đã tiếp nhận tài khoản.
  if coalesce(v_booking.refund_status, '') not in ('da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan') then
    raise exception using errcode = 'PT409', message = 'REFUND_ACCOUNT_NOT_RECEIVED';
  end if;

  v_completed_at := clock_timestamp();
  update public.bookings set refund_status = 'da_hoan_tien',
    refund_completed_at = v_completed_at, refund_transaction_code = v_transaction
  where id = p_booking_id;
  return jsonb_build_object('booking_id', p_booking_id, 'refund_status', 'da_hoan_tien',
    'refund_completed_at', v_completed_at, 'refund_transaction_code', v_transaction,
    'refund_amount', v_booking.refund_amount);
end;
$$;

revoke all on function public.confirm_booking_cancel_refund(uuid, text)
from public, anon, authenticated;
grant execute on function public.confirm_booking_cancel_refund(uuid, text) to authenticated;

-- Sau 20261128_booking_guest_ui.sql, policy bookings_staff_update vẫn cho staff/manager
-- PATCH thẳng bookings (môi trường chưa áp bước đó còn policy mở cho mọi người).
-- Chặn riêng ba cột chốt hoàn tiền và việc chuyển refund_status vào/ra trạng thái đã hoàn
-- ('da_hoan_tien' hoặc giá trị cũ 'refunded' mà RPC và UI cũng coi là đã hoàn).
-- Trigger nhận diện người ghi qua current_user = chủ của hai RPC xác nhận hoàn. Trên Supabase
-- chủ là postgres, cũng là chủ các hàm SECURITY DEFINER khác, nên thực tế mọi hàm SECURITY
-- DEFINER do postgres sở hữu đều qua được; khi thêm RPC mới ghi các cột này phải xem lại trigger.
create or replace function public.guard_refund_completion()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.refund_completed_at is not distinct from old.refund_completed_at
    and new.refund_transaction_code is not distinct from old.refund_transaction_code
    and (new.refund_status is not distinct from old.refund_status
      or (coalesce(new.refund_status, '') not in ('da_hoan_tien', 'refunded')
        and coalesce(old.refund_status, '') not in ('da_hoan_tien', 'refunded'))) then
    return new;
  end if;
  if current_user not in (
    select pg_get_userbyid(proowner) from pg_catalog.pg_proc
    where oid in ('public.confirm_booking_cancel_refund(uuid,text)'::regprocedure,
      'public.confirm_booking_undo_refund(uuid,text,numeric,text)'::regprocedure)
  ) then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_refund_completion() from public, anon, authenticated;

drop trigger if exists guard_refund_completion on public.bookings;
create trigger guard_refund_completion
before update of refund_status, refund_completed_at, refund_transaction_code on public.bookings
for each row execute function public.guard_refund_completion();

commit;
