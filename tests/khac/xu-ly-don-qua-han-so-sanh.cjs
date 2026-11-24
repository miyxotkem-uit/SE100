// #131: cùng bộ đơn mẫu, so DatPhongUseCase.xuLyDonQuaHan (trangThaiQuaHan, JS) với public.xu_ly_don_qua_han (SQL, PGlite).
// npm run build; node --require ./tests/support/td02-offline.cjs tests/khac/xu-ly-don-qua-han-so-sanh.cjs <đường-dẫn-package-@electric-sql/pglite>
const assert = require('node:assert/strict')
const { taoBoKiemThu } = require('../support/luat-fixture.cjs')
const { taoDb, gieo, chay, docDon, DON_MAU } = require('./xu-ly-don-qua-han-pglite.cjs')

const VN = (s) => `${s}+07:00`
const CDC = { status: 'cho_duyet_coc', deposit_paid: 0, receipt_url: 'BK-131/a.png' }
const TRA_DU = { deposit_percent: 100, deposit_paid: 2_400_000 }
// [tên, thay đổi so với DON_MAU, các thời điểm chạy theo thứ tự]
const CA = [
  ['giữ chỗ 10:00, mốc 10:15', { status: 'cho_thanh_toan', created_at: VN('2026-11-10T10:00:00'), deposit_paid: 0 },
    ['2026-11-10T10:14:59.999', '2026-11-10T10:15:00']],
  ['da_dat cọc 30%, đúng 18:00 và 18:01', {}, ['2026-11-10T18:00:00', '2026-11-10T18:01:00']],
  ['cho_duyet_coc cọc 30%, đúng 18:00 và 18:01', CDC, ['2026-11-10T18:00:00', '2026-11-10T18:01:00']],
  ['trả đủ không quyền lợi, mốc 12:00', TRA_DU, ['2026-11-12T11:59:59.999', '2026-11-12T12:00:00']],
  ['trả đủ tra_muon, mốc 13:00', { ...TRA_DU, benefit: 'tra_muon' }, ['2026-11-12T12:59:59.999', '2026-11-12T13:00:00']],
  ['tra_muon nhưng chưa trả đủ tiền, mốc 12:00', { ...TRA_DU, benefit: 'tra_muon', deposit_paid: 2_000_000 },
    ['2026-11-12T11:59:59.999', '2026-11-12T12:00:00']],
  ['cho_duyet_coc 100% tra_muon, mốc 13:00', { ...CDC, deposit_percent: 100, benefit: 'tra_muon' },
    ['2026-11-12T12:59:59.999', '2026-11-12T13:00:00']],
  ['thiếu deposit_percent', { deposit_percent: null }, ['2026-11-20T20:00:00']],
  ['cọc 30% kèm quyền lợi', { benefit: 'tra_muon' }, ['2026-11-20T20:00:00']],
  ['chạy hai lần', { ...TRA_DU }, ['2026-11-20T20:00:00', '2026-11-20T20:00:00']],
]

const COT = ['status', 'cancellation_reason', 'refund_amount', 'refund_status', 'cancelled_at', 'actual_check_in', 'actual_check_out']
const chuan = (don) => Object.fromEntries(COT.map((k) => [k, don[k] == null ? null
  : k.endsWith('_at') || k.startsWith('actual_') ? new Date(don[k]).toISOString()
    : k === 'refund_amount' ? Number(don[k]) : don[k]]))

async function chayJs(f, now) {
  return (await f.app.xuLyDonQuaHan(new Date(now))).map((r) => r.warning
    ? [r.bookingCode, null, r.warning.replace(/: .*/, '')] : [r.booking_code, r.status, null])
}

async function main() {
  const db = await taoDb(process.argv[2])
  let passed = 0
  let failed = 0
  const check = async (label, run) => {
    try { await run(); passed++; console.log(`PASS ${label}`) } catch (error) {
      failed++; console.log(`FAIL ${label}\n  ${error.message}`)
    }
  }

  for (const [ten, thayDoi, cacLan] of CA) {
    await check(`JS = SQL: ${ten}`, async () => {
      const f = await taoBoKiemThu()
      await f.gieoDon({ ...DON_MAU, ...thayDoi })
      await db.exec('delete from public.bookings')
      await gieo(db, thayDoi)
      for (const gio of cacLan) {
        const now = VN(gio)
        const sql = (await chay(db, now)).map((r) => [r.ma_don, r.canh_bao ? null : r.trang_thai,
          r.canh_bao && r.canh_bao.replace(/: .*/, '')])
        assert.deepEqual(sql, await chayJs(f, now), `kết quả lượt ${gio}`)
        const js = chuan(await f.datRepo.docDatPhongTheoMa(DON_MAU.booking_code))
        assert.deepEqual(chuan(await docDon(db, DON_MAU.booking_code)), js, `dữ liệu đơn sau lượt ${gio}`)
      }
    })
  }

  await check('lệch đã chốt: giữ chỗ quá hạn đã có biên nhận, JS hủy còn SQL giữ (như expire_holds_before_open_limit)', async () => {
    const thayDoi = { status: 'cho_thanh_toan', created_at: VN('2026-11-10T10:00:00'), receipt_url: 'BK-131/a.png' }
    const f = await taoBoKiemThu()
    await f.gieoDon({ ...DON_MAU, ...thayDoi })
    await db.exec('delete from public.bookings')
    await gieo(db, thayDoi)
    const now = VN('2026-11-10T10:20:00')
    assert.deepEqual(await chayJs(f, now), [['BK-131', 'da_huy', null]])
    assert.deepEqual(await chay(db, now), [])
  })

  await check('lệch đã chốt (review N02-B): da_dat đã có actual_check_in, JS no_show còn SQL giữ nguyên', async () => {
    const thayDoi = { actual_check_in: VN('2026-11-10T14:00:00') }
    const f = await taoBoKiemThu()
    await f.gieoDon({ ...DON_MAU, ...thayDoi })
    await db.exec('delete from public.bookings')
    await gieo(db, thayDoi)
    const now = VN('2026-11-10T18:01:00')
    assert.deepEqual(await chayJs(f, now), [['BK-131', 'no_show', null]])
    assert.deepEqual(await chay(db, now), [])
  })

  console.log(`${passed} passed, ${failed} failed`)
  if (failed) process.exitCode = 1
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
