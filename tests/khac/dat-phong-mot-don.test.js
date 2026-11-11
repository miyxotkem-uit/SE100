import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chayMotLuot, kiemDonVuaLuu, taoDonMotLan } from '../../src/ui/booking-submit.js'

test('hai lần submit cùng lượt khi request đầu chưa xong chỉ gửi một POST', async () => {
  const ref = { current: false }
  let soPost = 0
  let xong
  const gui = () => chayMotLuot(ref, async () => { soPost++; await new Promise((r) => { xong = r }) })

  const lan1 = gui()
  const lan2 = gui()
  assert.equal(soPost, 1)
  xong()
  await Promise.all([lan1, lan2])

  await Promise.all([gui(), Promise.resolve().then(() => xong())])
  assert.equal(soPost, 2, 'xong lượt đầu thì được gửi lại')
})

test('lượt lỗi vẫn mở khoá để khách thử lại', async () => {
  const ref = { current: false }
  await assert.rejects(chayMotLuot(ref, async () => { throw new Error('API lỗi') }))
  assert.equal(ref.current, false)
})

test('phản hồi thiếu created_at thì không cho sang thanh toán', () => {
  assert.throws(() => kiemDonVuaLuu({ booking_code: 'KNOCK-1' }, 'KNOCK-1'))
  assert.throws(() => kiemDonVuaLuu(undefined, 'KNOCK-1'))
})

test('mã đơn CSDL trả về khác mã đã gửi thì không cho sang thanh toán', () => {
  assert.throws(() => kiemDonVuaLuu({ booking_code: 'KNOCK-2', created_at: '2026-11-10T00:00:00Z' }, 'KNOCK-1'))
})

test('phản hồi đủ thì trả về thời điểm tạo đơn', () => {
  assert.equal(kiemDonVuaLuu({ booking_code: 'KNOCK-1', created_at: '2026-11-10T00:00:00Z' }, 'KNOCK-1'), Date.parse('2026-11-10T00:00:00Z'))
})

// CSDL giả: lưu theo mã; `matPhanHoi` bỏ created_at như khi phản hồi bị mất/thiếu
function csdlGia() {
  const don = new Map()
  let soMa = 0
  return {
    don,
    soPost: 0,
    matPhanHoi: false,
    taoMa: () => `KNOCK-${++soMa}`,
    coDon: async (code) => don.has(code),
    async luu(code, create) {
      if (create) this.soPost++
      don.set(code, { booking_code: code, created_at: '2026-11-11T00:00:00Z' })
      return this.matPhanHoi ? { booking_code: code } : don.get(code)
    }
  }
}

test('CSDL đã lưu nhưng mất phản hồi: thử lại dùng mã cũ, không tạo thêm đơn', async () => {
  const db = csdlGia()
  const ref = { current: null }
  const deps = { coDon: db.coDon, luu: (c, k) => db.luu(c, k) }
  db.matPhanHoi = true
  await assert.rejects(taoDonMotLan(ref, db.taoMa, deps))
  db.matPhanHoi = false
  const { saved } = await taoDonMotLan(ref, db.taoMa, deps)
  assert.equal(db.don.size, 1)
  assert.equal(db.soPost, 1)
  assert.equal(saved.booking_code, 'KNOCK-1')
  assert.equal(ref.current, null)
})

test('CSDL chưa lưu: thử lại POST lại với chính mã cũ', async () => {
  const db = csdlGia()
  const ref = { current: null }
  let loiMang = true
  const deps = { coDon: db.coDon, luu: (c, k) => { if (loiMang) throw new Error('mất mạng'); return db.luu(c, k) } }
  await assert.rejects(taoDonMotLan(ref, db.taoMa, deps))
  loiMang = false
  await taoDonMotLan(ref, db.taoMa, deps)
  assert.deepEqual([...db.don.keys()], ['KNOCK-1'])
  assert.equal(db.soPost, 1)
})

test('đặt thành công thì lần đặt sau dùng mã mới', async () => {
  const db = csdlGia()
  const ref = { current: null }
  const deps = { coDon: db.coDon, luu: (c, k) => db.luu(c, k) }
  await taoDonMotLan(ref, db.taoMa, deps)
  await taoDonMotLan(ref, db.taoMa, deps)
  assert.deepEqual([...db.don.keys()], ['KNOCK-1', 'KNOCK-2'])
})
