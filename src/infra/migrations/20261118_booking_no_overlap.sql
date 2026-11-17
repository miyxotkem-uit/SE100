-- #128 (BR-04, NFR-05). Người phụ trách CSDL tự kiểm tra và áp dụng sau 20261104_booking_expire_holds.sql; agent không chạy trên CSDL thật.
-- Exclude constraint chặn hai đơn chiếm lịch cùng room_id, kể cả ghi thẳng bằng SQL hay hai yêu cầu đồng thời.
-- Đơn combo chỉ được kiểm theo room_id (phòng đầu); các phòng còn lại trong room_ids kiểm bằng khóa trong RPC #132.
begin;

create extension if not exists btree_gist with schema extensions;

-- Dừng nếu dữ liệu cũ vi phạm, không đổi dữ liệu nào; người phụ trách đối chiếu danh sách trong lỗi.
-- Giữ chỗ cho_thanh_toan quá 15 phút chưa có biên nhận không tính là chiếm lịch (như 20261103).
do $$
declare v_list text;
begin
  select string_agg(coalesce(booking_code, id::text), ', ') into v_list from public.bookings
    where check_out < check_in;
  if v_list is not null then
    raise exception 'R128_PREFLIGHT_DATES: Đơn có ngày trả trước ngày nhận: %', v_list;
  end if;

  select string_agg(coalesce(a.booking_code, a.id::text) || ' ~ ' || coalesce(b.booking_code, b.id::text), ', ') into v_list
    from public.bookings a join public.bookings b
      on a.room_id = b.room_id and a.id < b.id
      and daterange(a.check_in, a.check_out) && daterange(b.check_in, b.check_out)
    where a.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
      and b.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong')
      and not (a.status = 'cho_thanh_toan' and a.created_at <= now() - interval '15 minutes'
        and nullif(pg_catalog.btrim(coalesce(a.receipt_url, '')), '') is null)
      and not (b.status = 'cho_thanh_toan' and b.created_at <= now() - interval '15 minutes'
        and nullif(pg_catalog.btrim(coalesce(b.receipt_url, '')), '') is null);
  if v_list is not null then
    raise exception 'R128_PREFLIGHT_OVERLAP: Có đơn trùng lịch cùng phòng: %', v_list;
  end if;

  select string_agg(booking_code, ', ') into v_list from (
    select booking_code from public.bookings where booking_code is not null
      group by booking_code having count(*) > 1) d;
  if v_list is not null then
    raise exception 'R128_PREFLIGHT_CODE: Có mã đơn trùng, chạy 20261118_don_ma_trung.sql sau khi đối chiếu: %', v_list;
  end if;
end;
$$;

-- Giữ chỗ hết hạn vẫn mang trạng thái mở sẽ làm constraint chặn oan; dọn theo đúng điều kiện của 20261104.
update public.bookings
  set status = 'da_huy', cancelled_at = now(),
    cancellation_reason = 'Hết hạn giữ phòng 15 phút',
    refund_amount = 0, refund_status = 'khong_hoan'
  where status = 'cho_thanh_toan'
    and created_at <= now() - interval '15 minutes'
    and nullif(pg_catalog.btrim(coalesce(receipt_url, '')), '') is null;

alter table public.bookings add constraint bookings_booking_code_key unique (booking_code);

-- Ngày trả là mốc kết thúc: '[)' nên hai khoảng chạm nhau không trùng.
alter table public.bookings add constraint bookings_no_room_overlap
  exclude using gist (room_id with =, daterange(check_in, check_out, '[)') with &&)
  where (status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong'));

-- Trigger trên chỉ dọn giữ chỗ theo số điện thoại; giữ chỗ hết hạn của khách khác trên cùng phòng cũng phải nhả trước khi constraint kiểm.
create or replace function public.expire_holds_before_room_overlap()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.room_id is null or new.status not in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong') then
    return new;
  end if;
  update public.bookings
    set status = 'da_huy', cancelled_at = now(),
      cancellation_reason = 'Hết hạn giữ phòng 15 phút',
      refund_amount = 0, refund_status = 'khong_hoan'
    where room_id = new.room_id
      and daterange(check_in, check_out, '[)') && daterange(new.check_in, new.check_out, '[)')
      and status = 'cho_thanh_toan'
      and created_at <= now() - interval '15 minutes'
      and nullif(pg_catalog.btrim(coalesce(receipt_url, '')), '') is null
      and id is distinct from new.id;
  return new;
end;
$$;

drop trigger if exists expire_holds_before_room_overlap on public.bookings;
create trigger expire_holds_before_room_overlap before insert or update on public.bookings
  for each row execute function public.expire_holds_before_room_overlap();

commit;
