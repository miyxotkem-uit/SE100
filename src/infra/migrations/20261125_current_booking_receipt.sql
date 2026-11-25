-- #173: một vị trí lưu biên nhận mỗi đơn. Áp sau 20261118_transfer_receipts.sql.
begin;

alter table public.bookings add column if not exists receipt_upload_id uuid;

update storage.buckets
set public = false, file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf']
where id = 'booking-receipts';

do $$
begin
  if not exists (
    select 1 from storage.buckets b where b.id = 'booking-receipts'
      and coalesce(to_jsonb(b) ->> 'versioning_status', 'DISABLED') = 'DISABLED'
  ) then
    raise exception 'Bucket booking-receipts phải có và không lưu lịch sử phiên bản';
  end if;
end;
$$;

-- Hàm này vẫn chấp nhận đường dẫn UUID cho các đơn đã gửi trước #173.
create or replace function booking_receipts_private.path_matches_booking(booking_code text, object_name text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(object_name ~ '^[^/]+/(receipt|[0-9a-f-]{36}\.(jpg|png|pdf))$'
    and split_part(object_name, '/', 1) = booking_code, false);
$$;

create or replace function booking_receipts_private.receipt_upload_allowed(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select object_name = split_part(object_name, '/', 1) || '/receipt'
    and (select count(*) = 1 from public.bookings b
      where b.booking_code = split_part(object_name, '/', 1)
        and b.status = 'cho_thanh_toan'
        and b.created_at <= now() and b.created_at > now() - interval '15 minutes');
$$;

-- SELECT là một phần của UPSERT. Giới hạn quyền đó đúng thao tác upload,
-- để khách không thể đọc, liệt kê, sao chép hoặc ký URL đọc tệp.
drop policy if exists booking_receipts_insert on storage.objects;
create policy booking_receipts_insert on storage.objects for insert to anon, authenticated
with check (bucket_id = 'booking-receipts'
  and storage.allow_only_operation('object.upload')
  and booking_receipts_private.receipt_upload_allowed(name));

create policy booking_receipts_upsert_select on storage.objects for select to anon, authenticated
using (bucket_id = 'booking-receipts'
  and storage.allow_only_operation('object.upload')
  and booking_receipts_private.receipt_upload_allowed(name));

create policy booking_receipts_upsert_update on storage.objects for update to anon, authenticated
using (bucket_id = 'booking-receipts'
  and storage.allow_only_operation('object.upload')
  and booking_receipts_private.receipt_upload_allowed(name))
with check (bucket_id = 'booking-receipts'
  and storage.allow_only_operation('object.upload')
  and booking_receipts_private.receipt_upload_allowed(name));

-- Khóa cùng dòng mà PATCH gửi biên nhận sẽ khóa. Storage kiểm lại khi hoàn
-- tất tệp, kể cả khi bước kiểm quyền upload ban đầu đã thành công.
create function booking_receipts_private.guard_current_receipt_object()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  booking_created_at timestamptz;
begin
  if new.bucket_id <> 'booking-receipts' or new.name !~ '^[^/]+/receipt$' then
    return new;
  end if;

  select b.created_at into strict booking_created_at
  from public.bookings b
  where b.booking_code = split_part(new.name, '/', 1)
    and b.status = 'cho_thanh_toan'
  for no key update;

  if booking_created_at is null or booking_created_at > clock_timestamp()
    or booking_created_at <= clock_timestamp() - interval '15 minutes' then
    raise exception 'Đơn không còn trong thời gian giữ chỗ';
  end if;
  -- Storage có thể thử quyền với metadata sơ bộ, chưa có kích thước thực.
  if (new.metadata ->> 'size')::bigint not between 1 and 10485760 then
    raise exception 'Biên nhận vượt giới hạn dung lượng';
  end if;
  if new.metadata ? 'size' and (
    new.metadata ->> 'mimetype' is null
    or new.metadata ->> 'mimetype' not in ('image/jpeg', 'image/png', 'application/pdf')
    or coalesce(new.user_metadata ->> 'receipt_upload_id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) then
    raise exception 'Thiếu định dạng hoặc mã lượt tải biên nhận hợp lệ';
  end if;
  return new;
exception
  when no_data_found or too_many_rows then
    raise exception 'Đơn không còn chờ thanh toán hoặc mã đơn không duy nhất';
end;
$$;
revoke all on function booking_receipts_private.guard_current_receipt_object() from public;
create trigger guard_current_receipt_object
before insert or update of name, bucket_id, metadata, user_metadata, version on storage.objects
for each row execute function booking_receipts_private.guard_current_receipt_object();

create function booking_receipts_private.guard_current_receipt_submission()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.receipt_upload_id is not null or new.receipt_url ~ '^[^/]+/receipt$' then
      raise exception 'Chỉ được gửi biên nhận sau khi giữ chỗ';
    end if;
    return new;
  end if;

  if old.status = 'cho_thanh_toan' and new.status = 'cho_duyet_coc' then
    if new.receipt_url is distinct from old.booking_code || '/receipt'
      or new.receipt_upload_id is null
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'booking-receipts' and o.name = new.receipt_url
          and o.user_metadata ->> 'receipt_upload_id' = new.receipt_upload_id::text
          and (o.metadata ->> 'size')::bigint between 1 and 10485760
          and o.metadata ->> 'mimetype' in ('image/jpeg', 'image/png', 'application/pdf')
      ) then
      raise exception 'RECEIPT_UPLOAD_CHANGED';
    end if;
  elsif new.receipt_upload_id is distinct from old.receipt_upload_id
    or ((old.receipt_upload_id is not null or new.receipt_url ~ '^[^/]+/receipt$')
      and (new.receipt_url is distinct from old.receipt_url
        or new.booking_code is distinct from old.booking_code)) then
    raise exception 'Không được đổi biên nhận đã gửi';
  end if;
  return new;
end;
$$;
revoke all on function booking_receipts_private.guard_current_receipt_submission() from public;
create trigger guard_current_receipt_submission
before insert or update of status, receipt_url, receipt_upload_id, booking_code on public.bookings
for each row execute function booking_receipts_private.guard_current_receipt_submission();

commit;
