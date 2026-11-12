-- N02-B xem và tự áp dụng trên Supabase thật sau khi review.
-- Chạy sau 20261106_reviews.sql. Quyền ghi đánh giá chỉ đi qua RPC xác minh lời mời.
begin;

create table if not exists public.review_invitations (
  booking_id uuid primary key references public.bookings(id),
  token_hash text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.review_invitations enable row level security;
revoke all on public.review_invitations from public, anon, authenticated;

drop policy if exists "Gửi đánh giá cho đơn đã trả phòng" on public.reviews;
drop policy if exists "Công khai đọc đánh giá" on public.reviews;
revoke all on public.reviews from public, anon, authenticated;

create or replace function public.review_create_invitation(p_booking_id uuid)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_role text;
  v_token text;
begin
  select raw_app_meta_data->>'role' into v_role from auth.users where id = auth.uid();
  if v_role not in ('staff', 'manager') or v_role is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHORIZED';
  end if;
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception using errcode = 'P0001', message = 'BOOKING_NOT_FOUND'; end if;
  if v_booking.status <> 'da_tra_phong' then
    raise exception using errcode = 'P0001', message = 'BOOKING_NOT_COMPLETED';
  end if;
  if v_booking.room_id is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  if exists(select 1 from public.reviews where booking_id = p_booking_id) then
    raise exception using errcode = 'P0001', message = 'REVIEW_ALREADY_SUBMITTED';
  end if;
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.review_invitations(booking_id, token_hash, created_by)
  values (p_booking_id, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), auth.uid())
  on conflict (booking_id) do update set token_hash = excluded.token_hash,
    created_by = excluded.created_by, created_at = now();
  return jsonb_build_object('token', v_token);
end;
$$;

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

create or replace function public.review_submit(p_booking_code text, p_token text, p_rating integer, p_comment text)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_review public.reviews%rowtype;
  v_room_name text;
begin
  select * into v_booking from public.bookings where booking_code = p_booking_code for update;
  if not found or p_token is null or length(p_token) <> 64 or not exists (
    select 1 from public.review_invitations i where i.booking_id = v_booking.id
      and i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ) then
    raise exception using errcode = 'P0001', message = 'INVALID_INVITATION';
  end if;
  if v_booking.status <> 'da_tra_phong' then
    raise exception using errcode = 'P0001', message = 'BOOKING_NOT_COMPLETED';
  end if;
  if exists(select 1 from public.reviews where booking_id = v_booking.id) then
    raise exception using errcode = 'P0001', message = 'REVIEW_ALREADY_SUBMITTED';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 or p_comment is null or nullif(btrim(p_comment), '') is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  if v_booking.room_id is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  insert into public.reviews(booking_id, room_id, rating, title, comment, author_name)
  values (v_booking.id, v_booking.room_id, p_rating, '', btrim(p_comment), null)
  returning * into v_review;
  select name into v_room_name from public.rooms where id = v_booking.room_id;
  return jsonb_build_object('review', jsonb_build_object(
    'id', v_review.id, 'rating', v_review.rating, 'title', '', 'comment', v_review.comment,
    'authorName', 'Khách Knock', 'createdAt', v_review.created_at,
    'roomName', v_room_name, 'nights', v_booking.check_out - v_booking.check_in));
exception when unique_violation then
  raise exception using errcode = 'P0001', message = 'REVIEW_ALREADY_SUBMITTED';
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
    '1', count(*) filter (where rating = 1), '2', count(*) filter (where rating = 2),
    '3', count(*) filter (where rating = 3), '4', count(*) filter (where rating = 4),
    '5', count(*) filter (where rating = 5))
    into v_count, v_average, v_distribution
    from public.reviews where p_room_id is null or room_id = p_room_id;
  select count(*) into v_total from public.reviews
    where (p_room_id is null or room_id = p_room_id) and (p_rating is null or rating = p_rating);
  select coalesce(jsonb_agg(to_jsonb(page_rows)), '[]'::jsonb) into v_items from (
    select r.id, r.rating, ''::text as title, r.comment,
      'Khách Knock'::text as "authorName", r.created_at as "createdAt",
      rm.name as "roomName", (b.check_out - b.check_in) as nights
    from public.reviews r
    join public.bookings b on b.id = r.booking_id
    join public.rooms rm on rm.id = r.room_id
    where (p_room_id is null or r.room_id = p_room_id) and (p_rating is null or r.rating = p_rating)
    order by case when p_sort = 'highest' then r.rating end desc,
      case when p_sort = 'lowest' then r.rating end asc, r.created_at desc, r.id desc
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;
  return jsonb_build_object('items', v_items, 'total', v_total,
    'summary', jsonb_build_object('count', v_count, 'average', v_average,
      'distribution', v_distribution, 'categoryAverages', '{}'::jsonb));
end;
$$;

revoke all on function public.review_create_invitation(uuid) from public, anon, authenticated;
revoke all on function public.review_context(text, text) from public, anon, authenticated;
revoke all on function public.review_submit(text, text, integer, text) from public, anon, authenticated;
revoke all on function public.review_list(text, integer, text, integer, integer) from public, anon, authenticated;
grant execute on function public.review_create_invitation(uuid) to authenticated;
grant execute on function public.review_context(text, text) to anon, authenticated;
grant execute on function public.review_submit(text, text, integer, text) to anon, authenticated;
grant execute on function public.review_list(text, integer, text, integer, integer) to anon, authenticated;

commit;
