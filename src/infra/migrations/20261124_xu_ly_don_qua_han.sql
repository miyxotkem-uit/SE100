-- #131 (C8). Áp sau 20261118_rooms_ban_sao.sql (cần guard_manager_transfer của 20261118_transfer_receipts.sql).
-- Hold quá hạn chỉ được dọn khi cùng SĐT/phòng có giao dịch mới; pg_cron gọi hàm này mỗi phút để không cần ai bấm tay.
-- Dịch trangThaiQuaHan (chinh-sach-dat-phong.ts) và DatPhongUseCase.xuLyDonQuaHan sang SQL, mốc theo Asia/Ho_Chi_Minh.
-- Khác JS có chủ ý: đơn cho_thanh_toan đã có biên nhận không bị hủy (giống expire_holds_before_open_limit);
-- không ghi completed_at (C3: trigger của #147 ghi; CSDL thật chưa có cột);
-- đơn đã có actual_check_in (đã nhận phòng nhưng trạng thái chưa đồng bộ) giữ nguyên, JS chưa kiểm điều này.
begin;

create or replace function public.xu_ly_don_qua_han(p_now timestamptz default now())
returns table(ma_don text, trang_thai text, canh_bao text)
language plpgsql security definer set search_path = '' as $$
declare
  d record;
  v_next text;
  v_warn text;
  v_gio_tra time;
begin
  -- Lượt chồng (cron chậm, gọi tay) thì lượt sau bỏ qua; lượt đang chạy xử lý cùng tập đơn.
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('xu_ly_don_qua_han', 0)) then
    return;
  end if;
  for d in
    select * from public.bookings b
    where b.status in ('cho_thanh_toan', 'cho_duyet_coc', 'da_dat')
    order by b.created_at, b.id
    -- Đơn đang bị giao dịch khác giữ thì để lượt sau.
    for update of b skip locked
  loop
    v_next := null;
    v_warn := null;
    if d.status = 'cho_thanh_toan' then
      if d.created_at is null then
        v_warn := 'Dữ liệu đơn không hợp lệ, cần quản lý xác minh: Thời điểm giữ phòng không hợp lệ';
      elsif p_now >= d.created_at + interval '15 minutes' and coalesce(d.receipt_url, '') !~ '\S' then
        v_next := 'da_huy';
      end if;
    elsif d.actual_check_in is not null then
      -- #131 chỉ tự chuyển đơn chưa nhận phòng; không tự no_show/da_tra_phong đơn khách đã đến.
      null;
    elsif d.deposit_percent is null or d.deposit_percent not in (30, 100) then
      v_warn := 'Thiếu tỷ lệ thanh toán, cần quản lý xác minh';
    elsif (d.benefit is not null and d.benefit not in ('nhan_som', 'tra_muon'))
      or (d.deposit_percent = 30 and d.benefit is not null) then
      v_warn := 'Dữ liệu đơn không hợp lệ, cần quản lý xác minh: Chỉ khách trả đủ 100% được chọn một quyền lợi';
    elsif (d.deposit_percent = 30 and d.check_in is null) or (d.deposit_percent = 100 and d.check_out is null) then
      v_warn := 'Dữ liệu đơn không hợp lệ, cần quản lý xác minh: Ngày không hợp lệ';
    elsif d.deposit_percent = 30 then
      -- Đúng 18:00 chưa chuyển, giống mốc "bayGio > 18:00" ở JS và guard_manager_transfer.
      if p_now > (d.check_in + time '18:00') at time zone 'Asia/Ho_Chi_Minh' then
        v_next := 'no_show';
      end if;
    else
      -- gioTraPhong: 13:00 chỉ khi tra_muon và đã trả đủ; đơn chờ duyệt xét theo tỷ lệ đã khai.
      v_gio_tra := case when d.benefit = 'tra_muon' and (d.status = 'cho_duyet_coc'
          or (d.total_price > 0 and d.total_price = trunc(d.total_price)
            and d.total_price <= 9007199254740991 and d.deposit_paid = d.total_price))
        then time '13:00' else time '12:00' end;
      if p_now >= (d.check_out + v_gio_tra) at time zone 'Asia/Ho_Chi_Minh' then
        v_next := 'da_tra_phong';
      end if;
    end if;

    if v_next is not null then
      begin
        if v_next = 'da_tra_phong' then
          -- Không ghi actual_check_in/out: không tạo dữ liệu nhận/trả phòng giả.
          update public.bookings set status = v_next where id = d.id;
        else
          update public.bookings
            set status = v_next, cancelled_at = p_now,
              cancellation_reason = case when v_next = 'no_show'
                then 'Không đến sau 18:00, đơn cọc 30%' else 'Hết hạn giữ phòng 15 phút' end,
              refund_amount = 0, refund_status = 'khong_hoan'
            where id = d.id;
        end if;
        ma_don := d.booking_code; trang_thai := v_next; canh_bao := null;
        return next;
      exception when others then
        -- Một đơn bị trigger từ chối không được chặn cả lượt; báo để quản lý xem.
        v_warn := 'Không chuyển được trạng thái, cần quản lý xác minh: ' || sqlerrm;
      end;
    end if;
    if v_warn is not null then
      -- pg_cron bỏ kết quả select; ghi vào log Postgres (Dashboard → Logs → Postgres, tìm "xu_ly_don_qua_han").
      raise warning 'xu_ly_don_qua_han %: %', d.booking_code, v_warn;
      ma_don := d.booking_code; trang_thai := d.status; canh_bao := v_warn;
      return next;
    end if;
  end loop;
end;
$$;

-- Chỉ vai trò chạy pg_cron (postgres, chủ hàm) được gọi.
revoke all on function public.xu_ly_don_qua_han(timestamptz) from public, anon, authenticated, service_role;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    raise notice 'Không có pg_cron: đã tạo hàm, chưa tạo lịch';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  -- Cùng tên thì cron.schedule cập nhật job cũ, chạy lại migration không sinh job thứ hai.
  perform cron.schedule('xu-ly-don-qua-han', '* * * * *', 'select public.xu_ly_don_qua_han()');
end;
$$;

commit;
