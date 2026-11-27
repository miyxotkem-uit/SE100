-- #132 (phần CSDL: C6, BR-03, BR-04, TD-07). Áp sau 20261125_current_booking_receipt.sql.
-- Thêm 3 RPC security definer cho khách (đọc đơn theo mã + SĐT, tìm phòng + lịch bận, giữ chỗ tạo đơn).
-- Giữ nguyên mọi policy hiện có trên public.bookings (kể cả USING (true)) để UI cũ chạy cho tới PR phần UI (A7).
begin;

create index if not exists bookings_open_room_ids_gin_idx
  on public.bookings using gin (room_ids)
  where status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong');

-- (1) C6: Đọc một đơn theo mã đơn + SĐT, chỉ trả cột cần hiển thị (ẩn PII, không trả gì khi sai SĐT).
create or replace function public.get_booking_for_guest(
  p_booking_code text,
  p_guest_phone text
)
returns table(
  booking_code text,
  status text,
  room_id text,
  room_ids text[],
  check_in date,
  check_out date,
  nights integer,
  guests_count integer,
  room_price numeric,
  total_price numeric,
  deposit_paid numeric,
  deposit_percent integer,
  payment_method text,
  benefit text,
  created_at timestamptz,
  receipt_url text,
  receipt_upload_id uuid,
  cancelled_at timestamptz,
  cancellation_reason text,
  refund_amount numeric,
  refund_deduction numeric,
  refund_status text,
  refund_bank text,
  masked_refund_account_number text,
  refund_account_holder text,
  refund_received_at timestamptz,
  refund_completed_at timestamptz,
  refund_transaction_code text,
  masked_email text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := nullif(pg_catalog.btrim(coalesce(p_booking_code, '')), '');
  v_phone text := pg_catalog.regexp_replace(coalesce(p_guest_phone, ''), '\s+', '', 'g');
  v_b public.bookings%rowtype;
  v_legacy jsonb := '{}'::jsonb;
  v_raw_acc text;
  v_legacy_received_at timestamptz := null;
  v_email_parts text[];
begin
  if v_code is null or v_phone !~ '^0[0-9]{9,10}$' then
    return;
  end if;

  select *
    into v_b
    from public.bookings b
   where b.booking_code = v_code
     and pg_catalog.regexp_replace(coalesce(b.guest_phone, ''), '\s+', '', 'g') = v_phone;

  if not found then
    return;
  end if;

  if v_b.guest_note like '%[CANCEL_META]:%' then
    begin
      v_legacy := pg_catalog.split_part(v_b.guest_note, '[CANCEL_META]:', 2)::jsonb;
    exception when others then
      v_legacy := '{}'::jsonb;
    end;
  end if;

  if nullif(pg_catalog.btrim(coalesce(v_legacy->>'receivedAt', '')), '') is not null then
    begin
      v_legacy_received_at := (v_legacy->>'receivedAt')::timestamptz;
    exception when others then
      v_legacy_received_at := null;
    end;
  end if;

  v_raw_acc := coalesce(
    nullif(pg_catalog.btrim(v_b.refund_account_number), ''),
    nullif(pg_catalog.btrim(v_legacy->>'accountNumber'), '')
  );
  v_raw_acc := pg_catalog.regexp_replace(coalesce(v_raw_acc, ''), '\s+', '', 'g');

  v_email_parts := pg_catalog.regexp_match(coalesce(v_b.guest_email, ''), '^([^@])[^@]*(@[^@]+)$');

  booking_code := v_b.booking_code;
  status := v_b.status;
  room_id := v_b.room_id;
  room_ids := v_b.room_ids;
  check_in := v_b.check_in;
  check_out := v_b.check_out;
  nights := v_b.nights;
  guests_count := v_b.guests_count;
  room_price := v_b.room_price;
  total_price := v_b.total_price;
  deposit_paid := v_b.deposit_paid;
  deposit_percent := v_b.deposit_percent;
  payment_method := v_b.payment_method;
  benefit := v_b.benefit;
  created_at := v_b.created_at;
  receipt_url := v_b.receipt_url;
  receipt_upload_id := v_b.receipt_upload_id;
  cancelled_at := v_b.cancelled_at;
  cancellation_reason := v_b.cancellation_reason;
  refund_amount := v_b.refund_amount;
  refund_deduction := v_b.refund_deduction;
  refund_status := coalesce(nullif(v_b.refund_status, ''), nullif(v_legacy->>'refundStatus', ''), 'chua_yeu_cau');
  refund_bank := coalesce(nullif(pg_catalog.btrim(v_b.refund_bank), ''), nullif(pg_catalog.btrim(v_legacy->>'bank'), ''));
  masked_refund_account_number := case when v_raw_acc <> '' then '•••• ' || pg_catalog.right(v_raw_acc, 4) else '' end;
  refund_account_holder := coalesce(nullif(pg_catalog.btrim(v_b.refund_account_holder), ''), nullif(pg_catalog.btrim(v_legacy->>'accountHolder'), ''));
  refund_received_at := coalesce(v_b.refund_received_at, v_legacy_received_at);
  refund_completed_at := v_b.refund_completed_at;
  refund_transaction_code := v_b.refund_transaction_code;
  masked_email := case when v_email_parts is not null then v_email_parts[1] || '•••' || v_email_parts[2] else '' end;
  return next;
end;
$$;

-- (2) C6: Danh sách phòng và khoảng ngày bận cho tìm phòng, không trả dữ liệu khách.
create or replace function public.get_rooms_availability(
  p_check_in date default null,
  p_check_out date default null
)
returns table(
  id text,
  name text,
  type text,
  description text,
  price numeric,
  price_min numeric,
  price_max numeric,
  standard_guests integer,
  max_guests integer,
  amenities text[],
  image text,
  photos text[],
  area text,
  bed text,
  is_active boolean,
  fetched_at timestamptz,
  busy_ranges jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (p_check_in is null) <> (p_check_out is null)
     or (p_check_in is not null and p_check_out <= p_check_in) then
    raise exception 'BOOKING_INVALID_DATES: Khoảng ngày tìm phòng không hợp lệ';
  end if;

  return query
  select
    r.id,
    r.name,
    r.type,
    r.description,
    r.price,
    r.price_min,
    r.price_max,
    r.standard_guests,
    r.max_guests,
    r.amenities,
    r.image,
    r.photos,
    r.area,
    r.bed,
    r.is_active,
    r.fetched_at,
    coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('check_in', b.check_in, 'check_out', b.check_out)
        order by b.check_in, b.check_out
      )
      from public.bookings b
      where (b.room_id = r.id or r.id = any(coalesce(b.room_ids, '{}'::text[])))
        and b.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
        and not (
          b.status = 'cho_thanh_toan'
          and b.created_at is not null
          and b.created_at <= now() - interval '15 minutes'
          and coalesce(b.receipt_url, '') !~ '\S'
        )
        and (
          p_check_in is null
          or pg_catalog.daterange(b.check_in, b.check_out, '[)')
             && pg_catalog.daterange(p_check_in, p_check_out, '[)')
        )
    ), '[]'::jsonb) as busy_ranges
  from public.rooms r
  order by r.id;
