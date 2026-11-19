const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { PGlite } = require('@electric-sql/pglite')

const sql = (path) => fs.readFileSync(path, 'utf8')
const migrations = 'src/infra/migrations/'
const settlement = sql(migrations + '20261118_staff_booking_settlement.sql')
const settlementGuard = sql(migrations + '20261118_staff_booking_settlement_guard.sql')

test('BR-03: khách giữ được luồng đặt đơn, chỉ nhân viên được lưu phụ thu và đường dẫn ảnh', async () => {
  const db = new PGlite()
  try {
    await db.exec(sql('src/infra/schema.sql'))
    await db.exec(sql(migrations + '20261028_booking_additional_fee.sql'))
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql
        AS $$SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb$$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.bookings TO anon, authenticated;
    `)
    await db.exec(sql(migrations + '20261029_manager_access.sql'))
    await db.exec(settlement)
    await db.exec(settlementGuard)
    await db.exec(settlementGuard)
    await db.exec('SET ROLE anon')
    const { rows: [{ id, ...initial }] } = await db.query(`
      INSERT INTO bookings(guest_name, guest_phone, check_in, check_out, status,
                           room_price, total_price, deposit_percent, deposit_paid)
      VALUES ('fixture', '0000000000', DATE '2026-11-20', DATE '2026-11-21', 'da_dat',
              1000000, 1000000, 30, 300000)
      RETURNING id, identity_path, early_checkin_fee, late_checkout_fee, additional_fee, additional_paid
    `)
    assert.deepEqual(initial, {
      identity_path: null, early_checkin_fee: '0', late_checkout_fee: '0', additional_fee: '0', additional_paid: '0',
    })
    await assert.rejects(
      db.query('UPDATE bookings SET early_checkin_fee = 100000 WHERE id = $1', [id]),
      { code: '42501' },
    )
    await db.exec(`SET ROLE authenticated;
      SET request.jwt.claims = '{"app_metadata":{"role":"customer"},"user_metadata":{"role":"staff"}}';
    `)
    await assert.rejects(
      db.query('UPDATE bookings SET additional_paid = 100000 WHERE id = $1', [id]),
      { code: '42501' },
    )
    await assert.rejects(
      db.exec(`INSERT INTO bookings(guest_name, guest_phone, check_in, check_out, identity_path)
        VALUES ('fixture', '0000000000', DATE '2026-11-20', DATE '2026-11-21', 'fixture/identity.png')`),
      { code: '42501' },
    )
    await db.exec(`SET request.jwt.claims = '{"app_metadata":{"role":"staff"}}'`)
    const { rows: [arrival] } = await db.query(`
      UPDATE bookings
      SET status = 'da_nhan_phong', actual_check_in = '2026-11-20T13:00:00+07:00',
          identity_path = 'fixture/identity.png', early_checkin_fee = 300000
      WHERE id = $1 AND status = 'da_dat'
      RETURNING status, identity_path, early_checkin_fee
    `, [id])
    assert.deepEqual(arrival, {
      status: 'da_nhan_phong', identity_path: 'fixture/identity.png', early_checkin_fee: '300000',
    })
    const { rows: [departure] } = await db.query(`
      UPDATE bookings
      SET status = 'da_tra_phong', actual_check_out = '2026-11-21T13:00:00+07:00',
          late_checkout_fee = 500000, additional_fee = 50000, additional_paid = 1550000
      WHERE id = $1 AND status = 'da_nhan_phong'
      RETURNING status, early_checkin_fee, late_checkout_fee, additional_fee, additional_paid, deposit_paid
    `, [id])
    assert.deepEqual(departure, {
      status: 'da_tra_phong', early_checkin_fee: '300000', late_checkout_fee: '500000',
      additional_fee: '50000', additional_paid: '1550000', deposit_paid: '300000',
    })
    await db.exec('SET ROLE anon')
    await assert.rejects(
      db.query('UPDATE bookings SET additional_fee = 0 WHERE id = $1', [id]),
      { code: '42501' },
    )
    await assert.rejects(
      db.exec(`INSERT INTO bookings(guest_name, guest_phone, check_in, check_out, additional_fee)
        VALUES ('fixture', '0000000000', DATE '2026-11-20', DATE '2026-11-21', 50000)`),
      { code: '42501' },
    )
    const { rows: [stored] } = await db.query('SELECT additional_fee FROM bookings WHERE id = $1', [id])
    assert.equal(stored.additional_fee, '50000')
  } finally {
    await db.close()
  }
})

test('migration có thể chạy lại và giữ phí đã lưu trên bảng có sẵn một phần', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE TABLE public.bookings (early_checkin_fee NUMERIC NOT NULL DEFAULT 0);
      INSERT INTO public.bookings(early_checkin_fee) VALUES (450000);
    `)
    await db.exec(settlement)
    await db.exec(settlement)
    const { rows } = await db.query('SELECT * FROM public.bookings')
    assert.deepEqual(rows, [{
      early_checkin_fee: '450000', identity_path: null, late_checkout_fee: '0', additional_paid: '0',
    }])
  } finally {
    await db.close()
  }
})
