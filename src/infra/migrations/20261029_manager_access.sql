-- N02-B xem lại rồi tự chạy trên dự án Supabase SE100. Agent không áp dụng SQL.
-- Đối chiếu 2026-10-29: rooms chưa có is_active/UPDATE policy;
-- bookings có UPDATE policy cho public. SQL này chỉ bảo vệ các thao tác quản lý.

begin;

alter table public.rooms add column if not exists is_active boolean not null default true;

drop policy if exists "Cho phép cập nhật phòng" on public.rooms;
drop policy if exists manager_rooms_update on public.rooms;
create policy manager_rooms_update on public.rooms
  for update to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'manager')
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'manager');

create or replace function public.guard_manager_room_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_active is not distinct from old.is_active then return new; end if;
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'manager' then
    raise exception 'Chỉ quản lý được đổi trạng thái phòng';
  end if;
  if new.is_active = false and exists (
    select 1 from public.bookings b
    where (b.room_id = old.id or old.id = any(coalesce(b.room_ids, '{}'::text[])))
      and b.check_out > (now() at time zone 'Asia/Ho_Chi_Minh')::date
      and (
        b.status in ('da_dat', 'da_nhan_phong')
        or (b.status = 'cho_thanh_toan' and b.created_at <= now()
            and b.created_at > now() - interval '15 minutes')
      )
  ) then
    raise exception 'Phòng có đơn hiệu lực giao với thời gian khóa';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_manager_room_status on public.rooms;
create trigger guard_manager_room_status
  before update of is_active on public.rooms
  for each row execute function public.guard_manager_room_status();

create or replace function public.guard_manager_transfer()
returns trigger language plpgsql set search_path = '' as $$
declare
  manager_role text := (select auth.jwt() -> 'app_metadata' ->> 'role');
begin
  if new.status = 'da_dat' and old.status is distinct from 'da_dat' then
    if manager_role is distinct from 'manager' or old.status <> 'cho_thanh_toan'
      or old.payment_method not in ('bank', 'chuyen_khoan')
      or nullif(trim(old.receipt_url), '') is null
      or coalesce(old.deposit_paid, 0) <> 0
      or new.total_price is null or new.total_price <= 0
      or new.deposit_paid is null
      or new.deposit_paid not in (round(new.total_price * 0.3), new.total_price) then
      raise exception 'Không đủ điều kiện duyệt chuyển khoản';
    end if;
  elsif new.deposit_paid is distinct from old.deposit_paid then
    raise exception 'Không được sửa tiền cọc ngoài thao tác duyệt chuyển khoản';
  end if;
  if new.cancellation_reason = 'Quản lý từ chối chuyển khoản'
    and new.cancellation_reason is distinct from old.cancellation_reason
    and (manager_role is distinct from 'manager' or old.status <> 'cho_thanh_toan'
      or new.status <> 'da_huy' or coalesce(old.deposit_paid, 0) <> 0) then
    raise exception 'Không đủ điều kiện từ chối chuyển khoản';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_manager_transfer on public.bookings;
create trigger guard_manager_transfer
  before update of status, deposit_paid, cancellation_reason on public.bookings
  for each row execute function public.guard_manager_transfer();

commit;

-- Giới hạn đã biết: policy UPDATE public của bookings còn rộng vì luồng khách
-- hiện ghi trực tiếp. Trigger này không thay thế việc siết toàn bộ quyền bookings.
