-- #131 (C8, C9, ADR-0003). Áp sau 20261124_xu_ly_don_qua_han.sql, sau khi đã:
--   1. deploy Edge Function api-phong-gia và dong-bo-phong (--no-verify-jwt), đặt secret API_PHONG_URL, DONG_BO_PHONG_SECRET;
--   2. tạo hai secret Vault: dong_bo_phong_url (URL .../functions/v1/dong-bo-phong), dong_bo_phong_secret (cùng giá trị DONG_BO_PHONG_SECRET).
-- Luật tuổi dữ liệu 1 giờ chặn đặt phòng khi rooms.fetched_at quá cũ; lịch 15 phút còn 3 lượt thử lại trước mốc đó.
-- URL và khóa nằm trong Vault, không nằm trong migration hay kho; thiếu secret thì lượt chạy hỏng trong net._http_response.
begin;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron')
    or not exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_net') then
    raise notice 'Thiếu pg_cron hoặc pg_net: chưa tạo lịch đồng bộ phòng';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  create extension if not exists pg_net with schema extensions;
  -- C9: chỉ job này gọi Edge Function; mỗi lượt một lệnh /rooms, hết hạn sau 30 giây, nên hai lượt cách 15 phút không chồng nhau.
  perform cron.schedule('dong-bo-phong', '*/15 * * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'dong_bo_phong_url'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-dong-bo-phong-secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'dong_bo_phong_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000)
  $job$);
end;
$$;

commit;
