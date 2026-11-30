-- #192: anon/authenticated còn quyền bảng INSERT/UPDATE/DELETE/TRUNCATE trên rooms nên REST trả 200 với 0 dòng thay vì từ chối; TD-07 chỉ cho sync_rooms_snapshot (security definer, service role) ghi rooms
revoke insert, update, delete, truncate on public.rooms from anon, authenticated;
