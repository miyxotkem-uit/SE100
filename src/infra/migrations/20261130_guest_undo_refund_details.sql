-- #193: Trả hai trường quyết toán của đơn hoàn tác sau khi kiểm mã đơn và số điện thoại.
-- Áp sau 20261128_booking_undo.sql và 20261130_booking_guest_receipt_status.sql.
-- PostgreSQL cần tạo lại hàm khi đổi kiểu kết quả.
begin;

drop function public.get_booking_for_guest(text, text);

create function public.get_booking_for_guest(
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
  total_price numeric,
  deposit_paid numeric,
  deposit_percent integer,
  benefit text,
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
  masked_email text,
  has_receipt boolean,
  additional_paid numeric,
  refund_deduction_reason text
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
  total_price := v_b.total_price;
  deposit_paid := v_b.deposit_paid;
  deposit_percent := v_b.deposit_percent;
  benefit := v_b.benefit;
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
  has_receipt := coalesce(v_b.receipt_url, '') ~ '\S';
  if v_b.status = 'da_hoan_tac' then
    additional_paid := v_b.additional_paid;
    refund_deduction_reason := v_b.refund_deduction_reason;
  end if;
  return next;
end;
$$;

revoke all on function public.get_booking_for_guest(text, text) from public, anon, authenticated;
grant execute on function public.get_booking_for_guest(text, text) to anon, authenticated;

commit;
