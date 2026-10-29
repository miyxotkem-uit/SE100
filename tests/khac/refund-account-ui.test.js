const test = require('node:test')
const assert = require('node:assert/strict')

const account = { bookingCode: 'BK-1', bank: 'ACB', accountNumber: '1234567890', accountHolder: 'NGUYEN A', baseUrl: 'https://example.test', key: 'test-key' }

async function submitWithRow(row, patchResult = null, patchStatus = 200) {
  const { submitRefundAccount } = await import('../../src/ui/refund-account.js')
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url: new URL(url), options })
    return options.method === 'PATCH'
      ? { ok: patchStatus === 200, async json() { return patchResult } }
      : { ok: true, async json() { return [row] } }
  }
  return { calls, run: () => submitRefundAccount({ ...account, fetchImpl }) }
}

const pending = { id: 'id-1', status: 'da_huy', refund_amount: 100000, refund_status: 'cho_cap_nhat_tai_khoan', refund_bank: null, refund_account_number: null, refund_account_holder: null, refund_received_at: null }

test('UI chỉ nhận thành công khi PATCH theo id trả đúng một bản ghi', async () => {
  const { calls, run } = await submitWithRow(pending, [{ id: 'id-1', refund_bank: 'ACB', refund_account_number: '1234567890', refund_account_holder: 'NGUYEN A', refund_status: 'da_tiep_nhan_tai_khoan', refund_received_at: '2026-10-29T00:00:00Z' }])
  assert.equal((await run()).refund_status, 'da_tiep_nhan_tai_khoan')
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url.searchParams.get('id'), 'eq.id-1')
  assert.equal(calls[1].url.searchParams.get('refund_account_number'), 'is.null')
  assert.equal(calls[1].options.headers.Prefer, 'return=representation')
})

test('UI từ chối gửi lại cùng hoặc khác tài khoản theo dữ liệu vừa đọc', async () => {
  for (const number of ['1234567890', '9999999999']) {
    const { calls, run } = await submitWithRow({ ...pending, refund_account_number: number })
    await assert.rejects(run(), /đã được tiếp nhận/)
    assert.equal(calls.length, 1)
  }
})

test('UI từ chối tài khoản đã lưu theo guest_note cũ', async () => {
  const legacy = { ...pending, guest_note: 'Ghi chú\n[CANCEL_META]:{"accountNumber":"1234567890"}' }
  const { calls, run } = await submitWithRow(legacy)
  await assert.rejects(run(), /đã được tiếp nhận/)
  assert.equal(calls.length, 1)
})

test('UI không nhận thành công khi PATCH lỗi hoặc 0 bản ghi', async () => {
  const failed = await submitWithRow(pending, { message: 'database unavailable' }, 500)
  await assert.rejects(failed.run(), /database unavailable/)
  const lostRace = await submitWithRow(pending, [])
  await assert.rejects(lostRace.run(), /yêu cầu khác/)
})

test('UI từ chối trạng thái thiếu và tiền hoàn bằng 0 trước khi PATCH', async () => {
  for (const row of [{ ...pending, refund_status: null }, { ...pending, refund_amount: 0 }]) {
    const { calls, run } = await submitWithRow(row)
    await assert.rejects(run(), /không còn đủ điều kiện/)
    assert.equal(calls.length, 1)
  }
})
