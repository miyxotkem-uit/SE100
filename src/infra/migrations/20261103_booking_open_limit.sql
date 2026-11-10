-- TD-02. N02-B tự kiểm tra và áp dụng trên Supabase; agent không chạy trên CSDL thật.
begin;

alter table public.bookings add column if not exists admin_override_code uuid;
alter table public.bookings add column if not exists admin_override_by uuid;
alter table public.bookings add column if not exists admin_override_reason text;
alter table public.bookings add column if not exists admin_override_at timestamptz;

-- Dừng trước khi đặt trigger nếu dữ liệu cũ không thể áp luật theo số điện thoại.
do $$
begin
  if exists (select 1 from public.bookings
    where pg_catalog.regexp_replace(coalesce(guest_phone, ''), '\s+', '', 'g') !~ '^0[0-9]{9,10}$') then
    raise exception 'TD02_PREFLIGHT_PHONE: Có đơn cũ với số điện thoại không hợp lệ; cần đối chiếu dữ liệu trước khi áp dụng';
  end if;
  if exists (
    select 1 from public.bookings
    where status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
      -- Hold đã hết hạn, chưa có biên nhận sẽ được dọn bởi trigger ở migration sau.
      -- Giữ lại bản ghi thiếu created_at vì không thể xác định đã hết hạn.
      and not (
        status = 'cho_thanh_toan'
        and created_at is not null
        and created_at <= now() - interval '15 minutes'
        and coalesce(receipt_url, '') !~ '\S'
      )
    group by pg_catalog.regexp_replace(guest_phone, '\s+', '', 'g') having count(*) > 3
  ) then
    raise exception 'TD02_PREFLIGHT_LIMIT: Có số điện thoại đã vượt 3 đơn mở; cần đối chiếu dữ liệu trước khi áp dụng';
  end if;
end;
$$;

update public.bookings set guest_phone = pg_catalog.regexp_replace(guest_phone, '\s+', '', 'g')
  where guest_phone is distinct from pg_catalog.regexp_replace(guest_phone, '\s+', '', 'g');

create table if not exists public.booking_override_grants (
  code uuid primary key default gen_random_uuid(),
  guest_phone text not null check (guest_phone ~ '^0[0-9]{9,10}$'),
  reason text not null check (length(btrim(reason)) > 0),
  approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now(),
  used_booking_id uuid unique references public.bookings(id) deferrable initially deferred,
  used_at timestamptz
);
alter table public.booking_override_grants enable row level security;
revoke all on public.booking_override_grants from anon, authenticated;

create index if not exists bookings_open_by_phone_idx on public.bookings (guest_phone)
  where status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong');

create or replace function public.issue_booking_override(p_guest_phone text, p_reason text)
returns table(code uuid, guest_phone text, reason text, approved_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_phone text := pg_catalog.regexp_replace(coalesce(p_guest_phone, ''), '\s+', '', 'g');
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'manager'
    or (select auth.uid()) is null then
    raise exception 'TD02_MANAGER_ONLY: Chỉ quản lý được cấp mã duyệt';
  end if;
  if v_phone !~ '^0[0-9]{9,10}$' or p_reason is null or nullif(pg_catalog.btrim(p_reason), '') is null then
    raise exception 'TD02_BAD_GRANT: Cần số điện thoại hợp lệ và lý do duyệt';
  end if;
  return query
    insert into public.booking_override_grants (guest_phone, reason, approved_by)
    values (v_phone, pg_catalog.btrim(p_reason), (select auth.uid()))
    returning booking_override_grants.code, booking_override_grants.guest_phone,
      booking_override_grants.reason, booking_override_grants.approved_at;
end;
$$;
revoke all on function public.issue_booking_override(text, text) from public, anon;
grant execute on function public.issue_booking_override(text, text) to authenticated;

create or replace function public.guard_booking_open_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := pg_catalog.regexp_replace(coalesce(new.guest_phone, ''), '\s+', '', 'g');
  v_old_phone text;
  v_count integer;
  v_grant public.booking_override_grants%rowtype;
  v_check boolean := false;
begin
  if v_phone !~ '^0[0-9]{9,10}$' then
    raise exception 'TD02_BAD_PHONE: Số điện thoại phải có 10-11 chữ số bắt đầu bằng 0';
  end if;
  new.guest_phone := v_phone;

  if tg_op = 'INSERT' then
    -- Không tin dữ liệu lưu vết do client gửi.
    new.admin_override_by := null;
    new.admin_override_reason := null;
    new.admin_override_at := null;
    v_check := true;
  else
    if (new.admin_override_by, new.admin_override_reason, new.admin_override_at)
       is distinct from (old.admin_override_by, old.admin_override_reason, old.admin_override_at) then
      raise exception 'TD02_AUDIT_IMMUTABLE: Không được sửa dấu duyệt';
    end if;
    v_old_phone := pg_catalog.regexp_replace(coalesce(old.guest_phone, ''), '\s+', '', 'g');
    v_check := old.status not in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
      or v_phone is distinct from v_old_phone;
    if not v_check and new.admin_override_code is distinct from old.admin_override_code then
      raise exception 'TD02_CODE_NOT_ALLOWED: Không được gắn mã duyệt khi đơn đã mở';
    end if;
  end if;

  if new.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong') and v_check then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_phone, 0));
    select count(*) into v_count from public.bookings b
      where b.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
        and b.guest_phone = v_phone
        and b.id is distinct from new.id;
    if v_count >= 3 then
      if new.admin_override_code is null then
        raise exception 'TD02_LIMIT_3: Mỗi khách chỉ được có tối đa 3 đơn đang mở';
      end if;
      select * into v_grant from public.booking_override_grants g
        where g.code = new.admin_override_code and g.guest_phone = v_phone
          and g.used_at is null for update;
      if not found then
        raise exception 'TD02_INVALID_CODE: Mã duyệt không hợp lệ hoặc đã được sử dụng';
      end if;
      update public.booking_override_grants set used_at = now(), used_booking_id = new.id
        where code = v_grant.code;
      new.admin_override_by := v_grant.approved_by;
      new.admin_override_reason := v_grant.reason;
      new.admin_override_at := v_grant.approved_at;
    end if;
  end if;
  new.admin_override_code := null;
  return new;
end;
$$;

drop trigger if exists guard_booking_open_limit on public.bookings;
create trigger guard_booking_open_limit before insert or update on public.bookings
  for each row execute function public.guard_booking_open_limit();

commit;
