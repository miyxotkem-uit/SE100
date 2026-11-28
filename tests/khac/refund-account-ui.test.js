const test = require('node:test')
const assert = require('node:assert/strict')

const account = { bookingCode: 'BK-1', guestPhone: '0901234567', bank: 'ACB', accountNumber: '1234567890', accountHolder: 'KHACH THU', baseUrl: 'https://example.test', key: 'test-key' }

async function submitWithResponse(body, ok = true) {
  const { submitRefundAccount } = await import('../../src/ui/refund-account.js')
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url: new URL(url), options })
    return { ok, json: async () => body }
  }
  return { calls, run: () => submitRefundAccount({ ...account, fetchImpl }) }
}

test('UI chỉ nhận thành công khi RPC xác nhận đã lưu tài khoản', async () => {
  const saved = { refund_bank: 'ACB', masked_refund_account_number: '•••• 7890', refund_received_at: '2026-10-29T00:00:00Z' }
  const { calls, run } = await submitWithResponse(saved)
  assert.deepEqual(await run(), saved)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url.pathname, '/rest/v1/rpc/submit_guest_refund_account')
  assert.equal(calls[0].options.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0].options.body), { p_booking_code: 'BK-1', p_guest_phone: '0901234567', p_bank: 'ACB', p_account_number: '1234567890', p_account_holder: 'KHACH THU' })
})

for (const [name, message] of [
  ['tài khoản trùng', 'Tài khoản nhận hoàn đã được tiếp nhận; không thể ghi đè'],
  ['tài khoản từ ghi chú cũ', 'Tài khoản nhận hoàn đã được tiếp nhận; không thể ghi đè'],
  ['đơn sai trạng thái hoặc không có khoản hoàn', 'Đơn không đủ điều kiện tiếp nhận tài khoản hoàn tiền'],
  ['lỗi CSDL', 'database unavailable'],
]) {
  test(`UI báo lỗi RPC với ${name}`, async () => {
    const { calls, run } = await submitWithResponse({ message }, false)
    await assert.rejects(run(), { message })
    assert.equal(calls.length, 1)
  })
}

test('UI không nhận thành công khi RPC không xác nhận lần tiếp nhận', async () => {
  const { run } = await submitWithResponse(null)
  await assert.rejects(run(), /Chưa xác nhận/)
})
