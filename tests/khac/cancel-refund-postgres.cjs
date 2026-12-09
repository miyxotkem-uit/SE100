// #221: kiểm RPC confirm_booking_cancel_refund và trigger guard_refund_completion trên PostgreSQL WASM cục bộ.
// Không kết nối Supabase. Truyền đường dẫn package @electric-sql/pglite.
const assert = require('node:assert/strict');
const { taoDb, asRole, migration } = require('./booking-guest-rpc-pglite.cjs');

const manager = '00000000-0000-4000-8000-000000000001';
const staff = '00000000-0000-4000-8000-000000000002';

async function main() {
  const db = await taoDb(process.argv[2]);
  try {
    for (const file of ['20261106_reviews.sql', '20261107_review_rpc.sql', '20261109_kiem_chuoi_trang.sql']) {
      await db.exec(migration(file));
    }
    await db.exec('alter table public.bookings drop column completed_at');
    for (const file of ['20261128_booking_undo.sql', '20261128_booking_guest_ui.sql',
      '20261130_booking_guest_receipt_status.sql', '20261130_guest_undo_refund_details.sql',
      '20261209_confirm_cancel_refund.sql']) {
      await db.exec(migration(file));
    }
    await db.query("insert into auth.users(id, raw_app_meta_data) values ($1, '{\"role\":\"manager\"}'), ($2, '{\"role\":\"staff\"}')", [manager, staff]);
    const claims = (uid, role) => ({ sub: uid, app_metadata: { role } });
    const asManager = (sql, args) => asRole(db, 'authenticated', claims(manager, 'manager'), sql, args);
    const asStaff = (sql, args) => asRole(db, 'authenticated', claims(staff, 'staff'), sql, args);
    const asGuest = (sql, args) => asRole(db, 'anon', {}, sql, args);
    const rejects = (promise, code, message) => assert.rejects(promise,
      (error) => error.code === code && (!message || error.message === message));
    const snapshot = (id) => db.query(`select status, refund_status, refund_amount, refund_completed_at,
      refund_transaction_code from public.bookings where id = $1`, [id]).then(({ rows }) => rows[0]);
    const confirm = 'select public.confirm_booking_cancel_refund($1, $2) as result';
    const cancel = 'select public.cancel_guest_booking($1, $2, $3, $4) as result';
    const account = 'select public.submit_guest_refund_account($1, $2, $3, $4, $5) as result';
    const insert = (code, phone, status, deposit, offset) => db.query(`
      insert into public.bookings (booking_code, guest_name, guest_phone, room_id, room_ids, check_in, check_out,
        status, total_price, deposit_paid, deposit_percent)
      values ($1, 'Khách thử', $2, 'nook2', array['nook2'], current_date + $5::int, current_date + $5::int + 1,
        $3, 3000000, $4, 30) returning id`, [code, phone, status, deposit, offset]).then(({ rows }) => rows[0].id);

    // Khách hủy đúng BR-01 (trên 72 giờ, hoàn 100% tiền đã trả).
    const id = await insert('R221-OK', '0900000221', 'da_dat', 900000, 10);
    assert.equal((await asGuest(cancel, ['R221-OK', '0900000221', 'Đổi lịch', false])).rows[0].result.refund_amount, 900000);

    // Chưa tiếp nhận tài khoản hoàn: từ chối cụ thể, đơn không đổi.
    let before = await snapshot(id);
    await rejects(asManager(confirm, [id, 'FT221']), 'PT409', 'REFUND_ACCOUNT_NOT_RECEIVED');
    assert.deepEqual(await snapshot(id), before);

    await asGuest(account, ['R221-OK', '0900000221', 'ACB', '123456789', 'KHACH THU']);
    before = await snapshot(id);
    assert.equal(before.refund_status, 'da_tiep_nhan_tai_khoan');

    // staff và anon bị CSDL từ chối, cả qua RPC lẫn ghi thẳng bảng.
    await rejects(asStaff(confirm, [id, 'FT221']), '42501', 'FORBIDDEN');
    await rejects(asGuest(confirm, [id, 'FT221']), '42501');
    await rejects(asStaff("update public.bookings set refund_status = 'da_hoan_tien' where id = $1", [id]), '42501', 'FORBIDDEN');
    await rejects(asStaff("update public.bookings set refund_status = 'refunded' where id = $1", [id]), '42501', 'FORBIDDEN');
    await rejects(asStaff("update public.bookings set refund_transaction_code = 'GIA' where id = $1", [id]), '42501', 'FORBIDDEN');
    await rejects(asManager("update public.bookings set refund_status = 'da_hoan_tien', refund_transaction_code = 'GIA', refund_completed_at = now() where id = $1", [id]), '42501', 'FORBIDDEN');
    await asGuest("update public.bookings set refund_status = 'da_hoan_tien' where id = $1", [id]).catch(() => {});
    assert.deepEqual(await snapshot(id), before);

    // Thiếu mã giao dịch.
    await rejects(asManager(confirm, [id, ' \t ']), '22023', 'INVALID_REFUND');
    await rejects(asManager(confirm, [id, null]), '22023', 'INVALID_REFUND');
    assert.deepEqual(await snapshot(id), before);

    // Quản lý xác nhận hợp lệ.
    const result = (await asManager(confirm, [id, ' FT221 '])).rows[0].result;
    assert.equal(result.refund_status, 'da_hoan_tien');
    assert.equal(result.refund_transaction_code, 'FT221');
    const paid = await snapshot(id);
    assert.equal(paid.status, 'da_huy');
    assert.equal(paid.refund_status, 'da_hoan_tien');
    assert.equal(paid.refund_transaction_code, 'FT221');
    assert.ok(paid.refund_completed_at instanceof Date);
    assert.equal(paid.refund_amount, '900000');

    // Đã hoàn: không ghi đè mã giao dịch cũ, kể cả ghi thẳng.
    await rejects(asManager(confirm, [id, 'FT221-LAN-2']), 'PT409', 'REFUND_ALREADY_COMPLETED');
    await rejects(asStaff("update public.bookings set refund_status = 'da_tiep_nhan_tai_khoan' where id = $1", [id]), '42501', 'FORBIDDEN');
    assert.deepEqual(await snapshot(id), paid);

    // Trang tra cứu của khách thấy khoản hoàn đã hoàn tất.
    const lookup = (await asGuest(`select refund_status, refund_transaction_code, refund_completed_at
      from public.get_booking_for_guest($1, $2)`, ['R221-OK', '0900000221'])).rows;
    assert.equal(lookup.length, 1);
    assert.equal(lookup[0].refund_status, 'da_hoan_tien');
    assert.equal(lookup[0].refund_transaction_code, 'FT221');
    assert.ok(lookup[0].refund_completed_at);

    // refund_amount = 0: hủy lượt giữ chỗ chưa trả tiền.
    const hold = await insert('R221-ZERO', '0900000222', 'cho_thanh_toan', 0, 20);
    assert.equal((await asGuest(cancel, ['R221-ZERO', '0900000222', 'Đặt lại', true])).rows[0].result.refund_amount, 0);
    before = await snapshot(hold);
    await rejects(asManager(confirm, [hold, 'FT222']), 'PT409', 'NO_REFUND_AMOUNT');
    assert.deepEqual(await snapshot(hold), before);

    // Đơn cũ mang giá trị da_nhan_tai_khoan (đã tiếp nhận tài khoản theo guard_refund_account_once) vẫn xác nhận được.
    const legacy = await insert('R221-LEGACY', '0900000226', 'da_dat', 900000, 40);
    await asGuest(cancel, ['R221-LEGACY', '0900000226', 'Đổi lịch', false]);
    await db.query("update public.bookings set refund_status = 'da_nhan_tai_khoan', refund_bank = 'ACB', refund_account_number = '123456789', refund_account_holder = 'KHACH THU' where id = $1", [legacy]);
    assert.equal((await asManager(confirm, [legacy, 'FT226'])).rows[0].result.refund_status, 'da_hoan_tien');
    assert.equal((await snapshot(legacy)).refund_transaction_code, 'FT226');

    // Đơn chưa hủy.
    const live = await insert('R221-LIVE', '0900000223', 'da_dat', 900000, 30);
    await rejects(asManager(confirm, [live, 'FT223']), 'PT409', 'INVALID_REFUND_STATUS');
    await rejects(asManager(confirm, ['00000000-0000-4000-8000-0000000000ff', 'FT224']), 'PT404', 'BOOKING_NOT_FOUND');

    // Luồng TD-13 vẫn xác nhận thực hoàn được khi có trigger mới.
    const done = (await db.query(`
      insert into public.bookings (booking_code, guest_name, guest_phone, room_id, check_in, check_out, status,
        actual_check_out, deposit_paid, additional_paid)
      values ('R221-UNDO', 'Khách thử', '0900000225', 'nook1', current_date - 5, current_date - 3, 'da_nhan_phong',
        null, 1200000, 0) returning id`)).rows[0].id;
    await asStaff("update public.bookings set status = 'da_tra_phong' where id = $1", [done]);
    await asManager('select public.undo_completed_booking($1, $2)', [done, 'Điều chỉnh']);
    await asGuest(account, ['R221-UNDO', '0900000225', 'ACB', '987654', 'KHACH THU']);
    await rejects(asManager(confirm, [done, 'FT225']), 'PT409', 'INVALID_REFUND_STATUS');
    await asManager('select public.confirm_booking_undo_refund($1, $2, $3, $4)', [done, 'FT225', 0, null]);
    assert.equal((await snapshot(done)).refund_status, 'da_hoan_tien');

    console.log('#221 PostgreSQL offline: quyền manager, từ chối staff/anon, các ca từ chối, ghi mã giao dịch, tra cứu khách và luồng TD-13 đều đạt.');
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
