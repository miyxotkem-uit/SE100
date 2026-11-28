-- #132/#147 UI: áp sau migration CSDL TD-13, cùng bản UI chuyển qua RPC.
begin;

create schema if not exists guest_booking_private;
revoke all on schema guest_booking_private from public, anon, authenticated;

create function guest_booking_private.lock_booking(p_booking_code text, p_guest_phone text)
returns public.bookings language plpgsql set search_path = '' as $$
declare
  v_row public.bookings%rowtype;
  v_phone text := regexp_replace(coalesce(p_guest_phone, ''), '\s+', '', 'g');
begin
  if v_phone ~ '^0[0-9]{9,10}$' then
    select * into v_row from public.bookings
    where booking_code = btrim(p_booking_code)
      and regexp_replace(coalesce(guest_phone, ''), '\s+', '', 'g') = v_phone
    for update;
  end if;
  if v_row.id is null then
    raise exception using errcode = 'PT404', message = 'BOOKING_NOT_FOUND';
  end if;
  return v_row;
end;
$$;

create function public.get_guest_booking_attempt(p_booking_code text, p_guest_phone text,
  p_receipt_url text default null, p_receipt_upload_id uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('booking_code', b.booking_code, 'status', b.status, 'created_at', b.created_at,
    'room_id', b.room_id, 'room_ids', b.room_ids, 'check_in', b.check_in, 'check_out', b.check_out)
  from public.bookings b
  where b.booking_code = btrim(p_booking_code)
    and regexp_replace(coalesce(p_guest_phone, ''), '\s+', '', 'g') ~ '^0[0-9]{9,10}$'
    and regexp_replace(coalesce(b.guest_phone, ''), '\s+', '', 'g') = regexp_replace(p_guest_phone, '\s+', '', 'g')
    and ((p_receipt_url is null and p_receipt_upload_id is null)
      or (p_receipt_url is not null and p_receipt_upload_id is not null
        and b.receipt_url = p_receipt_url and b.receipt_upload_id = p_receipt_upload_id
        and b.status in ('cho_duyet_coc','da_dat','da_huy','no_show','da_tra_phong','da_hoan_tac')));
$$;

create function public.update_guest_booking_hold(p_booking_code text, p_guest_phone text,
  p_guest_name text, p_guest_email text, p_guest_note text, p_room_ids text[],
  p_check_in date, p_check_out date, p_guests_count int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_booking public.bookings := guest_booking_private.lock_booking(p_booking_code, p_guest_phone);
begin
  if v_booking.status is distinct from 'cho_thanh_toan' or v_booking.created_at is null
    or clock_timestamp() >= v_booking.created_at + interval '15 minutes' then
    raise exception using errcode = 'PT409', message = 'BOOKING_HOLD_EXPIRED';
  end if;
  if not coalesce(v_booking.room_ids = p_room_ids, false)
    or v_booking.check_in is distinct from p_check_in or v_booking.check_out is distinct from p_check_out
    or v_booking.guests_count is distinct from p_guests_count then
    raise exception using errcode = 'PT409', message = 'BOOKING_HOLD_SCOPE_CHANGED';
  end if;
  if nullif(btrim(p_guest_name), '') is null or coalesce(p_guest_email, '') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using errcode = '22023', message = 'BOOKING_INVALID_GUEST';
  end if;
  update public.bookings set guest_name=btrim(p_guest_name), guest_email=btrim(p_guest_email),
    guest_note=coalesce(p_guest_note, '') where id=v_booking.id;
  return jsonb_build_object('booking_code', v_booking.booking_code, 'status', v_booking.status,
    'created_at', v_booking.created_at, 'total_price', v_booking.total_price);
end;
$$;

create function public.submit_guest_booking_receipt(p_booking_code text, p_guest_phone text,
  p_receipt_url text, p_receipt_upload_id uuid, p_deposit_percent int, p_benefit text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_booking public.bookings := guest_booking_private.lock_booking(p_booking_code, p_guest_phone);
begin
  if v_booking.receipt_upload_id = p_receipt_upload_id and v_booking.receipt_url = p_receipt_url
    and v_booking.status in ('cho_duyet_coc','da_dat','da_huy','no_show','da_tra_phong','da_hoan_tac') then
    return jsonb_build_object('booking_code', v_booking.booking_code, 'status', v_booking.status);
  end if;
  if v_booking.status is distinct from 'cho_thanh_toan' or v_booking.created_at is null
    or clock_timestamp() >= v_booking.created_at + interval '15 minutes' then
    raise exception using errcode = 'PT409', message = 'BOOKING_HOLD_EXPIRED';
  end if;
  if p_deposit_percent is null or p_deposit_percent not in (30,100)
    or (p_benefit is not null and (p_deposit_percent <> 100 or p_benefit not in ('nhan_som','tra_muon'))) then
    raise exception using errcode = '22023', message = 'BOOKING_INVALID_DEPOSIT_PERCENT';
  end if;

  update public.bookings set status='cho_duyet_coc', receipt_url=p_receipt_url, receipt_upload_id=p_receipt_upload_id,
    payment_method='bank', deposit_paid=0, deposit_percent=p_deposit_percent, benefit=p_benefit
  where id=v_booking.id;
  return jsonb_build_object('booking_code', v_booking.booking_code, 'status', 'cho_duyet_coc');
end;
$$;

create function public.cancel_guest_booking(p_booking_code text, p_guest_phone text,
  p_reason text, p_hold_only boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_booking public.bookings := guest_booking_private.lock_booking(p_booking_code, p_guest_phone);
  v_now timestamptz := clock_timestamp();
  v_left interval;
  v_paid numeric;
  v_refund numeric;
begin
  if coalesce(p_hold_only, false) and v_booking.status = 'da_huy'
    and v_booking.cancellation_reason = 'Khách hủy lượt giữ chỗ để đặt lại' then
    return jsonb_build_object('booking_code', v_booking.booking_code, 'status','da_huy');
  end if;
  if v_booking.status is null or v_booking.status not in ('cho_thanh_toan','cho_duyet_coc','da_dat')
    or v_booking.actual_check_in is not null
    or (v_booking.status = 'da_dat' and coalesce(v_booking.deposit_paid,0) <= 0)
    or (v_booking.status = 'cho_thanh_toan' and coalesce(v_booking.deposit_paid,0) <> 0)
    or (coalesce(p_hold_only,false) and (v_booking.status <> 'cho_thanh_toan'
      or v_booking.receipt_url is not null)) then
    raise exception using errcode = 'PT409', message = 'BOOKING_CANCEL_NOT_ALLOWED';
  end if;
  v_left := ((v_booking.check_in + time '14:00') at time zone 'Asia/Ho_Chi_Minh') - v_now;
  if v_left <= interval '0' then
    raise exception using errcode = 'PT409', message = 'BOOKING_CANCEL_NOT_ALLOWED';
  end if;
  v_paid := case when v_booking.status = 'da_dat' then coalesce(v_booking.deposit_paid,0) else 0 end;
  v_refund := round(v_paid * case when v_left > interval '72 hours' then 1
    when v_left >= interval '24 hours' then 0.5 else 0.3 end);

  update public.bookings set status='da_huy', cancelled_at=v_now, cancellation_reason=nullif(btrim(p_reason),''),
    refund_amount=v_refund, refund_deduction=v_paid-v_refund,
    refund_status=case when v_refund>0 then 'cho_cap_nhat_tai_khoan' else 'khong_hoan' end
  where id=v_booking.id;
  return jsonb_build_object('booking_code', v_booking.booking_code, 'status', 'da_huy', 'cancelled_at', v_now,
    'cancellation_reason', nullif(btrim(p_reason),''), 'refund_amount', v_refund, 'refund_deduction', v_paid-v_refund);
end;
$$;

create function public.submit_guest_refund_account(p_booking_code text, p_guest_phone text,
  p_bank text, p_account_number text, p_account_holder text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_booking public.bookings := guest_booking_private.lock_booking(p_booking_code, p_guest_phone);
  v_saved public.bookings%rowtype;
begin
  update public.bookings set refund_bank=btrim(p_bank), refund_account_number=p_account_number,
    refund_account_holder=btrim(p_account_holder)
  where id=v_booking.id
  returning * into v_saved;
  return jsonb_build_object('refund_bank', v_saved.refund_bank,
    'masked_refund_account_number', '•••• ' || right(v_saved.refund_account_number,4),
    'refund_account_holder', v_saved.refund_account_holder, 'refund_received_at', v_saved.refund_received_at);
end;
$$;

revoke all on function public.get_guest_booking_attempt(text,text,text,uuid),
  public.update_guest_booking_hold(text,text,text,text,text,text[],date,date,int),
  public.submit_guest_booking_receipt(text,text,text,uuid,int,text),
  public.cancel_guest_booking(text,text,text,boolean),
  public.submit_guest_refund_account(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.get_guest_booking_attempt(text,text,text,uuid),
  public.update_guest_booking_hold(text,text,text,text,text,text[],date,date,int),
  public.submit_guest_booking_receipt(text,text,text,uuid,int,text),
  public.cancel_guest_booking(text,text,text,boolean),
  public.submit_guest_refund_account(text,text,text,text,text) to anon, authenticated;

drop policy if exists "Cho phép đọc đặt phòng" on public.bookings;
drop policy if exists "Cho phép tạo đặt phòng" on public.bookings;
drop policy if exists "Cho phép cập nhật đặt phòng" on public.bookings;
drop policy if exists "Cho phép hủy/xóa đặt phòng" on public.bookings;
revoke all on public.bookings from anon;
grant select, update on public.bookings to authenticated;
create policy bookings_staff_read on public.bookings for select to authenticated
using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') in ('manager','staff'));
create policy bookings_staff_update on public.bookings for update to authenticated
using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') in ('manager','staff'))
with check ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') in ('manager','staff'));

commit;
