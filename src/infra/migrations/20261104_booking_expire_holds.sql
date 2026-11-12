-- TD-02. N02-B tự kiểm tra và áp dụng sau 20261103_booking_open_limit.sql; agent không chạy trên CSDL thật.
-- Chưa có scheduler chạy liên tục nên đơn giữ chỗ quá hạn vẫn mang trạng thái mở và làm khách bị chặn oan.
begin;

create or replace function public.expire_holds_before_open_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := pg_catalog.regexp_replace(coalesce(new.guest_phone, ''), '\s+', '', 'g');
begin
  if new.status not in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong') then
    return new;
  end if;
  -- Đơn vốn đã mở và không đổi số thì hạn mức không kiểm lại, nên không cần dọn.
  if tg_op = 'UPDATE'
    and old.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
    and pg_catalog.regexp_replace(coalesce(old.guest_phone, ''), '\s+', '', 'g') = v_phone then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_phone, 0));
  -- Giữ đơn đã có biên nhận: guard_manager_transfer vẫn cho quản lý duyệt đơn này.
  update public.bookings
    set status = 'da_huy', cancelled_at = now(),
      cancellation_reason = 'Hết hạn giữ phòng 15 phút',
      refund_amount = 0, refund_status = 'khong_hoan'
    where guest_phone = v_phone
      and status = 'cho_thanh_toan'
      and created_at <= now() - interval '15 minutes'
      and nullif(pg_catalog.btrim(coalesce(receipt_url, '')), '') is null
      and id is distinct from new.id;
  return new;
end;
$$;

-- Trigger cùng thời điểm chạy theo thứ tự tên: "expire_…" phải chạy trước "guard_booking_open_limit".
drop trigger if exists expire_holds_before_open_limit on public.bookings;
create trigger expire_holds_before_open_limit before insert or update on public.bookings
  for each row execute function public.expire_holds_before_open_limit();

commit;
