import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chayMotLuot, kiemDonVuaLuu } from '../../src/ui/booking-submit.js'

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
