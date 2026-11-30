-- #147 (CSDL). Áp sau migration #132 CSDL và migration quyết toán/lời mời hiện có.
begin;

alter table public.bookings add column if not exists completed_at timestamptz;
update public.bookings
set completed_at = actual_check_out
where status = 'da_tra_phong' and completed_at is null and actual_check_out is not null;

create table public.booking_undo_settings (
  singleton boolean primary key default true check (singleton),
  window_days integer not null default 7 check (window_days between 1 and 30)
);

insert into public.booking_undo_settings default values;

create table public.booking_undo_window_changes (
  id uuid primary key default gen_random_uuid(),
  previous_window_days integer not null,
  window_days integer not null,
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null
);

create table public.booking_undo_log (
  booking_id uuid primary key references public.bookings(id),
  undone_by uuid not null references auth.users(id),
  undone_at timestamptz not null,
  reason text not null check (reason ~ '\S'),
  had_review_invitation boolean not null
);

alter table public.booking_undo_settings enable row level security;
alter table public.booking_undo_window_changes enable row level security;
alter table public.booking_undo_log enable row level security;

revoke all on public.booking_undo_settings, public.booking_undo_window_changes, public.booking_undo_log
from public, anon, authenticated;
grant select on public.booking_undo_settings, public.booking_undo_window_changes, public.booking_undo_log
to authenticated;

