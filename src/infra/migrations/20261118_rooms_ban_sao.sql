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
create or replace function public.guard_booking_room_ids()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_missing text;
begin
  select string_agg(r.id, ', ') into v_missing
    from unnest(coalesce(new.room_ids, '{}'::text[]) || array_remove(array[new.room_id], null)) as r(id)
    where not exists (select 1 from public.rooms p where p.id = r.id);
  if v_missing is not null then
    raise exception 'TD07_ROOM_UNKNOWN: Mã phòng không có trong bản sao phòng: %', v_missing;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_booking_room_ids on public.bookings;
create trigger guard_booking_room_ids before insert or update of room_id, room_ids on public.bookings
  for each row execute function public.guard_booking_room_ids();

commit;
