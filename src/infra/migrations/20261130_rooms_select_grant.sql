-- #192: Supabase thử thiếu SELECT cho anon trên rooms, lệch CSDL thật; chỉ cấp đọc, TD-07 chỉ cho sync_rooms_snapshot ghi rooms
grant select on public.rooms to anon, authenticated;
