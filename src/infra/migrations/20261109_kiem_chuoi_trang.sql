-- Áp sau 20261029_manager_access.sql và 20261107_review_rpc.sql. Người áp: N02-C trên Supabase sau khi review; agent không áp.
-- btrim()/trim() mặc định chỉ cắt dấu cách, nên chuỗi chỉ gồm tab/xuống dòng bị coi là có nội dung.
-- Dùng '\S' (có ít nhất một ký tự không trắng) cho khớp String.trim() ở giao diện, như 20261108_td02_kiem_chuoi_trang.sql.
begin;

-- Bình luận đánh giá phải có nội dung thật (NT27).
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
  if p_rating is null or p_rating < 1 or p_rating > 5 or coalesce(p_comment, '') !~ '\S' then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  if v_booking.room_id is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  insert into public.reviews(booking_id, room_id, rating, title, comment, author_name)
  values (v_booking.id, v_booking.room_id, p_rating, '', pg_catalog.regexp_replace(p_comment, '^\s+|\s+$', '', 'g'), null)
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

-- Biên nhận chỉ gồm ký tự trắng coi như chưa có khi quản lý duyệt chuyển khoản (NT09).
create or replace function public.guard_manager_transfer()
returns trigger language plpgsql set search_path = '' as $$
declare
  manager_role text := (select auth.jwt() -> 'app_metadata' ->> 'role');
begin
  if new.status = 'da_dat' and old.status is distinct from 'da_dat' then
    if manager_role is distinct from 'manager' or old.status <> 'cho_thanh_toan'
      or old.payment_method not in ('bank', 'chuyen_khoan')
      or coalesce(old.receipt_url, '') !~ '\S'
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

commit;
