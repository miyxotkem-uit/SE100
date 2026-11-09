const test = require('node:test')
const assert = require('node:assert/strict')

const moduleReady = import('../../src/ui/review-rpc.js')
const operationsReady = import('../../src/ui/review-operations.js')
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body })
const booking = { bookingCode: 'KNOCK-1', status: 'da_tra_phong', roomName: 'Nook 1' }
const review = { id: 'review-1', rating: 5, comment: 'Rất tốt', authorName: 'Khách Knock' }
const client = async (fetchImpl) => (await operationsReady).createReviewOperations(
  (await moduleReady).createReviewRpcApi({
    baseUrl: 'https://example.supabase.co', publicKey: 'publishable-test', fetchImpl,
  }),
)

test('không cấu hình Supabase thì không gọi mạng', async () => {
  const api = (await moduleReady).createReviewRpcApi({ baseUrl: '', publicKey: '', fetchImpl: () => assert.fail('network') })
  assert.equal(api.isConfigured, false)
  await assert.rejects(api.list(), { code: 'API_NOT_CONFIGURED' })
})

test('lời mời nhân viên dùng Bearer và không có token thì bị chặn', async () => {
  const api = await client(async (url, options) => {
    assert.match(url, /\/rpc\/review_create_invitation$/)
    assert.equal(options.headers.Authorization, 'Bearer staff-token')
    assert.deepEqual(JSON.parse(options.body), { p_booking_id: 'booking-uuid' })
    return response({ token: 'invitation' })
  })
  await assert.rejects(api.createInvitation({ bookingId: 'booking-uuid' }), { code: 'UNAUTHORIZED' })
  assert.deepEqual(await api.createInvitation({ bookingId: 'booking-uuid', accessToken: 'staff-token' }), { token: 'invitation' })
})

test('đọc ngữ cảnh, kiểm luật và gửi đúng dữ liệu đã chuẩn hóa', async () => {
  const calls = []
  const api = await client(async (url, options) => {
    const name = url.split('/').pop()
    calls.push({ name, args: JSON.parse(options.body) })
    if (name === 'review_context') return response({ booking, review: null })
    if (name === 'review_submit') return response({ review })
    throw new Error('unexpected RPC')
  })
  const saved = await api.submit({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: '  Rất tốt  ' })
  assert.equal(saved.text, 'Rất tốt')
  assert.deepEqual(calls.map((call) => call.name), ['review_context', 'review_submit'])
  assert.equal(calls[1].args.p_comment, 'Rất tốt')
  assert.equal(calls[1].args.p_token, 'secret')
  assert.equal(calls[1].args.title, undefined)
})

test('đơn đã đánh giá, đơn chưa trả phòng và số sao sai không gửi RPC ghi', async () => {
  let submits = 0
  const api = await client(async (url) => {
    if (url.endsWith('review_submit')) submits += 1
    return response({ booking, review })
  })
  await assert.rejects(api.submit({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: 'Tốt' }),
    { code: 'REVIEW_ALREADY_SUBMITTED' })
  assert.equal(submits, 0)
  const invalid = await client(async () => response({ booking: { ...booking, status: 'da_dat' }, review: null }))
  await assert.rejects(invalid.submit({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: 'Tốt' }),
    { code: 'BOOKING_NOT_COMPLETED' })
  const badRating = await client(async (url) => {
    if (url.endsWith('review_submit')) submits += 1
    return response({ booking, review: null })
  })
  await assert.rejects(badRating.submit({ bookingCode: 'KNOCK-1', token: 'secret', rating: 3.5, comment: 'Tốt' }),
    { code: 'VALIDATION_ERROR' })
  assert.equal(submits, 0)
})

test('lỗi token, lỗi Supabase và hai lần gửi không báo thành công giả', async () => {
  const invalid = await client(async () => response({ message: 'INVALID_INVITATION' }, 400))
  await assert.rejects(invalid.getContext({ bookingCode: 'KNOCK-1', token: 'bad' }), { code: 'INVALID_INVITATION' })
  let writes = 0
  const api = await client(async (url) => {
    if (url.endsWith('review_context')) return response({ booking, review: null })
    writes += 1
    return writes === 1 ? response({ review }) : response({ message: 'REVIEW_ALREADY_SUBMITTED' }, 400)
  })
  const results = await Promise.allSettled([
    api.submit({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: 'Tốt' }),
    api.submit({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: 'Tốt' }),
  ])
  assert.deepEqual(results.map((result) => result.status), ['fulfilled', 'rejected'])
  assert.equal(results[1].reason.code, 'REVIEW_ALREADY_SUBMITTED')
})

test('thống kê phòng là dữ liệu toàn phòng, độc lập bộ lọc và trang hiện tại', async () => {
  const api = await client(async (url, options) => {
    assert.match(url, /\/rpc\/review_list$/)
    assert.deepEqual(JSON.parse(options.body), {
      p_room_id: 'nook1', p_rating: 5, p_sort: 'highest', p_page: 2, p_page_size: 3,
    })
    return response({ items: [review], total: 1, summary: { count: 4, average: 4.3, distribution: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2 } } })
  })
  const data = await api.list({ roomId: 'nook1', rating: 5, sort: 'highest', page: 2 })
  assert.equal(data.total, 1)
  assert.equal(data.summary.count, 4)
  assert.equal(data.items[0].name, 'Khách Knock')
})
