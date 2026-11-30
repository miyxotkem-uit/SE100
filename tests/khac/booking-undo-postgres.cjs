// PostgreSQL WASM cục bộ. Truyền đường dẫn package PGlite.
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
    const fixture = (code, phone, status, actual) => db.query(
      'insert into public.bookings (booking_code, guest_name, guest_phone, room_id, check_in, check_out, status, actual_check_out, deposit_paid, additional_paid) ' +
      "values ($1, 'Khách thử', $2, 'nook1', current_date - 5, current_date - 3, $3, $4, 1200000, 60000) returning id",
      [code, phone, status, actual],
    ).then(({ rows }) => rows[0].id);
    const checkout = (await db.query("select now() - interval '48 hours' as ts")).rows[0].ts;
    const old = await fixture('TD13-OLD', '0900000061', 'da_tra_phong', checkout);
    const missing = await fixture('TD13-MISSING', '0900000062', 'da_tra_phong', null);
    const fresh = await fixture('TD13-FRESH', '0900000063', 'da_nhan_phong', null);
    await db.exec(migration('20261128_booking_undo.sql'));

    await db.query("insert into auth.users(id, raw_app_meta_data) values ($1, '{\"role\":\"manager\"}'), ($2, '{\"role\":\"staff\"}')", [manager, staff]);
    const claims = (uid, role) => ({ sub: uid, app_metadata: { role } });
    const asManager = (sql, args) => asRole(db, 'authenticated', claims(manager, 'manager'), sql, args);
    const asStaff = (sql, args) => asRole(db, 'authenticated', claims(staff, 'staff'), sql, args);
    const undo = 'select public.undo_completed_booking($1, $2) as result';
    const configure = 'select public.set_booking_undo_window($1) as result';
    const rejects = (promise, code, message) => assert.rejects(promise, (error) => error.code === code && (!message || error.message === message));

    const oldMarker = (await db.query('select completed_at from bookings where id = $1', [old])).rows[0];
    assert.equal(oldMarker.completed_at.getTime(), checkout.getTime());
    const reconcile = await asManager('select booking_id from public.booking_undo_reconciliation');
    assert.deepEqual(reconcile.rows.map((row) => row.booking_id), [missing]);
    await rejects(asManager(undo, [missing, 'Thiếu mốc']), 'PT409', 'MISSING_COMPLETED_AT');
    await rejects(asRole(db, 'anon', {}, undo, [old, 'Khách']), '42501');
    await rejects(asStaff(undo, [old, 'Nhân viên']), '42501', 'FORBIDDEN');
    await rejects(asStaff(configure, [1]), '42501', 'FORBIDDEN');
    await rejects(asManager(undo, [old, '\t\n']), '22023', 'REASON_REQUIRED');
    for (const value of [0, 31, 1.5, null]) {
      await rejects(asManager(configure, [value]), '22023', 'INVALID_WINDOW');
    }
    const setOne = (await asManager(configure, [1])).rows[0].result;
    assert.equal(setOne.previous_window_days, 7);
    await rejects(asManager(undo, [old, 'Quá hạn']), 'PT409', 'WINDOW_EXPIRED');
    assert.equal((await asManager(configure, [30])).rows[0].result.window_days, 30);

    const { token } = (await asManager('select public.review_create_invitation($1) as result', [old])).rows[0].result;
    const asGuest = (sql, args) => asRole(db, 'anon', {}, sql, args);
    await asGuest('select public.review_submit($1, $2, 5, $3)', ['TD13-OLD', token, 'Tốt']);
    assert.equal((await asGuest('select public.review_list() as result')).rows[0].result.total, 1);

    const result = (await asManager(undo, [old, ' Điều chỉnh quyết toán '])).rows[0].result;
    assert.equal(result.status, 'da_hoan_tac');
    assert.equal(result.refund_amount, 1260000);
    await rejects(asManager(undo, [old, 'Lần hai']), 'PT409', 'INVALID_STATUS');
    await rejects(asGuest("update public.bookings set status = 'da_huy' where id = $1", [old]), '42501');
    await rejects(asGuest("update public.bookings set refund_amount = 0 where id = $1", [old]), '42501');
    await rejects(asManager("update public.bookings set status = 'da_tra_phong' where id = $1", [old]), '42501');
    const audit = (await asManager('select reason, had_review_invitation from public.booking_undo_log where booking_id = $1', [old])).rows;
    assert.deepEqual(audit, [{ reason: 'Điều chỉnh quyết toán', had_review_invitation: true }]);
    const context = (await asGuest('select public.review_context($1, $2) as result', ['TD13-OLD', token])).rows[0].result;
    assert.equal(context.booking.undoneAt, result.undone_at);
    assert.equal(context.booking.status, 'da_hoan_tac');
    assert.equal((await asGuest('select public.review_list() as result')).rows[0].result.summary.count, 0);
    assert.equal((await db.query('select count(*)::int as n from public.reviews')).rows[0].n, 1);
    await rejects(asGuest('select public.review_submit($1, $2, 5, $3)', ['TD13-OLD', token, 'Tốt']), 'P0001', 'BOOKING_NOT_COMPLETED');

    await db.query("update public.bookings set refund_bank = 'Ngân hàng thử', refund_account_number = '123456', refund_account_holder = 'KHACH THU' where id = $1", [old]);
    const confirm = 'select public.confirm_booking_undo_refund($1, $2, $3, $4) as result';
    await rejects(asStaff(confirm, [old, 'RF-TD13', 1, 'Lý do']), '42501', 'FORBIDDEN');
    await rejects(asManager(confirm, [old, 'RF-TD13', 1, null]), '22023', 'INVALID_REFUND');
    await asManager(confirm, [old, 'RF-TD13', 10000, 'Điều chỉnh']);
    const paid = (await db.query('select refund_status, refund_amount, refund_deduction, deposit_paid, additional_paid from public.bookings where id = $1', [old])).rows[0];
    assert.deepEqual(paid, { refund_status: 'da_hoan_tien', refund_amount: '1260000', refund_deduction: '10000', deposit_paid: '1200000', additional_paid: '60000' });
    await rejects(asManager(confirm, [old, 'RF-TD13-2', 0, null]), 'PT409', 'INVALID_REFUND_STATUS');

    const completion = await asStaff("update public.bookings set status = 'da_tra_phong' where id = $1 returning completed_at", [fresh]);
    assert.ok(completion.rows[0].completed_at instanceof Date);
    if (process.argv.includes('--ui')) {
      const held = (await db.query(`
        insert into public.bookings(booking_code, guest_name, guest_phone, room_id, room_ids, check_in, check_out, status, deposit_paid, deposit_percent)
        values ('TD13-HOLD', 'Khách thử', '0900000064', 'nook2', array['nook2'], current_date+2, current_date+4, 'cho_thanh_toan', 0, 30) returning id
      `)).rows[0].id;
      assert.equal((await asGuest('select status from public.bookings where id=$1', [held])).rows[0].status, 'cho_thanh_toan');
      await db.exec(migration('20261128_booking_guest_ui.sql'));
      await db.exec(migration('20261130_booking_guest_receipt_status.sql'));
      const lookupGuest = (code, phone) => asGuest('select * from public.get_booking_for_guest($1, $2)', [code, phone]);
      const receiptCases = [
        ['FR04-NONE', null, false],
        ['FR04-WHITE', ' \t\n', false],
        ['FR04-SENT', 'FR04-SENT/12345678-1234-4234-8234-123456789abc.png', true],
      ];
      const receiptPhone = '0900000068';
      const beforeRefundDetails = [];
      for (const [code, receiptUrl, hasReceipt] of receiptCases) {
        await db.query(`
          insert into public.bookings (booking_code, room_id, guest_name, guest_phone, check_in, check_out, status, receipt_url)
          values ($1, 'nook1', 'Khách thử', $2, current_date + 5, current_date + 6, 'da_huy', $3)
        `, [code, receiptPhone, receiptUrl]);
        const { rows: [row] } = await lookupGuest(code, receiptPhone);
        assert.equal(row.has_receipt, hasReceipt, code);
        beforeRefundDetails.push(row);
      }

      await db.exec(migration('20261130_guest_undo_refund_details.sql'));
      for (const previous of beforeRefundDetails) {
        const { rows } = await lookupGuest(previous.booking_code, receiptPhone);
        assert.deepEqual(rows, [{ ...previous, additional_paid: null, refund_deduction_reason: null }]);
        assert.equal(Object.hasOwn(rows[0], 'receipt_url'), false);
        assert.equal(Object.hasOwn(rows[0], 'receipt_upload_id'), false);
      }
      assert.deepEqual((await lookupGuest('FR04-SENT', '0900000069')).rows, []);

      const lookupRefund = `select status, deposit_paid, additional_paid, refund_amount,
        refund_deduction, refund_deduction_reason, masked_refund_account_number
        from public.get_booking_for_guest($1, $2)`;
      assert.deepEqual((await asGuest(lookupRefund, ['TD13-OLD', '0900000062'])).rows, []);
      assert.deepEqual((await asGuest(lookupRefund, ['TD13-OLD', '0900 000 061'])).rows, [{
        status: 'da_hoan_tac', deposit_paid: '1200000', additional_paid: '60000',
        refund_amount: '1260000', refund_deduction: '10000',
        refund_deduction_reason: 'Điều chỉnh', masked_refund_account_number: '•••• 3456',
      }]);
      await rejects(asGuest('select status from public.bookings where id=$1', [held]), '42501');
      await rejects(asGuest("update public.bookings set status='da_huy' where id=$1", [old]), '42501');
      const cancel = 'select public.cancel_guest_booking($1,$2,$3,$4) as result';
      await rejects(asGuest(cancel, ['TD13-HOLD', '0900000065', 'Thử', true]), 'PT404', 'BOOKING_NOT_FOUND');
      assert.equal((await asGuest(cancel, ['TD13-HOLD', '0900000064', 'Khách hủy lượt giữ chỗ để đặt lại', true])).rows[0].result.refund_amount, 0);
      assert.deepEqual((await asGuest(lookupRefund, ['TD13-HOLD', '0900000064'])).rows, [{
        status: 'da_huy', deposit_paid: '0', additional_paid: null, refund_amount: '0',
        refund_deduction: '0', refund_deduction_reason: null, masked_refund_account_number: '',
      }]);
      await rejects(asGuest(cancel, ['TD13-OLD', '0900000061', 'Thử', false]), 'PT409', 'BOOKING_CANCEL_NOT_ALLOWED');
      await db.query(`
        insert into public.bookings (booking_code, guest_name, guest_phone, room_id, check_in, check_out,
          status, total_price, deposit_paid, deposit_percent)
        values ('BR01-CANCEL', 'Khách thử', '0900000067', 'nook2', current_date + 7, current_date + 8,
          'da_dat', 3000000, 900000, 30)
      `);
      const normalCancel = (await asGuest(cancel, ['BR01-CANCEL', '0900000067', 'Đổi lịch', false])).rows[0].result;
      assert.equal(normalCancel.refund_amount, 900000);
      assert.deepEqual((await asGuest(lookupRefund, ['BR01-CANCEL', '0900000067'])).rows, [{
        status: 'da_huy', deposit_paid: '900000', additional_paid: null, refund_amount: '900000',
        refund_deduction: '0', refund_deduction_reason: null, masked_refund_account_number: '',
      }]);
      for (const [index, status, deposit] of [
        [0, 'da_dat', 0], [1, 'da_dat', null], [2, 'cho_thanh_toan', 300000],
      ]) {
        const code = `BR01-INVALID-${index}`;
        const phone = `090000007${index}`;
        await db.query(`
          insert into public.bookings (booking_code, guest_name, guest_phone, room_id, check_in, check_out, status, deposit_paid)
          values ($1, 'Khách thử', $2, 'nook2', current_date + 10 + $3::int * 2, current_date + 11 + $3::int * 2, $4, $5)
        `, [code, phone, index, status, deposit]);
        const snapshot = () => asStaff(`
          select status, deposit_paid, refund_amount, refund_deduction, refund_status, cancelled_at
          from public.bookings where booking_code = $1
        `, [code]).then(({ rows }) => rows[0]);
        const before = await snapshot();
        await rejects(asGuest(cancel, [code, phone, 'Thử', false]), 'PT409', 'BOOKING_CANCEL_NOT_ALLOWED');
        assert.deepEqual(await snapshot(), before);
      }
      const guestAccount = 'select public.submit_guest_refund_account($1,$2,$3,$4,$5) as result';
      await rejects(asGuest(guestAccount, ['TD13-OLD', '0900000061', 'ACB', '987654', 'KHACH THU']), 'P0001');
      await asManager(undo, [fresh, 'Thử luồng hoàn sau bật policy']);
      const account = (await asGuest(guestAccount, ['TD13-FRESH', '0900000063', 'ACB', '987654', 'KHACH THU'])).rows[0].result;
      assert.equal(account.masked_refund_account_number, '•••• 7654');
      assert.deepEqual((await asGuest(lookupRefund, ['TD13-FRESH', '0900000063'])).rows, [{
        status: 'da_hoan_tac', deposit_paid: '1200000', additional_paid: '60000',
        refund_amount: '1260000', refund_deduction: '0',
        refund_deduction_reason: null, masked_refund_account_number: '•••• 7654',
      }]);
      const late = await fixture('TD13-LATE', '0900000066', 'da_dat', null);
      await rejects(asGuest(cancel, ['TD13-LATE', '0900000066', 'Quá giờ', false]), 'PT409', 'BOOKING_CANCEL_NOT_ALLOWED');
      const lateOrder = (await asStaff('select status, refund_amount from public.bookings where id=$1', [late])).rows[0];
      assert.deepEqual(lateOrder, { status: 'da_dat', refund_amount: '0' });
      console.log('#197 → #199 PostgreSQL offline: giữ hợp đồng tra cứu và cờ biên nhận, không trả đường dẫn, kiểm hoàn tác và hủy thường theo BR-01 đều đạt.');
      console.log('UI chung PostgreSQL offline: quyền sau đổi policy, hủy giữ chỗ, hủy quá hạn, từ chối cọc sai BR-01 và nhận tài khoản TD-13 đều đạt.');
    }
    console.log('TD-13 PostgreSQL offline: migration, quyền, khung, hoàn tiền, đánh giá và mốc hoàn tất đều đạt.');
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
