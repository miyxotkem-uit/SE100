-- #135 (TD-07, kết luận T1, T2 ngày 17/11). Người phụ trách CSDL tự kiểm tra và áp dụng sau khi merge; agent không chạy trên CSDL thật.
-- Bảng rooms thành bản sao chỉ đọc: chỉ src/infra/dongBoPhong.js (khóa service role) ghi, kèm fetched_at.
-- Giữ FK bookings.room_id, reviews.room_id và các RPC đọc rooms.name; ID phòng ngoài ánh xạ 1–1 với ID hiện tại.
begin;

-- Dừng nếu có đơn tham chiếu mã phòng không có trong rooms; không đổi dữ liệu nào.
do $$
declare v_list text;
begin
  select string_agg(distinct coalesce(b.booking_code, b.id::text) || ':' || r.id, ', ') into v_list
    from public.bookings b
    cross join lateral unnest(coalesce(b.room_ids, '{}'::text[]) || array_remove(array[b.room_id], null)) as r(id)
    where not exists (select 1 from public.rooms p where p.id = r.id);
  if v_list is not null then
    raise exception 'TD07_PREFLIGHT_ROOM: Có đơn tham chiếu phòng không có trong bản sao: %', v_list;
  end if;
end;
$$;

alter table public.rooms add column if not exists fetched_at timestamptz;

-- Bỏ quyền ghi phòng từ ứng dụng: khóa/mở phòng giờ làm ở hệ thống ngoài.
drop policy if exists manager_rooms_update on public.rooms;
drop policy if exists "Cho phép cập nhật phòng" on public.rooms;
drop trigger if exists guard_manager_room_status on public.rooms;
drop function if exists public.guard_manager_room_status();

-- T2: room_ids chỉ là mảng nên FK không kiểm được; chặn lúc lưu đơn (nhóm chốt làm ở #135).
-- Phòng is_active = false (hệ thống ngoài đã xóa hoặc khóa) cũng không nhận đơn mới, như luật domain
-- (LuatDatPhongService lọc is_active !== false). Khi UPDATE chỉ kiểm mã phòng mới thêm, để đơn cũ của
-- phòng đã ngừng vẫn sửa được các cột khác (PATCH gửi lại cả room_ids cũ vẫn kích hoạt trigger).
create or replace function public.guard_booking_room_ids()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_missing text;
  v_inactive text;
  v_old text[] := '{}';
begin
  if tg_op = 'UPDATE' then
    v_old := coalesce(old.room_ids, '{}'::text[]) || array_remove(array[old.room_id], null);
  end if;

  select string_agg(r.id, ', ') filter (where p.id is null),
         string_agg(r.id, ', ') filter (where p.id is not null and p.is_active is false and r.id <> all (v_old))
    into v_missing, v_inactive
    from unnest(coalesce(new.room_ids, '{}'::text[]) || array_remove(array[new.room_id], null)) as r(id)
    left join public.rooms p on p.id = r.id;
  if v_missing is not null then
    raise exception 'TD07_ROOM_UNKNOWN: Mã phòng không có trong bản sao phòng: %', v_missing;
  end if;
  if v_inactive is not null then
    raise exception 'TD07_ROOM_INACTIVE: Phòng đã ngừng hoạt động, không nhận đơn mới: %', v_inactive;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_booking_room_ids on public.bookings;
create trigger guard_booking_room_ids before insert or update of room_id, room_ids on public.bookings
  for each row execute function public.guard_booking_room_ids();

-- Áp cả ảnh chụp danh sách phòng trong một giao dịch: upsert và đánh ngừng phòng mất ở nguồn cùng thành công hoặc cùng
-- hủy, nên bản sao không bao giờ có nửa phòng mang fetched_at mới còn phòng đã xóa vẫn is_active = true.
create or replace function public.sync_rooms_snapshot(p_rooms jsonb, p_fetched_at timestamptz)
returns text[] language plpgsql security definer set search_path = '' as $$
declare v_removed text[];
begin
  if jsonb_typeof(p_rooms) is distinct from 'array' or jsonb_array_length(p_rooms) = 0 then
    raise exception 'TD07_SYNC_EMPTY: Ảnh chụp danh sách phòng rỗng; giữ nguyên bản sao';
  end if;
  if p_fetched_at is null then
    raise exception 'TD07_SYNC_FETCHED_AT: Thiếu thời điểm tải';
  end if;

  insert into public.rooms as r (id, name, type, description, price, price_min, price_max, standard_guests, max_guests,
                                 amenities, image, photos, area, bed, is_active, fetched_at)
  select s.id, s.name, s.type, s.description, s.price, s.price_min, s.price_max, coalesce(s.standard_guests, 2),
         coalesce(s.max_guests, 2), coalesce(s.amenities, '{}'), s.image, coalesce(s.photos, '{}'), s.area, s.bed,
         coalesce(s.is_active, true), p_fetched_at
    from jsonb_to_recordset(p_rooms) as s(id text, name text, type text, description text, price numeric, price_min numeric,
         price_max numeric, standard_guests int, max_guests int, amenities text[], image text, photos text[], area text,
         bed text, is_active boolean)
  on conflict (id) do update set
    name = excluded.name, type = excluded.type, description = excluded.description, price = excluded.price,
    price_min = excluded.price_min, price_max = excluded.price_max, standard_guests = excluded.standard_guests,
    max_guests = excluded.max_guests, amenities = excluded.amenities, image = excluded.image, photos = excluded.photos,
    area = excluded.area, bed = excluded.bed, is_active = excluded.is_active, fetched_at = excluded.fetched_at;

  -- Không xóa dòng: bookings.room_id, reviews.room_id vẫn tham chiếu phòng đã bị hệ thống ngoài xóa.
  -- Chỉ đánh ngừng phòng còn hoạt động: phòng đã ngừng từ lượt trước giữ fetched_at cũ, không bị báo xóa lại.
  with removed as (
    update public.rooms set is_active = false, fetched_at = p_fetched_at
     where is_active is not false
       and id not in (select e->>'id' from jsonb_array_elements(p_rooms) as e)
    returning id
  )
  select coalesce(array_agg(id order by id), '{}') into v_removed from removed;
  return v_removed;
end;
$$;

revoke all on function public.sync_rooms_snapshot(jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.sync_rooms_snapshot(jsonb, timestamptz) to service_role;

commit;