end;
$$;

-- (3) Giữ chỗ tạo đơn cho_thanh_toan: tính giá & cọc theo rooms.price + BR-03 từng phòng,
-- khóa và kiểm giao ngày mọi phòng trong room_ids, kiểm fetched_at <= 1 giờ, qua guard_booking_open_limit.
create or replace function public.create_booking_hold(
  p_rooms jsonb,
  p_check_in date,
  p_check_out date,
  p_guest_name text,
  p_guest_phone text,
  p_guest_email text,
  p_deposit_percent integer,
  p_guest_note text default '',
  p_payment_method text default 'vnpay',
  p_benefit text default null,
  p_admin_override_code uuid default null,
  p_booking_code text default null,
  p_total_price numeric default null,
  p_deposit_paid numeric default null,
  p_rooms_fetched_at jsonb default null
)
returns table(
  booking_code text,
  status text,
  created_at timestamptz,
  room_id text,
  room_ids text[],
  check_in date,
  check_out date,
  nights integer,
  guests_count integer,
  room_price numeric,
  total_price numeric,
  deposit_amount numeric,
  deposit_paid numeric,
  deposit_percent integer,
  payment_method text,
  benefit text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_nights integer;
  v_guest_name text := pg_catalog.btrim(coalesce(p_guest_name, ''));
  v_guest_phone text := pg_catalog.regexp_replace(coalesce(p_guest_phone, ''), '\s+', '', 'g');
  v_guest_email text := pg_catalog.btrim(coalesce(p_guest_email, ''));
  v_payment_method text := coalesce(nullif(pg_catalog.btrim(p_payment_method), ''), 'vnpay');
  v_deposit_percent integer := p_deposit_percent;
  v_benefit text := nullif(pg_catalog.btrim(coalesce(p_benefit, '')), '');
  v_booking_code text := coalesce(nullif(pg_catalog.btrim(p_booking_code), ''), 'KNOCK-' || pg_catalog.gen_random_uuid()::text);
  v_elem jsonb;
  v_rid text;
  v_adults_raw text;
  v_children_raw text;
  v_adults integer;
  v_children integer;
  v_room_ids text[] := '{}';
  v_alloc_adults integer[] := '{}';
  v_alloc_children integer[] := '{}';
  v_room public.rooms%rowtype;
  v_locked_count integer := 0;
  v_idx integer;
  v_standard_guests integer;
  v_max_guests integer;
  v_guests_count integer := 0;
  v_room_total numeric := 0;
  v_surcharge_per_night numeric := 0;
  v_total_price numeric;
  v_primary_room_price numeric;
  v_deposit_amount numeric;
  v_inserted public.bookings%rowtype;
begin
  if v_guest_name !~ '\S' then
    raise exception 'BOOKING_INVALID_NAME: Vui lòng nhập họ tên người đặt phòng';
  end if;
  if v_guest_phone !~ '^0[0-9]{9,10}$' then
    raise exception 'TD02_BAD_PHONE: Số điện thoại phải có 10-11 chữ số bắt đầu bằng 0';
  end if;
  if v_guest_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'BOOKING_INVALID_EMAIL: Email không hợp lệ';
  end if;

  if p_check_in is null or p_check_out is null or p_check_in < v_today or p_check_out <= p_check_in then
    raise exception 'BOOKING_INVALID_DATES: Khoảng ngày nhận - trả phòng không hợp lệ';
  end if;
  v_nights := p_check_out - p_check_in;

  if v_deposit_percent is null or v_deposit_percent not in (30, 100) then
    raise exception 'BOOKING_INVALID_DEPOSIT_PERCENT: Tỷ lệ thanh toán phải là 30 hoặc 100';
  end if;
  if v_benefit is not null and v_benefit not in ('nhan_som', 'tra_muon') then
    raise exception 'BOOKING_INVALID_BENEFIT: Quyền lợi không hợp lệ';
  end if;
  if v_deposit_percent = 30 and v_benefit is not null then
    raise exception 'BOOKING_INVALID_BENEFIT: Chỉ khách trả đủ 100%% được chọn một quyền lợi';
  end if;
  if v_payment_method not in ('vnpay', 'bank', 'chuyen_khoan') then
    raise exception 'BOOKING_INVALID_PAYMENT_METHOD: Phương thức thanh toán không hợp lệ';
  end if;

  if p_rooms is null or pg_catalog.jsonb_typeof(p_rooms) <> 'array' or pg_catalog.jsonb_array_length(p_rooms) = 0 then
    raise exception 'BOOKING_INVALID_ROOMS: Chưa chọn phòng đặt';
  end if;

  for v_elem in select value from pg_catalog.jsonb_array_elements(p_rooms) loop
    if v_elem is null or pg_catalog.jsonb_typeof(v_elem) <> 'object' then
      raise exception 'BOOKING_INVALID_ROOMS: Phân bổ khách theo phòng không hợp lệ';
    end if;
    v_rid := nullif(pg_catalog.btrim(coalesce(v_elem->>'room_id', v_elem->>'roomId', '')), '');
    v_adults_raw := nullif(pg_catalog.btrim(coalesce(v_elem->>'adults', v_elem->>'soNguoiLon', '')), '');
    v_children_raw := pg_catalog.btrim(coalesce(v_elem->>'children', v_elem->>'soTreEm', '0'));
    if v_rid is null or v_adults_raw is null or v_adults_raw !~ '^[0-9]+$' or v_children_raw !~ '^[0-9]+$' then
      raise exception 'BOOKING_INVALID_GUEST_ALLOCATION: Thông tin phân bổ khách không hợp lệ';
    end if;
    if v_rid = any(v_room_ids) then
      raise exception 'BOOKING_DUPLICATE_ROOM: Tổ hợp phòng không được chọn trùng phòng';
    end if;
    v_adults := v_adults_raw::integer;
    v_children := v_children_raw::integer;
    if v_adults + v_children < 1 then
      raise exception 'BOOKING_EMPTY_ROOM: Mỗi phòng phải có ít nhất một khách';
    end if;
    v_room_ids := pg_catalog.array_append(v_room_ids, v_rid);
    v_alloc_adults := pg_catalog.array_append(v_alloc_adults, v_adults);
    v_alloc_children := pg_catalog.array_append(v_alloc_children, v_children);
    v_guests_count := v_guests_count + v_adults + v_children;
  end loop;

  -- Khóa theo thứ tự mã phòng cố định để tránh deadlock giữa hai yêu cầu combo giao nhau.
  for v_room in
    select *
      from public.rooms r
     where r.id = any(v_room_ids)
     order by r.id
     for update
  loop
    v_locked_count := v_locked_count + 1;
    if v_room.is_active is false then
      raise exception 'TD07_ROOM_INACTIVE: Phòng đã ngừng hoạt động, không nhận đơn mới: %', v_room.id;
    end if;
    if v_room.fetched_at is null then
      raise exception 'TD07_ROOM_MISSING_DATA: Không tải được dữ liệu phòng';
    end if;
    if v_room.fetched_at > now() then
      raise exception 'TD07_ROOM_INVALID_FETCHED_AT: Thời điểm tải phòng không hợp lệ';
    end if;
    if now() - v_room.fetched_at > interval '1 hour' then
      raise exception 'TD07_ROOM_STALE: Dữ liệu phòng đã cũ hơn 1 giờ, chưa thể xác nhận đơn';
    end if;
    if v_room.price is null or v_room.price < 0 then
      raise exception 'BOOKING_INVALID_ROOM_PRICE: Giá phòng không hợp lệ';
    end if;

    v_idx := pg_catalog.array_position(v_room_ids, v_room.id);
    v_adults := v_alloc_adults[v_idx];
    v_children := v_alloc_children[v_idx];
    v_max_guests := coalesce(v_room.max_guests, 2);
    if v_adults + v_children > v_max_guests then
      raise exception 'BOOKING_CAPACITY_EXCEEDED: Số khách vượt sức chứa tối đa của phòng %', v_room.id;
    end if;

    v_standard_guests := coalesce(
      nullif(v_room.standard_guests, 0),
      nullif((pg_catalog.regexp_match(coalesce(v_room.type, ''), 'tiêu chuẩn\s*(\d+)', 'i'))[1], '')::integer,
      2
    );

    v_room_total := v_room_total + (v_room.price * v_nights);
    v_surcharge_per_night := v_surcharge_per_night
      + greatest(0, v_adults - v_standard_guests) * 100000;

    if v_idx = 1 then
      v_primary_room_price := v_room.price;
    end if;
  end loop;

  if v_locked_count <> pg_catalog.array_length(v_room_ids, 1) then
    raise exception 'TD07_ROOM_UNKNOWN: Mã phòng không có trong bản sao phòng';
  end if;

  v_total_price := v_room_total + (v_surcharge_per_night * v_nights);
  v_deposit_amount := pg_catalog.round(v_total_price * v_deposit_percent / 100.0);

  -- Dọn giữ chỗ quá 15 phút chưa có biên nhận cho mọi phòng trong tổ hợp trước khi kiểm giao ngày.
  update public.bookings b
     set status = 'da_huy',
         cancelled_at = now(),
         cancellation_reason = 'Hết hạn giữ phòng 15 phút',
         refund_amount = 0,
         refund_status = 'khong_hoan'
   where b.status = 'cho_thanh_toan'
     and b.created_at <= now() - interval '15 minutes'
     and coalesce(b.receipt_url, '') !~ '\S'
     and (b.room_id = any(v_room_ids) or coalesce(b.room_ids, '{}'::text[]) && v_room_ids)
     and pg_catalog.daterange(b.check_in, b.check_out, '[)')
         && pg_catalog.daterange(p_check_in, p_check_out, '[)');

  if exists (
    select 1
      from public.bookings b
     where b.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
       and not (
         b.status = 'cho_thanh_toan'
         and b.created_at is not null
         and b.created_at <= now() - interval '15 minutes'
         and coalesce(b.receipt_url, '') !~ '\S'
       )
       and (b.room_id = any(v_room_ids) or coalesce(b.room_ids, '{}'::text[]) && v_room_ids)
       and pg_catalog.daterange(b.check_in, b.check_out, '[)')
           && pg_catalog.daterange(p_check_in, p_check_out, '[)')
  ) then
    raise exception 'BOOKING_ROOM_OVERLAP: Phòng đã được đặt hoặc đang được giữ chỗ trong khoảng thời gian này';
  end if;

  insert into public.bookings (
    booking_code,
    room_id,
    room_ids,
    guest_name,
    guest_phone,
    admin_override_code,
    guest_email,
    guest_note,
    check_in,
    check_out,
    guests_count,
    room_price,
    nights,
    total_price,
    deposit_paid,
    deposit_percent,
    payment_method,
    receipt_url,
    benefit,
    status
  )
  values (
    v_booking_code,
    v_room_ids[1],
    v_room_ids,
    v_guest_name,
    v_guest_phone,
    p_admin_override_code,
    v_guest_email,
    coalesce(p_guest_note, ''),
    p_check_in,
    p_check_out,
    v_guests_count,
    v_primary_room_price,
    v_nights,
    v_total_price,
    0,
    v_deposit_percent,
    v_payment_method,
    null,
    v_benefit,
    'cho_thanh_toan'
  )
  returning * into v_inserted;

  return query
  select
    v_inserted.booking_code,
    v_inserted.status,
    v_inserted.created_at,
    v_inserted.room_id,
    v_inserted.room_ids,
    v_inserted.check_in,
    v_inserted.check_out,
    v_inserted.nights,
    v_inserted.guests_count,
    v_inserted.room_price,
    v_inserted.total_price,
    v_deposit_amount,
    v_inserted.deposit_paid,
    v_inserted.deposit_percent,
    v_inserted.payment_method,
    v_inserted.benefit;
end;
$$;

revoke all on function public.get_booking_for_guest(text, text) from public, anon, authenticated;
grant execute on function public.get_booking_for_guest(text, text) to anon, authenticated;

revoke all on function public.get_rooms_availability(date, date) from public, anon, authenticated;
grant execute on function public.get_rooms_availability(date, date) to anon, authenticated;

revoke all on function public.create_booking_hold(
  jsonb, date, date, text, text, text, integer, text, text, text, uuid, text, numeric, numeric, jsonb
) from public, anon, authenticated;
grant execute on function public.create_booking_hold(
  jsonb, date, date, text, text, text, integer, text, text, text, uuid, text, numeric, numeric, jsonb
) to anon, authenticated;

commit;
