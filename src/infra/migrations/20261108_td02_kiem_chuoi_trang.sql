-- TD-02. Áp sau 20261104_booking_expire_holds.sql.
-- btrim() mặc định chỉ cắt dấu cách, nên chuỗi chỉ gồm tab/xuống dòng bị coi là có nội dung.
-- Dùng '\S' (có ít nhất một ký tự không trắng) cho khớp với String.trim() ở repository.
begin;

-- Lý do duyệt phải có nội dung thật.
alter table public.booking_override_grants drop constraint if exists booking_override_grants_reason_check;
alter table public.booking_override_grants add constraint booking_override_grants_reason_check check (reason ~ '\S');

create or replace function public.issue_booking_override(p_guest_phone text, p_reason text)
returns table(code uuid, guest_phone text, reason text, approved_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_phone text := pg_catalog.regexp_replace(coalesce(p_guest_phone, ''), '\s+', '', 'g');
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'manager'
    or (select auth.uid()) is null then
    raise exception 'TD02_MANAGER_ONLY: Chỉ quản lý được cấp mã duyệt';
  end if;
  if v_phone !~ '^0[0-9]{9,10}$' or coalesce(p_reason, '') !~ '\S' then
    raise exception 'TD02_BAD_GRANT: Cần số điện thoại hợp lệ và lý do duyệt';
  end if;
  return query
    insert into public.booking_override_grants (guest_phone, reason, approved_by)
    values (v_phone, pg_catalog.regexp_replace(p_reason, '^\s+|\s+$', '', 'g'), (select auth.uid()))
    returning booking_override_grants.code, booking_override_grants.guest_phone,
      booking_override_grants.reason, booking_override_grants.approved_at;
end;
$$;
revoke all on function public.issue_booking_override(text, text) from public, anon;
grant execute on function public.issue_booking_override(text, text) to authenticated;

-- Biên nhận chỉ gồm ký tự trắng coi như chưa có, giống DatPhongRepository.demDonMoTheoSoDienThoai.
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
      and coalesce(receipt_url, '') !~ '\S'
      and id is distinct from new.id;
  return new;
end;
$$;

commit;
