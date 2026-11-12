const { test } = require('node:test')
const assert = require('node:assert/strict')

const moduleReady = import('../../src/ui/review-api.js')
const reviewDto = {
  id: 'review-1', rating: 5, title: 'Kỳ nghỉ yên tĩnh', comment: 'Phòng sạch và sáng.',
  authorName: 'Khách mẫu', createdAt: '2026-11-05T00:00:00Z', roomName: 'Nook 2', nights: 2,
  photos: [{ id: 'photo-1', url: 'https://images.example.test/photo-1.jpg' }], helpful: 7,
}
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body })
async function client(handler, options = {}) {
  const { createReviewApi } = await moduleReady
  return createReviewApi({ baseUrl: 'https://api.example.test/reviews-api/', fetchImpl: handler, ...options })
}

test('unconfigured API and missing invitation token make no network request', async () => {
  const api = await client(() => assert.fail('must not fetch'), { baseUrl: '' })
  await assert.rejects(api.list(), (error) => error.code === 'API_NOT_CONFIGURED')
  await assert.rejects(api.getContext({ bookingCode: 'KNOCK-1', token: '' }), (error) => error.code === 'INVALID_INVITATION')
})

test('invalid or whitespace API URL remains unconfigured and makes no invitation request', async () => {
  for (const baseUrl of ['   ', 'not-a-url', 'file:///reviews', 'javascript:invalid']) {
    const api = await client(() => assert.fail('must not fetch'), { baseUrl })
    assert.equal(api.isConfigured, false)
    await assert.rejects(api.createInvitation({ bookingId: 'booking-1', accessToken: 'staff-token' }), (error) => error.code === 'API_NOT_CONFIGURED')
  }
})

test('context uses server state, passes the invitation in a header and abort signal', async () => {
  const signal = new AbortController().signal
  const api = await client(async (url, options) => {
    assert.equal(new URL(url).searchParams.get('booking'), 'KNOCK + 1')
    assert.equal(new URL(url).searchParams.has('token'), false)
    assert.equal(options.headers['X-Review-Token'], 'invitation-only')
    assert.equal(options.signal, signal)
    assert.equal(options.credentials, 'omit')
    return response({ booking: { bookingCode: 'KNOCK + 1', status: 'da_tra_phong' }, review: null })
  })
  assert.equal((await api.getContext({ bookingCode: 'KNOCK + 1', token: 'invitation-only', signal })).booking.status, 'da_tra_phong')
})

test('context refuses incomplete bookings and mismatched booking responses', async () => {
  const api = await client(async () => response({ booking: { bookingCode: 'KNOCK-1', status: 'da_nhan_phong' } }))
  await assert.rejects(api.getContext({ bookingCode: 'KNOCK-1', token: 'guest-token' }), (error) => error.code === 'BOOKING_NOT_COMPLETED')
  const mismatched = await client(async () => response({ booking: { bookingCode: 'KNOCK-2', status: 'da_tra_phong' } }))
  await assert.rejects(mismatched.getContext({ bookingCode: 'KNOCK-1', token: 'guest-token' }), (error) => error.code === 'INVALID_RESPONSE')
})

test('list uses server counts, pagination, sorting and maps public review fields', async () => {
  const api = await client(async (url) => {
    const query = new URL(url).searchParams
    assert.equal(query.get('rating'), '5')
    assert.equal(query.get('sort'), 'highest')
    assert.equal(query.get('page'), '2')
    assert.equal(query.get('pageSize'), '3')
    return response({ items: [reviewDto], total: 8, summary: { count: 12, average: 4.25, distribution: { 5: 8, 3: 4 }, categoryAverages: { cleanliness: 4.8 } } })
  })
  const result = await api.list({ rating: 5, sort: 'highest', page: 2, pageSize: 3 })
  assert.equal(result.total, 8)
  assert.equal(result.summary.count, 12)
  assert.equal(result.summary.average, 4.25)
  assert.equal(result.items[0].text, reviewDto.comment)
  assert.equal(result.items[0].name, reviewDto.authorName)
  assert.deepEqual(result.items[0].photos, [reviewDto.photos[0].url])
})

test('empty list stays empty and malformed data is rejected instead of using samples', async () => {
  const api = await client(async () => response({ items: [], total: 0, summary: { count: 0, average: null, distribution: {} } }))
  const result = await api.list()
  assert.deepEqual(result.items, [])
  assert.equal(result.summary.average, null)
  const malformed = await client(async () => response({ items: [{ ...reviewDto, rating: 9 }], total: 1, summary: { count: 1, average: 9, distribution: {} } }))
  await assert.rejects(malformed.list(), (error) => error.code === 'INVALID_RESPONSE')
})

test('FR-06 submit needs only stars and comment and does not send demo extensions', async () => {
  const payload = { bookingCode: 'KNOCK-1', rating: 5, comment: reviewDto.comment }
  const api = await client(async (_url, options) => {
    assert.equal(options.method, 'POST')
    assert.equal(options.headers['Content-Type'], 'application/json')
    assert.equal(options.headers['X-Review-Token'], 'guest-token')
    assert.deepEqual(JSON.parse(options.body), payload)
    const { title: _title, ...reviewWithoutTitle } = reviewDto
    return response({ review: reviewWithoutTitle }, 201)
  })
  const result = await api.submit({ ...payload, token: 'guest-token', title: 'demo only', photoIds: ['demo'], consent: false })
  assert.equal(result.id, 'review-1')
  assert.equal(result.title, '')
})

test('API rejection and network failure never resolve as a successful review', async () => {
  const api = await client(async () => response({ error: { code: 'REVIEW_ALREADY_SUBMITTED' } }, 409))
  await assert.rejects(api.submit({ token: 'guest-token' }), (error) => error.code === 'REVIEW_ALREADY_SUBMITTED' && error.status === 409)
  const offline = await client(async () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(offline.list(), (error) => error.code === 'NETWORK_ERROR')
})

test('non-JSON success response is rejected instead of treating it as a saved review', async () => {
  const api = await client(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Invalid JSON') } }))
  await assert.rejects(api.submit({ bookingCode: 'KNOCK-1', token: 'guest-token', rating: 5, comment: 'Nội dung mẫu.' }), (error) => error.code === 'INVALID_RESPONSE')
})

test('issuing an invitation requires staff credentials and supports configured endpoint paths', async () => {
  const api = await client(async (url, options) => {
    assert.equal(new URL(url).pathname, '/reviews-api/staff/invitations')
    assert.equal(options.headers.Authorization, 'Bearer staff-token')
    assert.equal(options.headers['X-Review-Token'], undefined)
    assert.deepEqual(JSON.parse(options.body), { bookingId: 'booking-uuid' })
    return response({ token: 'api-generated-invitation' })
  }, { paths: { invitations: 'staff/invitations' } })
  await assert.rejects(api.createInvitation({ bookingId: 'booking-uuid' }), (error) => error.code === 'UNAUTHORIZED')
  assert.equal((await api.createInvitation({ bookingId: 'booking-uuid', accessToken: 'staff-token' })).token, 'api-generated-invitation')
})

test('abort remains distinguishable from connection failure', async () => {
  const abort = new Error('aborted')
  abort.name = 'AbortError'
  const aborted = await client(async () => { throw abort })
  await assert.rejects(aborted.list(), (error) => error === abort)
})
