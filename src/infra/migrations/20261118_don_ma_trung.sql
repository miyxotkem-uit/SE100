-- #128 (câu 3 đã chốt). Chỉ chạy khi 20261118_booking_no_overlap.sql dừng ở R128_PREFLIGHT_CODE và đã đối chiếu danh sách; chạy xong thì chạy lại tệp đó.
-- Đơn cũ nhất giữ mã; các đơn sau nhận mã mới cùng dạng app đang sinh (KNOCK-<uuid>). Khách của các đơn này cần được báo mã mới.
begin;

select id, booking_code as ma_cu, created_at from public.bookings b
  where booking_code in (select booking_code from public.bookings
    where booking_code is not null group by booking_code having count(*) > 1)
  order by booking_code, created_at nulls last, id;

update public.bookings b set booking_code = 'KNOCK-' || gen_random_uuid()
  from (
    select id, row_number() over (partition by booking_code order by created_at nulls last, id) as thu_tu
      from public.bookings where booking_code is not null
  ) x
  where b.id = x.id and x.thu_tu > 1
  returning b.id, b.booking_code as ma_moi;

commit;
