-- #129. Người phụ trách CSDL áp dụng sau review và merge.
-- Cần các migration manager_access và kiem_chuoi_trang trước tệp này.
begin;

lock table public.bookings in share row exclusive mode;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booking-receipts', 'booking-receipts', false, 10485760,
        array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create schema if not exists booking_receipts_private;
revoke all on schema booking_receipts_private from public, anon, authenticated;

create or replace function booking_receipts_private.path_matches_booking(booking_code text, object_name text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(object_name ~ '^[^/]+/[0-9a-f-]{36}\.(jpg|png|pdf)$'
    and split_part(object_name, '/', 1) = booking_code, false);
$$;
revoke all on function booking_receipts_private.path_matches_booking(text, text) from public, anon, authenticated;

-- Hàm chỉ dùng trong policy Storage, ngoài các schema của Data API.
create or replace function booking_receipts_private.receipt_upload_allowed(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) = 1 from public.bookings b
      where b.booking_code = split_part(object_name, '/', 1)
        and booking_receipts_private.path_matches_booking(b.booking_code, object_name)
        and b.status = 'cho_thanh_toan'
        and b.created_at <= now() and b.created_at > now() - interval '15 minutes');
$$;
revoke all on function booking_receipts_private.receipt_upload_allowed(text) from public;
grant execute on function booking_receipts_private.receipt_upload_allowed(text) to anon, authenticated;

drop policy if exists booking_receipts_insert on storage.objects;
drop function if exists public.receipt_upload_allowed(text);
create policy booking_receipts_insert on storage.objects for insert to anon, authenticated
with check (bucket_id = 'booking-receipts' and booking_receipts_private.receipt_upload_allowed(name));

drop policy if exists booking_receipts_select on storage.objects;
create policy booking_receipts_select on storage.objects for select to authenticated
using (bucket_id = 'booking-receipts'
  and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'manager'));

create or replace function public.guard_manager_transfer()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  caller_role text := (select auth.jwt() -> 'app_metadata' ->> 'role');
  is_background boolean := current_setting('role') = 'service_role'
    or (current_setting('role') = 'none' and session_user = current_user);
begin
  if old.status = 'cho_duyet_coc'
    and (new.receipt_url is distinct from old.receipt_url
      or new.payment_method is distinct from old.payment_method
      or new.total_price is distinct from old.total_price
      or new.booking_code is distinct from old.booking_code
      or new.created_at is distinct from old.created_at
      or new.room_id is distinct from old.room_id
      or new.room_ids is distinct from old.room_ids
      or new.check_in is distinct from old.check_in
      or new.check_out is distinct from old.check_out
      or (new.status is distinct from 'da_dat'
        and (new.deposit_percent is distinct from old.deposit_percent
          or new.benefit is distinct from old.benefit))) then
    raise exception 'Không được sửa biên nhận đang chờ quản lý đối chiếu';
  end if;
  if old.status = 'cho_duyet_coc' and (new.status is null
    or new.status not in ('cho_duyet_coc', 'da_dat', 'da_huy', 'no_show', 'da_tra_phong')) then
    raise exception 'Không được chuyển đơn từ trạng thái chờ duyệt sang trạng thái này';
  end if;

  -- BR-01: các chuyển trạng thái quá hạn của đơn chờ duyệt dành cho tác vụ nền.
  if old.status = 'cho_duyet_coc' and new.status = 'no_show' then
    if not is_background or old.deposit_percent is distinct from 30
      or old.actual_check_in is not null or new.actual_check_in is not null
      or old.check_in is null
      or now() <= ((old.check_in + time '18:00') at time zone 'Asia/Ho_Chi_Minh') then
      raise exception 'Không đủ điều kiện chuyển vắng mặt cho đơn chờ duyệt';
    end if;
  end if;
  if old.status = 'cho_duyet_coc' and new.status = 'da_tra_phong' then
    if not is_background
      or old.deposit_percent is distinct from 100
      or (old.benefit is not null and old.benefit not in ('nhan_som', 'tra_muon'))
      or old.actual_check_in is not null or new.actual_check_in is not null
      or new.actual_check_out is not null or old.check_out is null
      or now() < ((old.check_out + case when old.benefit = 'tra_muon'
        then time '13:00' else time '12:00' end) at time zone 'Asia/Ho_Chi_Minh') then
      raise exception 'Không đủ điều kiện kết thúc giữ lịch của đơn chờ duyệt';
    end if;
  end if;

  if new.status = 'cho_duyet_coc' and old.status is distinct from 'cho_duyet_coc' then
    if old.status is distinct from 'cho_thanh_toan' or old.created_at is null
      or old.created_at > now() or old.created_at <= now() - interval '15 minutes'
      or new.payment_method not in ('bank', 'chuyen_khoan')
      or new.payment_method is null or coalesce(new.deposit_paid, -1) <> 0
      or new.total_price is distinct from old.total_price
      or new.booking_code is distinct from old.booking_code
      or new.created_at is distinct from old.created_at
      or new.room_id is distinct from old.room_id or new.room_ids is distinct from old.room_ids
      or new.check_in is distinct from old.check_in or new.check_out is distinct from old.check_out
      or not booking_receipts_private.path_matches_booking(old.booking_code, new.receipt_url)
      or not exists (select 1 from storage.objects o
        where o.bucket_id = 'booking-receipts' and o.name = new.receipt_url) then
      raise exception 'Không đủ điều kiện tiếp nhận biên nhận chuyển khoản';
    end if;
  end if;

  if new.status = 'da_dat' and old.status is distinct from 'da_dat' then
    if caller_role is distinct from 'manager' or old.status is distinct from 'cho_duyet_coc'
      or old.payment_method not in ('bank', 'chuyen_khoan') or old.payment_method is null
      or not booking_receipts_private.path_matches_booking(old.booking_code, old.receipt_url)
      or not exists (select 1 from storage.objects o
        where o.bucket_id = 'booking-receipts' and o.name = old.receipt_url)
      or coalesce(old.deposit_paid, 0) <> 0
      or new.total_price is distinct from old.total_price
      or new.payment_method is distinct from old.payment_method
      or new.receipt_url is distinct from old.receipt_url
      or old.total_price is null or old.total_price <= 0
      or new.deposit_paid is null or new.deposit_paid <= 0
      or new.deposit_paid not in (round(old.total_price * 0.3), old.total_price) then
      raise exception 'Không đủ điều kiện duyệt chuyển khoản';
    end if;
    new.deposit_percent := case when new.deposit_paid = old.total_price then 100 else 30 end;
    new.benefit := case when new.deposit_percent = 100 and old.benefit in ('nhan_som', 'tra_muon') then old.benefit end;
  elsif new.deposit_paid is distinct from old.deposit_paid
    and not (old.status = 'cho_duyet_coc' and new.status in ('cho_duyet_coc', 'da_huy')
      and new.deposit_paid = 0) then
    raise exception 'Không được sửa tiền cọc ngoài thao tác duyệt chuyển khoản';
  end if;

  if new.status = 'cho_duyet_coc' and coalesce(new.deposit_paid, -1) <> 0 then
    raise exception 'Biên nhận chưa duyệt không phải tiền đã xác minh';
  end if;
  if (old.status = 'cho_duyet_coc' or new.status = 'cho_duyet_coc')
    and (coalesce(new.refund_amount, 0) <> 0 or coalesce(new.refund_deduction, 0) <> 0) then
    raise exception 'Không hoàn khoản chuyển chưa được xác minh';
  end if;
  if new.cancellation_reason in ('Quản lý từ chối chuyển khoản', 'Biên nhận không hợp lệ')
    and new.cancellation_reason is distinct from old.cancellation_reason
    and (caller_role is distinct from 'manager' or old.status is distinct from 'cho_duyet_coc'
      or new.status is distinct from 'da_huy' or coalesce(new.deposit_paid, 0) <> 0) then
    raise exception 'Không đủ điều kiện từ chối chuyển khoản';
  end if;
  return new;
