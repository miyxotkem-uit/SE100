// #132 (phần CSDL): kiểm Given–When–Then của 3 RPC khách trong PGlite, không kết nối Supabase.
// Chạy: node tests/khac/booking-guest-rpc-postgres.cjs tmp/td02-pglite/node_modules/@electric-sql/pglite
const assert = require('node:assert/strict')
const { taoDb, asRole, migration } = require('./booking-guest-rpc-pglite.cjs')

const MANAGER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const isoDaysFromToday = (offsetDays) => {
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000)
  vnNow.setUTCDate(vnNow.getUTCDate() + offsetDays)
  return vnNow.toISOString().slice(0, 10)
}

async function main() {
  const db = await taoDb(process.argv[2])
  let passed = 0
  let failed = 0

  const resetFixtures = async () => {
    await db.exec('delete from public.booking_override_grants')
    await db.exec('delete from public.bookings')
    await db.exec('delete from storage.objects')
    await db.exec("update public.rooms set is_active = true, fetched_at = now() - interval '5 minutes'")
    await db.query(
      `insert into auth.users (id, raw_app_meta_data)
       values ($1, '{"role":"manager"}'::jsonb)
       on conflict (id) do nothing`,
      [MANAGER_ID],
    )
  }

  const check = async (label, run) => {
    await resetFixtures()
    try {
      await run()
      passed++
      console.log(`PASS ${label}`)
    } catch (error) {
      failed++
      console.log(`FAIL ${label}\n  ${error.stack || error.message}`)
    }
  }

  try {
    await check('Migration chạy lại (idempotent) không lỗi', async () => {
      await db.exec(migration('20261128_booking_guest_rpc.sql'))
    })
    await db.exec(migration('20261130_booking_guest_receipt_status.sql'))

    await check('C6 RPC đọc đơn: đúng mã + SĐT trả cột hiển thị đã che email/STK, ẩn PII', async () => {
      const checkIn = isoDaysFromToday(5)
      const checkOut = isoDaysFromToday(7)
      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, guest_email, guest_note,
          check_in, check_out, nights, guests_count, room_price, total_price, deposit_paid, deposit_percent,
          payment_method, status, cancelled_at, cancellation_reason, refund_amount, refund_deduction,
          refund_status, refund_bank, refund_account_number, refund_account_holder, refund_received_at,
          smart_lock_code, identity_path
        ) values (
          'KNOCK-READ-1', 'nook1', array['nook1'], 'Nguyen Van Bi Mat', '0900000001', 'khachhang@example.com', 'Ghi chu noi bo',
          $1::date, $2::date, 2, 2, 1200000, 2400000, 720000, 30,
          'vnpay', 'da_huy', now(), 'Khách đổi lịch', 720000, 0,
          'da_tiep_nhan_tai_khoan', 'VCB', '0123456789', 'NGUYEN VAN BI MAT', now(),
          'LOCK-9999', 'id-1/secret.jpg'
        )`,
        [checkIn, checkOut],
      )

      const { rows } = await asRole(
        db,
        'anon',
        {},
        "select * from public.get_booking_for_guest('KNOCK-READ-1', '0900 000 001')",
      )
      assert.equal(rows.length, 1)
      const row = rows[0]
      assert.equal(row.booking_code, 'KNOCK-READ-1')
      assert.equal(row.status, 'da_huy')
      assert.equal(row.has_receipt, false)
      assert.equal(Number(row.total_price), 2400000)
      assert.equal(Number(row.refund_amount), 720000)
      assert.equal(row.refund_bank, 'VCB')
      assert.equal(row.masked_refund_account_number, '•••• 6789')
      assert.equal(row.masked_email, 'k•••@example.com')
      for (const forbidden of [
        'guest_name', 'guest_phone', 'guest_email', 'guest_note',
        'refund_account_number', 'smart_lock_code', 'identity_path',
        'admin_override_by', 'admin_override_reason',
        'room_price', 'payment_method', 'created_at', 'receipt_url', 'receipt_upload_id',
      ]) {
        assert.equal(Object.hasOwn(row, forbidden), false, `Không được trả cột ${forbidden}`)
      }
    })

    await check('#171 RPC chỉ trả cờ biên nhận, bỏ qua chuỗi trắng', async () => {
      const read = (code, phone) => asRole(db, 'anon', {},
        'select * from public.get_booking_for_guest($1, $2)', [code, phone])
      await db.query(
        `insert into public.bookings (booking_code, room_id, guest_name, guest_phone, check_in, check_out, status, receipt_url)
          values ('FR04-WHITE', 'nook1', 'Khach Thu', '0900000001', $1, $2, 'da_huy', $3),
                 ('FR04-SENT', 'nook1', 'Khach Thu', '0900000001', $1, $2, 'da_huy', $4)`,
        [isoDaysFromToday(5), isoDaysFromToday(6), ' \t\n', 'FR04-SENT/12345678-1234-4234-8234-123456789abc.png'],
      )
      const white = await read('FR04-WHITE', '0900000001')
      const sent = await read('FR04-SENT', '0900000001')
      assert.equal(white.rows[0].has_receipt, false)
      assert.equal(sent.rows[0].has_receipt, true)
      assert.equal(Object.hasOwn(sent.rows[0], 'receipt_url'), false)
      assert.equal(Object.hasOwn(sent.rows[0], 'receipt_upload_id'), false)
    })

    await check('C6 RPC đọc đơn: sai SĐT, SĐT sai định dạng hoặc sai mã đơn không trả gì', async () => {
      const checkIn = isoDaysFromToday(5)
      const checkOut = isoDaysFromToday(6)
      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, guest_email,
          check_in, check_out, status
        ) values ('KNOCK-SECRET', 'nook1', array['nook1'], 'Bi Mat', '0901112222', 'a@b.com', $1::date, $2::date, 'da_dat')`,
        [checkIn, checkOut],
      )

      for (const [code, phone] of [
        ['KNOCK-SECRET', '0909999999'],
        ['KNOCK-SECRET', ''],
        ['KNOCK-SECRET', '123'],
        ['KNOCK-KHONG-TON-TAI', '0901112222'],
      ]) {
        const { rows } = await asRole(
          db,
          'anon',
          {},
          'select * from public.get_booking_for_guest($1, $2)',
          [code, phone],
        )
        assert.deepEqual(rows, [])
      }
    })

    await check('C6 RPC tìm phòng: trả danh sách phòng và khoảng ngày bận (kể cả room_ids combo), không trả dữ liệu khách', async () => {
      const d1 = isoDaysFromToday(10)
      const d2 = isoDaysFromToday(12)
      const d3 = isoDaysFromToday(15)
      const d4 = isoDaysFromToday(17)

      // Combo nook2 + nook1 đang chiếm lịch (nook1 là phòng phụ)
      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, check_in, check_out, status, created_at
        ) values
          ('B-COMBO', 'nook2', array['nook2', 'nook1'], 'Khach A', '0900000001', $1::date, $2::date, 'da_dat', now()),
          ('B-PENDING-VALID', 'nook3', array['nook3'], 'Khach B', '0900000002', $1::date, $2::date, 'cho_thanh_toan', now() - interval '5 minutes'),
          ('B-EXPIRED', 'nook4', array['nook4'], 'Khach C', '0900000003', $1::date, $2::date, 'cho_thanh_toan', now() - interval '15 minutes'),
          ('B-CANCELLED', 'nook5', array['nook5'], 'Khach D', '0900000004', $1::date, $2::date, 'da_huy', now()),
          ('B-OUTSIDE', 'nook6', array['nook6'], 'Khach E', '0900000005', $3::date, $4::date, 'da_dat', now())`,
        [d1, d2, d3, d4],
      )

      const { rows } = await asRole(
        db,
        'anon',
        {},
        'select * from public.get_rooms_availability($1::date, $2::date)',
        [d1, d2],
      )
      assert.equal(rows.length, 9)
      const byId = new Map(rows.map((r) => [r.id, r]))
      assert.deepEqual(byId.get('nook1').busy_ranges, [{ check_in: d1, check_out: d2 }])
      assert.deepEqual(byId.get('nook2').busy_ranges, [{ check_in: d1, check_out: d2 }])
      assert.deepEqual(byId.get('nook3').busy_ranges, [{ check_in: d1, check_out: d2 }])
      assert.deepEqual(byId.get('nook4').busy_ranges, [])
      assert.deepEqual(byId.get('nook5').busy_ranges, [])
      assert.deepEqual(byId.get('nook6').busy_ranges, [])

      for (const r of rows) {
        for (const forbidden of ['booking_code', 'guest_name', 'guest_phone', 'guest_email']) {
          assert.equal(Object.hasOwn(r, forbidden), false)
        }
        for (const range of r.busy_ranges) {
          assert.deepEqual(Object.keys(range).sort(), ['check_in', 'check_out'])
        }
      }
    })

    await check('C6 RPC tìm phòng: cho_thanh_toan quá 15 phút có receipt_url vẫn hiện trong busy_ranges, không có receipt_url thì không', async () => {
      const d1 = isoDaysFromToday(11)
      const d2 = isoDaysFromToday(13)

      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, check_in, check_out, status, created_at, receipt_url
        ) values
          ('B-20M-RECEIPT', 'nook7', array['nook7'], 'Khach Co BN', '0900000021', $1::date, $2::date, 'cho_thanh_toan', now() - interval '20 minutes', 'B-20M-RECEIPT/12345678-1234-4234-8234-123456789abc.png'),
          ('B-20M-NO-RECEIPT', 'nook8', array['nook8'], 'Khach Khong BN', '0900000022', $1::date, $2::date, 'cho_thanh_toan', now() - interval '20 minutes', null)`,
        [d1, d2],
      )

      const { rows } = await asRole(
        db,
        'anon',
        {},
        'select * from public.get_rooms_availability($1::date, $2::date)',
        [d1, d2],
      )
      const byId = new Map(rows.map((r) => [r.id, r]))
      assert.deepEqual(byId.get('nook7').busy_ranges, [{ check_in: d1, check_out: d2 }])
      assert.deepEqual(byId.get('nook8').busy_ranges, [])
    })

    await check('BR-03 RPC giữ chỗ: combo 3+1 ra phụ thu 100.000đ/đêm (2.700.000đ) và 2+2 ra 2.600.000đ', async () => {
      const d1 = isoDaysFromToday(3)
      const d2 = isoDaysFromToday(4)

      const res31 = await asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Khach Combo', '0900000001', 'c1@example.com',
          30, '', 'vnpay', null, null, 'KNOCK-31'
        )`,
        [JSON.stringify([{ room_id: 'nook1', adults: 3, children: 0 }, { room_id: 'nook2', adults: 1, children: 0 }]), d1, d2],
      )
      assert.equal(res31.rows.length, 1)
      assert.equal(res31.rows[0].status, 'cho_thanh_toan')
      assert.equal(Number(res31.rows[0].total_price), 2700000)
      assert.equal(Number(res31.rows[0].deposit_amount), 810000)
      assert.equal(Number(res31.rows[0].deposit_paid), 0)

      const d3 = isoDaysFromToday(6)
      const d4 = isoDaysFromToday(7)
      const res22 = await asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Khach Combo 2', '0900000002', 'c2@example.com',
          30, '', 'vnpay', null, null, 'KNOCK-22'
        )`,
        [JSON.stringify([{ room_id: 'nook1', adults: 2, children: 0 }, { room_id: 'nook2', adults: 2, children: 0 }]), d3, d4],
      )
      assert.equal(Number(res22.rows[0].total_price), 2600000)
      assert.equal(Number(res22.rows[0].deposit_amount), 780000)
      assert.equal(Number(res22.rows[0].deposit_paid), 0)
    })

    await check('R-12 RPC giữ chỗ: total_price và deposit_paid gửi là 1 bị bỏ qua, tính lại từ rooms.price và BR-03', async () => {
      const d1 = isoDaysFromToday(4)
      const d2 = isoDaysFromToday(5)
      const res = await asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Khach Sua Gia', '0900000003', 'tamper@example.com',
          100, '', 'vnpay', 'tra_muon', null, 'KNOCK-TAMPER', 1, 1
        )`,
        [JSON.stringify([{ room_id: 'nook1', adults: 3, children: 0 }]), d1, d2],
      )
      assert.equal(Number(res.rows[0].total_price), 1300000)
      assert.equal(Number(res.rows[0].deposit_amount), 1300000)
      assert.equal(Number(res.rows[0].deposit_paid), 0)
      assert.equal(res.rows[0].status, 'cho_thanh_toan')

      const stored = await db.query("select total_price, deposit_paid, status from public.bookings where booking_code = 'KNOCK-TAMPER'")
      assert.equal(Number(stored.rows[0].total_price), 1300000)
      assert.equal(Number(stored.rows[0].deposit_paid), 0)
      assert.equal(stored.rows[0].status, 'cho_thanh_toan')
    })

    await check('BR-04 RPC giữ chỗ: nook1 là phòng phụ trong room_ids bị từ chối khi trùng ngày (kể cả gọi đồng thời)', async () => {
      const d1 = isoDaysFromToday(8)
      const d2 = isoDaysFromToday(10)

      // Ca 1: nook1 đã có đơn mở, combo nook2 + nook1 phải bị từ chối.
      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, check_in, check_out, status
        ) values ('EXIST-NOOK1', 'nook1', array['nook1'], 'Da Dat', '0900000004', $1::date, $2::date, 'da_dat')`,
        [d1, d2],
      )

      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Khach Trung', '0900000005', 'dup@example.com',
            30, '', 'vnpay', null, null, 'KNOCK-DUP-SEC'
          )`,
          [JSON.stringify([{ room_id: 'nook2', adults: 1, children: 0 }, { room_id: 'nook1', adults: 1, children: 0 }]), d1, d2],
        ),
        /BOOKING_ROOM_OVERLAP/,
      )

      // Ca 2: ngày khác trống, hai yêu cầu đồng thời cùng chạm nook1 (1 đơn lẻ nook1, 1 combo nook2+nook1) -> chỉ 1 đơn qua.
      const d3 = isoDaysFromToday(12)
      const d4 = isoDaysFromToday(14)
      const callA = asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Dong Thoi A', '0900000006', 'a@example.com',
          30, '', 'vnpay', null, null, 'KNOCK-CONC-A'
        )`,
        [JSON.stringify([{ room_id: 'nook1', adults: 2, children: 0 }]), d3, d4],
      )
      const callB = asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Dong Thoi B', '0900000007', 'b@example.com',
          30, '', 'vnpay', null, null, 'KNOCK-CONC-B'
        )`,
        [JSON.stringify([{ room_id: 'nook2', adults: 1, children: 0 }, { room_id: 'nook1', adults: 1, children: 0 }]), d3, d4],
      )

      const settled = await Promise.allSettled([callA, callB])
      const fulfilled = settled.filter((r) => r.status === 'fulfilled')
      const rejected = settled.filter((r) => r.status === 'rejected')
      assert.equal(fulfilled.length, 1)
      assert.equal(rejected.length, 1)
      assert.match(rejected[0].reason.message, /BOOKING_ROOM_OVERLAP/)
    })

    await check('TD-07 RPC giữ chỗ: phòng có fetched_at quá 1 giờ hoặc thiếu bị từ chối dù trình duyệt gửi thời điểm mới', async () => {
      const d1 = isoDaysFromToday(16)
      const d2 = isoDaysFromToday(18)
      await db.exec("update public.rooms set fetched_at = now() - interval '61 minutes' where id = 'nook2'")

      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Khach Stale', '0900000008', 'stale@example.com',
            30, '', 'vnpay', null, null, 'KNOCK-STALE', null, null, $4::jsonb
          )`,
          [
            JSON.stringify([{ room_id: 'nook1', adults: 1, children: 0 }, { room_id: 'nook2', adults: 1, children: 0 }]),
            d1,
            d2,
            JSON.stringify([new Date().toISOString(), new Date().toISOString()]),
          ],
        ),
        /TD07_ROOM_STALE/,
      )

      await db.exec("update public.rooms set fetched_at = null where id = 'nook2'")
      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Khach Null', '0900000008', 'null@example.com', 30
          )`,
          [JSON.stringify([{ room_id: 'nook1', adults: 1, children: 0 }, { room_id: 'nook2', adults: 1, children: 0 }]), d1, d2],
        ),
        /TD07_ROOM_MISSING_DATA/,
      )

      // Trong cùng giao dịch (now() cố định), mốc đúng 1 giờ vẫn hợp lệ (<= 1 giờ theo danhGiaTuoiDuLieuPhong).
      await db.exec('begin')
      try {
        await db.exec("update public.rooms set fetched_at = now() - interval '1 hour' where id = 'nook2'")
        const ok = await asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Khach Fresh', '0900000008', 'fresh@example.com',
            30, '', 'vnpay', null, null, 'KNOCK-EDGE-1H'
          )`,
          [JSON.stringify([{ room_id: 'nook1', adults: 1, children: 0 }, { room_id: 'nook2', adults: 1, children: 0 }]), d1, d2],
        )
        assert.equal(ok.rows[0].booking_code, 'KNOCK-EDGE-1H')
        await db.exec('commit')
      } catch (err) {
        await db.exec('rollback')
        throw err
      }
    })

    await check('TD-02 + 20261125 + A7: RPC đi qua guard_booking_open_limit, giữ policy bookings và gửi biên nhận sau giữ chỗ', async () => {
      const phone = '0900000099'
      // 2 đơn mở + 1 hold quá hạn chưa biên nhận trên cùng SĐT -> còn chỗ cho đơn thứ 3 sau khi dọn hold quá hạn.
      for (let i = 1; i <= 2; i++) {
        await db.query(
          `insert into public.bookings (
            booking_code, room_id, room_ids, guest_name, guest_phone, check_in, check_out, status
          ) values ($1, $2, array[$2], 'Khach TD02', $3, $4::date, $5::date, 'da_dat')`,
          [`OPEN-${i}`, `nook${i}`, phone, isoDaysFromToday(20 + i * 3), isoDaysFromToday(21 + i * 3)],
        )
      }
      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, check_in, check_out, status, created_at
        ) values ('EXPIRED-HOLD', 'nook4', array['nook4'], 'Khach TD02', $1, $2::date, $3::date, 'cho_thanh_toan', now() - interval '20 minutes')`,
        [phone, isoDaysFromToday(35), isoDaysFromToday(36)],
      )

      // Tạo đơn thứ 3 qua RPC: expire_holds_before_open_limit dọn EXPIRED-HOLD nên không bị chặn oan.
      const third = await asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Khach TD02', $4, 'td02@example.com',
          30, '', 'vnpay', null, null, 'OPEN-3'
        )`,
        [JSON.stringify([{ room_id: 'nook3', adults: 2, children: 0 }]), isoDaysFromToday(30), isoDaysFromToday(31), phone],
      )
      assert.equal(third.rows[0].booking_code, 'OPEN-3')
      const expiredRow = await db.query("select status from public.bookings where booking_code = 'EXPIRED-HOLD'")
      assert.equal(expiredRow.rows[0].status, 'da_huy')

      // Đã đủ 3 đơn mở -> đơn thứ 4 không có mã duyệt bị guard_booking_open_limit từ chối.
      const d1 = isoDaysFromToday(40)
      const d2 = isoDaysFromToday(41)
      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Khach TD02', $4, 'td02@example.com',
            30, '', 'bank', null, null, 'KNOCK-LIMIT-4'
          )`,
          [JSON.stringify([{ room_id: 'nook5', adults: 2, children: 0 }]), d1, d2, phone],
        ),
        /TD02_LIMIT_3/,
      )

      // Quản lý cấp mã duyệt vượt hạn mức -> đơn thứ 4 qua và tiêu mã.
      const grant = await asRole(
        db,
        'authenticated',
        { sub: MANAGER_ID, app_metadata: { role: 'manager' } },
        "select * from public.issue_booking_override($1, 'Khách đoàn đặt thêm phòng')",
        [phone],
      )
      const overrideCode = grant.rows[0].code

      const created = await asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Khach TD02', $4, 'td02@example.com',
          30, '', 'bank', null, $5::uuid, 'KNOCK-OVERRIDE-4'
        )`,
        [JSON.stringify([{ room_id: 'nook5', adults: 2, children: 0 }]), d1, d2, phone, overrideCode],
      )
      assert.equal(created.rows[0].booking_code, 'KNOCK-OVERRIDE-4')
      assert.equal(created.rows[0].status, 'cho_thanh_toan')

      // Đường biên nhận #173 (20261125) và A7 (UI cũ UPDATE bookings) vẫn hoạt động bình thường.
      const uploadId = '12345678-1234-4234-8234-123456789abc'
      await db.query("select set_config('storage.test_operation', 'object.upload', false)")
      await asRole(
        db,
        'anon',
        {},
        `insert into storage.objects (bucket_id, name, metadata, user_metadata)
         values ('booking-receipts', 'KNOCK-OVERRIDE-4/receipt', '{"size":1024,"mimetype":"image/png"}'::jsonb, $1::jsonb)`,
        [JSON.stringify({ receipt_upload_id: uploadId })],
      )
      await asRole(
        db,
        'anon',
        {},
        `update public.bookings
            set status = 'cho_duyet_coc',
                receipt_url = 'KNOCK-OVERRIDE-4/receipt',
                receipt_upload_id = $1::uuid
          where booking_code = 'KNOCK-OVERRIDE-4'`,
        [uploadId],
      )
      const afterSubmit = await db.query(
        "select status, deposit_paid, admin_override_code, admin_override_by from public.bookings where booking_code = 'KNOCK-OVERRIDE-4'",
      )
      assert.equal(afterSubmit.rows[0].status, 'cho_duyet_coc')
      assert.equal(Number(afterSubmit.rows[0].deposit_paid), 0)
      assert.equal(afterSubmit.rows[0].admin_override_code, null)
      assert.equal(afterSubmit.rows[0].admin_override_by, MANAGER_ID)

      // A7: giữ nguyên policy cũ trên public.bookings
      const policies = await db.query(
        "select policyname, cmd from pg_policies where schemaname = 'public' and tablename = 'bookings' order by policyname",
      )
      assert.equal(policies.rows.length, 4)
    })

    await check('BR-03 / BR-04 / TD-07 kiểm thêm: dọn hold quá hạn phòng phụ, từ chối vượt sức chứa, phòng ngừng bán và lợi ích sai', async () => {
      const d1 = isoDaysFromToday(18)
      const d2 = isoDaysFromToday(19)
      // Hold quá hạn có nook1 ở phòng phụ room_ids -> được dọn và cho đặt lại nook1.
      await db.query(
        `insert into public.bookings (
          booking_code, room_id, room_ids, guest_name, guest_phone, check_in, check_out, status, created_at
        ) values ('EXP-SEC', 'nook2', array['nook2', 'nook1'], 'Cu', '0900000010', $1::date, $2::date, 'cho_thanh_toan', now() - interval '15 minutes')`,
        [d1, d2],
      )
      const ok = await asRole(
        db,
        'anon',
        {},
        `select * from public.create_booking_hold(
          $1::jsonb, $2::date, $3::date, 'Moi', '0900000011', 'm@example.com',
          30, '', 'vnpay', null, null, 'KNOCK-RECLAIM'
        )`,
        [JSON.stringify([{ room_id: 'nook1', adults: 2, children: 1 }]), d1, d2],
      )
      assert.equal(Number(ok.rows[0].total_price), 1200000)
      assert.equal(ok.rows[0].guests_count, 3)

      // Vượt sức chứa nook1 (max 3) -> từ chối
      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Qua Suc Chua', '0900000012', 'q@example.com', 30
          )`,
          [JSON.stringify([{ room_id: 'nook1', adults: 3, children: 1 }]), isoDaysFromToday(22), isoDaysFromToday(23)],
        ),
        /BOOKING_CAPACITY_EXCEEDED/,
      )

      // Quyền lợi trên cọc 30% -> từ chối
      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Sai Quyen Loi', '0900000013', 'b@example.com',
            30, '', 'vnpay', 'nhan_som'
          )`,
          [JSON.stringify([{ room_id: 'nook3', adults: 1, children: 0 }]), isoDaysFromToday(22), isoDaysFromToday(23)],
        ),
        /BOOKING_INVALID_BENEFIT/,
      )

      // Phòng is_active = false -> từ chối
      await db.exec("update public.rooms set is_active = false where id = 'nook3'")
      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Phong Khoa', '0900000014', 'k@example.com', 30
          )`,
          [JSON.stringify([{ room_id: 'nook3', adults: 1, children: 0 }]), isoDaysFromToday(22), isoDaysFromToday(23)],
        ),
        /TD07_ROOM_INACTIVE/,
      )
    })

    await check('RPC giữ chỗ bắt buộc p_deposit_percent: truyền null hoặc không truyền đều bị từ chối, không tạo đơn', async () => {
      const d1 = isoDaysFromToday(25)
      const d2 = isoDaysFromToday(26)
      const roomsArg = JSON.stringify([{ room_id: 'nook1', adults: 2, children: 0 }])

      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            p_rooms => $1::jsonb,
            p_check_in => $2::date,
            p_check_out => $3::date,
            p_guest_name => 'Thieu Coc Null',
            p_guest_phone => '0900000015',
            p_guest_email => 'nullcoc@example.com',
            p_deposit_percent => null
          )`,
          [roomsArg, d1, d2],
        ),
        /BOOKING_INVALID_DEPOSIT_PERCENT/,
      )

      await assert.rejects(
        asRole(
          db,
          'anon',
          {},
          `select * from public.create_booking_hold(
            $1::jsonb, $2::date, $3::date, 'Thieu Coc', '0900000016', 'omitcoc@example.com'
          )`,
          [roomsArg, d1, d2],
        ),
        /does not exist/,
      )

      const count = await db.query('select count(*)::int as n from public.bookings')
      assert.equal(count.rows[0].n, 0)
    })


  } finally {
    await db.close()
  }

  console.log(`PGlite #132 RPC: ${passed} passed, ${failed} failed`)
  if (failed) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
