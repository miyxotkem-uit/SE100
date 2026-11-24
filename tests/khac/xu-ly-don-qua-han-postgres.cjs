// #131: sáu khối Given–When–Then trên hàm SQL thật, chạy trong PGlite, không kết nối Supabase.
// node --require ./tests/support/td02-offline.cjs tests/khac/xu-ly-don-qua-han-postgres.cjs <đường-dẫn-package-@electric-sql/pglite>
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { taoDb, gieo, chay, docDon, migration } = require('./xu-ly-don-qua-han-pglite.cjs')

const VN = (s) => `${s}+07:00`
const iso = (d) => new Date(d).toISOString()

async function main() {
  const db = await taoDb(process.argv[2])
  let passed = 0
  let failed = 0
  const check = async (label, run) => {
    await db.exec('delete from public.bookings')
    try { await run(); passed++; console.log(`PASS ${label}`) } catch (error) {
      failed++; console.log(`FAIL ${label}\n  ${error.message}`)
    }
  }

  await check('khối 1: cho_thanh_toan 10:00 chưa biên nhận, chạy sau 10:15 thì da_huy, không hoàn', async () => {
    await gieo(db, { status: 'cho_thanh_toan', created_at: VN('2026-11-10T10:00:00'), deposit_paid: 0, deposit_percent: 30 })
    await gieo(db, { booking_code: 'BK-TRANG', status: 'cho_thanh_toan', created_at: VN('2026-11-10T10:00:00'), receipt_url: ' \t\n' })
    await gieo(db, { booking_code: 'BK-CO-BN', status: 'cho_thanh_toan', created_at: VN('2026-11-10T10:00:00'), receipt_url: 'BK-CO-BN/a.png' })
    assert.deepEqual(await chay(db, VN('2026-11-10T10:14:59.999')), [])
    const ketQua = await chay(db, VN('2026-11-10T10:15:00'))
    assert.deepEqual(ketQua.map((r) => [r.ma_don, r.trang_thai, r.canh_bao]).sort(),
      [['BK-131', 'da_huy', null], ['BK-TRANG', 'da_huy', null]])
    const don = await docDon(db, 'BK-131')
    assert.equal(don.status, 'da_huy')
    assert.equal(don.cancellation_reason, 'Hết hạn giữ phòng 15 phút')
    assert.equal(Number(don.refund_amount), 0)
    assert.equal(don.refund_status, 'khong_hoan')
    assert.equal(iso(don.cancelled_at), iso(VN('2026-11-10T10:15:00')))
    // Nhả lịch: da_huy không thuộc nhóm trạng thái chiếm lịch của bookings_no_room_overlap.
    assert.ok(!['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong'].includes(don.status))
    assert.equal((await docDon(db, 'BK-CO-BN')).status, 'cho_thanh_toan')
  })

  for (const status of ['da_dat', 'cho_duyet_coc']) {
    await check(`khối 2: ${status} cọc 30% chưa nhận phòng, sau 18:00 thì no_show; đúng 18:00 chưa chuyển`, async () => {
      const paid = status === 'da_dat' ? 720_000 : 0
      await gieo(db, { status, deposit_paid: paid, receipt_url: status === 'cho_duyet_coc' ? 'BK-131/a.png' : null })
      assert.deepEqual(await chay(db, VN('2026-11-10T18:00:00')), [])
      const now = VN('2026-11-10T18:00:00.001')
      assert.deepEqual((await chay(db, now)).map((r) => [r.trang_thai, r.canh_bao]), [['no_show', null]])
      const don = await docDon(db, 'BK-131')
      assert.equal(don.status, 'no_show')
      assert.equal(don.cancellation_reason, 'Không đến sau 18:00, đơn cọc 30%')
      assert.equal(iso(don.cancelled_at), iso(now))
      assert.equal(Number(don.deposit_paid), paid)
      assert.equal(Number(don.refund_amount), 0)
      assert.equal(don.refund_status, 'khong_hoan')
    })
  }

  for (const [status, benefit, paid, gio] of [
    ['da_dat', 'tra_muon', 2_400_000, '13:00'],
    ['da_dat', null, 2_400_000, '12:00'],
    ['da_dat', 'nhan_som', 2_400_000, '12:00'],
    ['da_dat', 'tra_muon', 2_399_999, '12:00'],
    ['cho_duyet_coc', 'tra_muon', 0, '13:00'],
    ['cho_duyet_coc', null, 0, '12:00'],
  ]) {
    await check(`khối 3: ${status} trả đủ, ${benefit}, đã trả ${paid}: da_tra_phong từ ${gio}, không tạo check-in giả`, async () => {
      await gieo(db, { status, deposit_percent: 100, deposit_paid: paid, benefit,
        receipt_url: status === 'cho_duyet_coc' ? 'BK-131/a.png' : null })
      const moc = Date.parse(VN(`2026-11-12T${gio}:00`))
      assert.deepEqual(await chay(db, new Date(moc - 1).toISOString()), [])
      assert.deepEqual((await chay(db, new Date(moc).toISOString())).map((r) => r.trang_thai), ['da_tra_phong'])
      const don = await docDon(db, 'BK-131')
      assert.equal(don.status, 'da_tra_phong')
      assert.equal(don.actual_check_in, null)
      assert.equal(don.actual_check_out, null)
      assert.equal(don.cancelled_at, null)
      assert.equal(don.cancellation_reason, null)
    })
  }

  await check('khối 4: đơn lịch sử thiếu deposit_percent không bị đổi, có cảnh báo', async () => {
    await gieo(db, { deposit_percent: null })
    await gieo(db, { booking_code: 'BK-CDC', status: 'cho_duyet_coc', deposit_percent: null, deposit_paid: 0 })
    const truoc = await db.query('select * from public.bookings order by booking_code')
    const ketQua = await chay(db, VN('2026-11-20T20:00:00'))
    assert.deepEqual(ketQua.map((r) => [r.ma_don, r.canh_bao]).sort(), [
      ['BK-131', 'Thiếu tỷ lệ thanh toán, cần quản lý xác minh'],
      ['BK-CDC', 'Thiếu tỷ lệ thanh toán, cần quản lý xác minh'],
    ])
    assert.deepEqual((await db.query('select * from public.bookings order by booking_code')).rows, truoc.rows)
  })

  await check('khối 5: chạy hai lần liên tiếp, lần hai không đổi thêm đơn nào', async () => {
    await gieo(db, { booking_code: 'A', status: 'cho_thanh_toan', created_at: VN('2026-11-10T10:00:00') })
    await gieo(db, { booking_code: 'B' })
    await gieo(db, { booking_code: 'C', deposit_percent: 100, deposit_paid: 2_400_000 })
    await gieo(db, { booking_code: 'D', deposit_percent: null })
    await gieo(db, { booking_code: 'E', status: 'da_nhan_phong' })
    const now = VN('2026-11-20T20:00:00')
    assert.equal((await chay(db, now)).filter((r) => !r.canh_bao).length, 3)
    const sau1 = (await db.query('select * from public.bookings order by booking_code')).rows
    const lan2 = await chay(db, now)
    assert.deepEqual(lan2.map((r) => [r.ma_don, r.trang_thai]), [['D', 'da_dat']])
    assert.ok(lan2.every((r) => r.canh_bao))
    assert.deepEqual((await db.query('select * from public.bookings order by booking_code')).rows, sau1)
  })

  await check('khối 6: ADR-0003 ghi nơi chạy đồng bộ, tần suất, đánh đổi và N02-C quyết C8, C9', async () => {
    const adr = fs.readFileSync(path.resolve(__dirname, '../../adr/0003-xu-ly-TD-07.md'), 'utf8')
    assert.match(adr, /N02-C[^\n]*C8[^\n]*C9|C8[^\n]*C9[^\n]*N02-C/)
    assert.match(adr, /Edge Function/)
    assert.match(adr, /15 phút/)
    assert.match(adr, /[Đđ]ánh đổi/)
  })

  await check('quyền: anon, authenticated, service_role không gọi được hàm', async () => {
    for (const role of ['anon', 'authenticated', 'service_role']) {
      await db.exec(`set role ${role}`)
      try {
        await assert.rejects(db.query('select * from public.xu_ly_don_qua_han()'), /permission denied/)
      } finally { await db.exec('reset role') }
    }
  })

  await check('đơn bị trigger từ chối chỉ thành cảnh báo, không chặn đơn khác', async () => {
    // guard_manager_transfer so mốc 18:00 với now() thật: ngày nhận năm 2099 thì trigger từ chối dù p_now đã qua mốc.
    const ngay = { check_in: '2099-01-10', check_out: '2099-01-12' }
    await gieo(db, { booking_code: 'X', status: 'cho_duyet_coc', deposit_paid: 0, ...ngay })
    await gieo(db, { booking_code: 'Y', ...ngay })
    const ketQua = await chay(db, VN('2099-01-10T18:01:00'))
    assert.deepEqual(ketQua.map((r) => [r.ma_don, r.trang_thai]).sort(), [['X', 'cho_duyet_coc'], ['Y', 'no_show']])
    assert.match(ketQua.find((r) => r.ma_don === 'X').canh_bao, /Không chuyển được trạng thái/)
    assert.equal((await docDon(db, 'X')).status, 'cho_duyet_coc')
  })

  for (const [status, thayDoi] of [
    ['da_dat', { deposit_percent: 30 }],
    ['da_dat', { deposit_percent: 100, deposit_paid: 2_400_000 }],
    ['cho_duyet_coc', { deposit_percent: 30, deposit_paid: 0, receipt_url: 'BK-131/a.png' }],
    ['cho_duyet_coc', { deposit_percent: 100, deposit_paid: 0, receipt_url: 'BK-131/a.png' }],
  ]) {
    await check(`${status} ${thayDoi.deposit_percent}% đã có actual_check_in: giữ nguyên sau 18:00 và sau giờ trả phòng`, async () => {
      await gieo(db, { status, ...thayDoi, actual_check_in: VN('2026-11-10T14:00:00') })
      const truoc = await docDon(db, 'BK-131')
      assert.deepEqual(await chay(db, VN('2026-11-20T20:00:00')), [])
      assert.deepEqual(await docDon(db, 'BK-131'), truoc)
    })
  }

  await check('cảnh báo được ghi ra log Postgres (raise warning) vì pg_cron bỏ kết quả select', async () => {
    await gieo(db, { deposit_percent: null })
    const notices = []
    await db.query('select * from public.xu_ly_don_qua_han($1)', [VN('2026-11-20T20:00:00')],
      { onNotice: (n) => notices.push(n) })
    assert.deepEqual(notices.map((n) => [n.severity, n.message]),
      [['WARNING', 'xu_ly_don_qua_han BK-131: Thiếu tỷ lệ thanh toán, cần quản lý xác minh']])
  })

  await check('migration chạy lại không lỗi; không có pg_cron thì chỉ tạo hàm', async () => {
    await db.exec(migration('20261124_xu_ly_don_qua_han.sql'))
    const { rows } = await db.query("select 1 from pg_catalog.pg_namespace where nspname = 'cron'")
    assert.equal(rows.length, 0)
  })

  console.log(`${passed} passed, ${failed} failed`)
  if (failed) process.exitCode = 1
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