end;
$$;

-- Thêm các cột vào danh sách theo dõi để PATCH riêng số hoàn/biên nhận vẫn được kiểm.
drop trigger if exists guard_manager_transfer on public.bookings;
create trigger guard_manager_transfer
before update of status, deposit_paid, cancellation_reason, refund_amount, refund_deduction,
  receipt_url, payment_method, total_price, booking_code, created_at, room_id, room_ids,
  check_in, check_out, deposit_percent, benefit on public.bookings
for each row execute function public.guard_manager_transfer();

-- Giữ số khách khai và dấu vết đối soát trước lần chuẩn hóa đầu tiên.
create table if not exists public.bookings_pre129_pending as
select id, booking_code, deposit_paid, refund_amount, refund_deduction, receipt_url
from public.bookings
where status = 'cho_duyet_coc';

alter table public.bookings_pre129_pending enable row level security;
revoke all on table public.bookings_pre129_pending from public, anon, authenticated, service_role;

-- Người phụ trách phải gắn lại biên nhận bằng Storage trước khi migration chuẩn hóa tiền.
do $$
declare
  unresolved bigint;
begin
  select count(*) into unresolved
  from public.bookings b
  where b.status = 'cho_duyet_coc'
    and (b.payment_method is null or b.payment_method not in ('bank', 'chuyen_khoan')
      or not booking_receipts_private.path_matches_booking(b.booking_code, b.receipt_url)
      or not exists (select 1 from storage.objects o
        where o.bucket_id = 'booking-receipts' and o.name = b.receipt_url));
  if unresolved > 0 then
    raise exception 'Còn % đơn chờ duyệt cần đối soát và gắn lại biên nhận trước khi áp #129', unresolved;
  end if;
end;
$$;

-- Dữ liệu pending trước #129 chỉ là số khách khai. Phải đối chiếu lại biên nhận cũ.
update public.bookings set deposit_paid = 0, refund_amount = 0, refund_deduction = 0
where status = 'cho_duyet_coc' and (deposit_paid is distinct from 0
  or coalesce(refund_amount, 0) <> 0 or coalesce(refund_deduction, 0) <> 0);

commit;