create policy booking_undo_settings_manager_read on public.booking_undo_settings
for select to authenticated using (
  (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') = 'manager'
);
create policy booking_undo_window_changes_manager_read on public.booking_undo_window_changes
for select to authenticated using (
  (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') = 'manager'
);
create policy booking_undo_log_manager_read on public.booking_undo_log
for select to authenticated using (
  (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') = 'manager'
);

create view public.booking_undo_reconciliation with (security_invoker = true) as
select id as booking_id, booking_code
from public.bookings
where status = 'da_tra_phong' and completed_at is null
  and (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->>'role') = 'manager';

revoke all on public.booking_undo_reconciliation from public, anon, authenticated;
grant select on public.booking_undo_reconciliation to authenticated;

create function public.set_booking_undo_window(p_window_days numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_previous integer;
  v_updated_at timestamptz;
begin
  if v_actor is null or (select auth.jwt()->'app_metadata'->>'role') is distinct from 'manager' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if p_window_days is null or p_window_days not between 1 and 30
    or p_window_days <> trunc(p_window_days) then
    raise exception using errcode = '22023', message = 'INVALID_WINDOW';
  end if;

  select window_days into strict v_previous
  from public.booking_undo_settings where singleton for update;
  v_updated_at := clock_timestamp();
  update public.booking_undo_settings set window_days = p_window_days::integer where singleton;
  insert into public.booking_undo_window_changes(previous_window_days, window_days, updated_by, updated_at)
    values (v_previous, p_window_days::integer, v_actor, v_updated_at);

  return jsonb_build_object('window_days', p_window_days::integer, 'previous_window_days', v_previous,
    'updated_at', v_updated_at, 'updated_by', v_actor);
end;
$$;

create function public.undo_completed_booking(p_booking_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_reason text := regexp_replace(p_reason, '^\s+|\s+$', '', 'g');
  v_booking public.bookings%rowtype;
  v_window integer;
  v_undone_at timestamptz;
  v_refund numeric;
begin
  if v_actor is null or (select auth.jwt()->'app_metadata'->>'role') is distinct from 'manager' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if p_booking_id is null then
    raise exception using errcode = '22023', message = 'INVALID_BOOKING_ID';
  end if;
  if v_reason is null or v_reason = '' then
    raise exception using errcode = '22023', message = 'REASON_REQUIRED';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'BOOKING_NOT_FOUND';
  end if;
  if v_booking.status is distinct from 'da_tra_phong' then
    raise exception using errcode = 'PT409', message = 'INVALID_STATUS';
  end if;
  if v_booking.completed_at is null then
    raise exception using errcode = 'PT409', message = 'MISSING_COMPLETED_AT';
  end if;

  select window_days into strict v_window from public.booking_undo_settings where singleton;
  v_undone_at := clock_timestamp();
  if v_undone_at >= v_booking.completed_at + v_window * interval '24 hours' then
    raise exception using errcode = 'PT409', message = 'WINDOW_EXPIRED';
  end if;
  v_refund := coalesce(v_booking.deposit_paid, 0) + coalesce(v_booking.additional_paid, 0);

  insert into public.booking_undo_log(booking_id, undone_by, undone_at, reason, had_review_invitation)
    values (p_booking_id, v_actor, v_undone_at, v_reason,
      exists (select 1 from public.review_invitations where booking_id = p_booking_id));

  update public.bookings set status = 'da_hoan_tac', refund_amount = v_refund, refund_deduction = 0,
    refund_status = 'cho_cap_nhat_tai_khoan'
  where id = p_booking_id;

  return jsonb_build_object('booking_id', p_booking_id, 'status', 'da_hoan_tac',
    'undone_at', v_undone_at, 'refund_amount', v_refund, 'refund_status', 'cho_cap_nhat_tai_khoan');
end;
$$;

revoke all on function public.set_booking_undo_window(numeric), public.undo_completed_booking(uuid, text)
from public, anon, authenticated;
grant execute on function public.set_booking_undo_window(numeric), public.undo_completed_booking(uuid, text)
to authenticated;

-- SECURITY INVOKER distinguishes table writes from an authorized SECURITY DEFINER RPC.
create function public.guard_booking_undo()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_rpc_owner name;
begin
  if tg_op = 'INSERT' then
    if new.status = 'da_hoan_tac' then
      raise exception using errcode = 'PT409', message = 'INVALID_STATUS';
    end if;
    new.completed_at := null;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.status = 'da_hoan_tac' then
      raise exception using errcode = 'PT409', message = 'INVALID_STATUS';
    end if;
    return old;
  end if;

  if old.status = 'da_hoan_tac' or new.status = 'da_hoan_tac' then
    select pg_get_userbyid(proowner) into strict v_rpc_owner from pg_catalog.pg_proc
      where oid = 'public.undo_completed_booking(uuid,text)'::regprocedure;
    if current_user <> v_rpc_owner then
      raise exception using errcode = '42501', message = 'FORBIDDEN';
    end if;
  end if;

  if old.status = 'da_hoan_tac' then
    if new.status is distinct from old.status
      or (to_jsonb(new) - array['refund_status', 'refund_bank', 'refund_account_number',
        'refund_account_holder', 'refund_received_at', 'refund_deduction',
        'refund_transaction_code', 'refund_completed_at', 'refund_deduction_reason'])
        is distinct from
        (to_jsonb(old) - array['refund_status', 'refund_bank', 'refund_account_number',
        'refund_account_holder', 'refund_received_at', 'refund_deduction',
        'refund_transaction_code', 'refund_completed_at', 'refund_deduction_reason']) then
      raise exception using errcode = 'PT409', message = 'INVALID_STATUS';
    end if;
  elsif new.status = 'da_hoan_tac' and (
    old.status is distinct from 'da_tra_phong'
    or not exists (select 1 from public.booking_undo_log where booking_id = old.id)
  ) then
    raise exception using errcode = 'PT409', message = 'INVALID_STATUS';
  end if;

  if new.status = 'da_tra_phong' and old.status is distinct from 'da_tra_phong' then
    new.completed_at := now();
  else
    new.completed_at := old.completed_at;
  end if;
  return new;
end;
$$;

alter table public.bookings add column refund_deduction_reason text;
create trigger guard_booking_undo
before insert or update or delete on public.bookings
for each row execute function public.guard_booking_undo();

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

  IF OLD.status IS NULL OR OLD.status NOT IN ('da_huy', 'da_hoan_tac')
     OR NEW.status IS DISTINCT FROM OLD.status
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

create function public.confirm_booking_undo_refund(
  p_booking_id uuid, p_transaction_code text, p_deduction numeric, p_deduction_reason text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_booking public.bookings%rowtype;
  v_transaction text := regexp_replace(p_transaction_code, '^\s+|\s+$', '', 'g');
  v_reason text := regexp_replace(p_deduction_reason, '^\s+|\s+$', '', 'g');
  v_completed_at timestamptz;
begin
  if auth.uid() is null or (select auth.jwt()->'app_metadata'->>'role') is distinct from 'manager' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if nullif(v_transaction, '') is null or p_deduction is null or p_deduction < 0
    or (p_deduction > 0 and nullif(v_reason, '') is null) then
    raise exception using errcode = '22023', message = 'INVALID_REFUND';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'BOOKING_NOT_FOUND';
  end if;
  if v_booking.status is distinct from 'da_hoan_tac'
    or v_booking.refund_status is distinct from 'da_tiep_nhan_tai_khoan'
    or v_booking.refund_amount <= 0 then
    raise exception using errcode = 'PT409', message = 'INVALID_REFUND_STATUS';
  end if;
  if p_deduction > v_booking.refund_amount then
    raise exception using errcode = '22023', message = 'INVALID_REFUND';
  end if;

  v_completed_at := clock_timestamp();
  update public.bookings set refund_status = 'da_hoan_tien',
    refund_completed_at = v_completed_at, refund_transaction_code = v_transaction,
    refund_deduction = p_deduction, refund_deduction_reason = nullif(v_reason, '')
  where id = p_booking_id;
  return jsonb_build_object('booking_id', p_booking_id, 'refund_status', 'da_hoan_tien',
    'refund_completed_at', v_completed_at, 'refund_transaction_code', v_transaction,
    'refund_amount', v_booking.refund_amount, 'refund_deduction', p_deduction);
end;
$$;

revoke all on function public.confirm_booking_undo_refund(uuid, text, numeric, text)
from public, anon, authenticated;
grant execute on function public.confirm_booking_undo_refund(uuid, text, numeric, text) to authenticated;

create or replace function public.review_context(p_booking_code text, p_token text)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_review public.reviews%rowtype;
  v_room_name text;
begin
  select * into v_booking from public.bookings where booking_code = p_booking_code;
  if not found or p_token is null or length(p_token) <> 64 or not exists (
    select 1 from public.review_invitations i where i.booking_id = v_booking.id
      and i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ) then
    raise exception using errcode = 'P0001', message = 'INVALID_INVITATION';
  end if;
  if v_booking.status = 'da_hoan_tac' then
    return jsonb_build_object('booking', jsonb_build_object(
      'bookingCode', v_booking.booking_code, 'status', v_booking.status,
      'undoneAt', (select undone_at from public.booking_undo_log where booking_id = v_booking.id)),
      'review', null);
  end if;
  if v_booking.status <> 'da_tra_phong' then
    raise exception using errcode = 'P0001', message = 'BOOKING_NOT_COMPLETED';
  end if;
  select name into v_room_name from public.rooms where id = v_booking.room_id;
  select * into v_review from public.reviews where booking_id = v_booking.id;
  return jsonb_build_object(
    'booking', jsonb_build_object('bookingCode', v_booking.booking_code, 'status', v_booking.status,
      'guestName', v_booking.guest_name, 'roomName', v_room_name,
      'checkIn', v_booking.check_in, 'checkOut', v_booking.check_out,
      'nights', v_booking.check_out - v_booking.check_in),
    'review', case when v_review.id is null then null else jsonb_build_object(
      'id', v_review.id, 'rating', v_review.rating, 'title', '', 'comment', v_review.comment,
      'authorName', 'Khách Knock', 'createdAt', v_review.created_at,
      'roomName', v_room_name, 'nights', v_booking.check_out - v_booking.check_in) end
  );
end;
$$;

create or replace function public.review_list(p_room_id text default null, p_rating integer default null,
  p_sort text default 'newest', p_page integer default 1, p_page_size integer default 3)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_total integer;
  v_average numeric;
  v_distribution jsonb;
  v_items jsonb;
begin
  if p_page is null or p_page < 1 or p_page_size is null or p_page_size < 1 or p_page_size > 50
    or p_sort is null or p_sort not in ('newest', 'highest', 'lowest')
    or (p_rating is not null and p_rating not between 1 and 5) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  select count(*), round(avg(rating)::numeric, 1), jsonb_build_object(
    '1', count(*) filter (where r.rating = 1), '2', count(*) filter (where r.rating = 2),
    '3', count(*) filter (where r.rating = 3), '4', count(*) filter (where r.rating = 4),
    '5', count(*) filter (where r.rating = 5))
    into v_count, v_average, v_distribution
    from public.reviews r join public.bookings b on b.id = r.booking_id
    where b.status = 'da_tra_phong' and (p_room_id is null or r.room_id = p_room_id);
  select count(*) into v_total
    from public.reviews r join public.bookings b on b.id = r.booking_id
    where b.status = 'da_tra_phong' and (p_room_id is null or r.room_id = p_room_id)
      and (p_rating is null or r.rating = p_rating);
  select coalesce(jsonb_agg(to_jsonb(page_rows)), '[]'::jsonb) into v_items from (
    select r.id, r.rating, ''::text as title, r.comment,
      'Khách Knock'::text as "authorName", r.created_at as "createdAt",
      rm.name as "roomName", (b.check_out - b.check_in) as nights
    from public.reviews r
    join public.bookings b on b.id = r.booking_id
    join public.rooms rm on rm.id = r.room_id
    where b.status = 'da_tra_phong' and (p_room_id is null or r.room_id = p_room_id)
      and (p_rating is null or r.rating = p_rating)
    order by case when p_sort = 'highest' then r.rating end desc,
      case when p_sort = 'lowest' then r.rating end asc, r.created_at desc, r.id desc
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;
  return jsonb_build_object('items', v_items, 'total', v_total,
    'summary', jsonb_build_object('count', v_count, 'average', v_average,
      'distribution', v_distribution, 'categoryAverages', '{}'::jsonb));
end;
$$;

commit;
