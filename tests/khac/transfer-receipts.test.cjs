const { test, before } = require('node:test')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')

let receipts, createGuestBookingClient, createBookingRecord, guiBienNhanMotLan
const receiptPath = 'BOOK-129/receipt'
const legacyPath = 'BOOK-129/12345678-1234-1234-1234-123456789abc.pdf'
const uploadId = '12345678-1234-1234-1234-123456789abc'
before(async () => {
  const load = (file) => import(pathToFileURL(path.resolve(__dirname, '../../src/ui', file)).href)
  receipts = await load('booking-receipts.js')
  ;({ createGuestBookingClient } = await load('guest-booking-client.js'))
  ;({ createBookingRecord } = await load('booking-record.js'))
  ;({ guiBienNhanMotLan } = await load('booking-submit.js'))
})

test('biên nhận nhận đúng ba MIME và giới hạn 10 MB, từ chối tệp rỗng', () => {
  for (const [type, extension] of [['image/jpeg', 'jpg'], ['image/png', 'png'], ['application/pdf', 'pdf']]) {
    assert.equal(receipts.receiptExtension({ type, size: 10 * 1024 * 1024 }), extension)
  }
  for (const file of [null, { type: 'text/html', size: 100 }, { type: 'image/png', size: 0 },
    { type: 'image/png', size: 10 * 1024 * 1024 + 1 }]) {
    assert.throws(() => receipts.receiptExtension(file), RangeError)
  }
})

test('upload gửi nội dung tệp, không dùng tên tệp làm địa chỉ biên nhận', async () => {
  const file = { name: '../../receipt.pdf', type: 'application/pdf', size: 200 }
  let uploaded
  const client = createGuestBookingClient({ baseUrl: 'https://receipts.invalid', publicKey: 'public-test',
    fetchImpl: async (url, options) => { uploaded = { url, options }; return Response.json({}) } })
  const storedPath = await client.uploadReceipt('BOOK-129', file)
  assert.equal(storedPath, receiptPath)
  assert.equal(uploaded.options.headers['x-upsert'], 'true')
  assert.match(JSON.parse(atob(uploaded.options.headers['x-metadata'])).receipt_upload_id, /^[0-9a-f-]{36}$/)
  assert.equal(uploaded.url, `https://receipts.invalid/storage/v1/object/booking-receipts/${storedPath}`)
  assert.equal(uploaded.options.body, file)
  assert.equal(uploaded.options.method, 'POST')
})

test('upload thất bại báo lỗi trước khi có thể ghi trạng thái đơn', async () => {
  const requests = []
  const client = createGuestBookingClient({ baseUrl: 'https://receipts.invalid', publicKey: 'public-test',
    fetchImpl: async (url) => { requests.push(url); return new Response('', { status: 403 }) } })
  await assert.rejects(client.uploadReceipt('BOOK-129', { type: 'image/png', size: 200 }), /vẫn đang chờ thanh toán/)
  assert.equal(requests.length, 1)
  assert.ok(requests.every((url) => url.includes('/storage/v1/')))
})

test('đơn chờ duyệt lưu đường dẫn Storage và không ghi tiền khách khai', () => {
  const record = createBookingRecord({ rooms: [{ id: 'room-1', price: 1_000_000, max_guests: 2 }],
    search: { nights: 1, adults: 1 }, details: { roomGuests: [{ roomId: 'room-1', adults: 1, children: 0 }] }, code: 'BOOK-129',
    status: 'cho_duyet_coc', depositPercent: 100, paymentMethod: 'bank', receiptPath })
  assert.equal(record.deposit_paid, 0)
  assert.equal(record.receipt_url, receiptPath)
})

test('thử lại PATCH chỉ nhận đơn đã lưu cùng mã, trạng thái và đường dẫn biên nhận', async () => {
  const record = { booking_code: 'BOOK-129', status: 'cho_duyet_coc', receipt_url: receiptPath,
    receipt_upload_id: uploadId, deposit_paid: 0, total_price: 1_000_000, room_id: 'room-1' }
  const requests = []
  const client = createGuestBookingClient({ baseUrl: 'https://receipts.invalid', publicKey: 'public-test',
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      return Response.json(url.endsWith('/submit_guest_booking_receipt') ? null : record)
    } })
  assert.deepEqual(await client.save(record), record)
  assert.equal(requests.length, 2)
  const submit = JSON.parse(requests[0].options.body)
  assert.match(requests[0].url, /\/rpc\/submit_guest_booking_receipt$/)
  assert.equal(submit.p_receipt_url, receiptPath)
  assert.equal(submit.p_receipt_upload_id, uploadId)
  assert.equal('deposit_paid' in submit, false)
  assert.equal('p_total_price' in submit, false)
  assert.match(requests[1].url, /\/rpc\/get_guest_booking_attempt$/)
  const lookup = JSON.parse(requests[1].options.body)
  assert.equal(lookup.p_booking_code, 'BOOK-129')
  assert.equal(lookup.p_receipt_upload_id, uploadId)
  assert.equal(lookup.p_receipt_url, receiptPath)
})

test('không coi PATCH rỗng là thành công khi không tìm thấy biên nhận đã lưu', async () => {
  const client = createGuestBookingClient({ baseUrl: 'https://receipts.invalid', publicKey: 'public-test',
    fetchImpl: async () => Response.json([]) })
  await assert.rejects(client.save({ booking_code: 'BOOK-129', status: 'cho_duyet_coc', receipt_url: receiptPath }), /đã thay đổi trạng thái/)
})

test('hết giờ sau khi mất phản hồi PATCH vẫn đối chiếu biên nhận đã lưu', async () => {
  const pending = { booking_code: 'BOOK-129', status: 'cho_duyet_coc', receipt_url: receiptPath }
  const requests = []
  const client = createGuestBookingClient({ baseUrl: 'https://receipts.invalid', publicKey: 'public-test',
    fetchImpl: async (url, options) => {
      requests.push(url.includes('/storage/') ? 'upload' : url.split('/').at(-1))
      if (url.endsWith('/submit_guest_booking_receipt')) throw new TypeError('Mất phản hồi')
      return Response.json(url.includes('/storage/') ? {} : pending)
    } })
  const ref = { current: null }
  const args = { code: pending.booking_code, file: { type: 'application/pdf', size: 200 },
    hetHan: () => false, taoDuongDan: () => receiptPath, taiLen: client.uploadReceipt,
    luu: (path) => client.save({ ...pending, receipt_url: path }), docLai: client.findSubmittedReceipt }
  await assert.rejects(guiBienNhanMotLan(ref, args), /Mất phản hồi/)
  assert.deepEqual(await guiBienNhanMotLan(ref, { ...args, hetHan: () => true }), pending)
  assert.deepEqual(requests, ['upload', 'submit_guest_booking_receipt', 'get_guest_booking_attempt'])
})

test('mất phản hồi upload thì thử lại cùng đường dẫn và mã lượt với UPSERT', async () => {
  const pending = { booking_code: 'BOOK-129', status: 'cho_duyet_coc', receipt_url: receiptPath }
  const uploaded = []
  const client = createGuestBookingClient({ baseUrl: 'https://receipts.invalid', publicKey: 'public-test',
    fetchImpl: async (url, options) => {
      if (url.endsWith('/submit_guest_booking_receipt')) return Response.json(pending)
      uploaded.push([url, options.headers['x-metadata']])
      if (uploaded.length === 1) throw new TypeError('Mất phản hồi')
      return Response.json({})
    } })
  const ref = { current: null }
  const args = { code: pending.booking_code, file: { type: 'application/pdf', size: 200 },
    hetHan: () => false, taoDuongDan: () => receiptPath, taiLen: client.uploadReceipt,
    luu: (path) => client.save({ ...pending, receipt_url: path }), docLai: client.findSubmittedReceipt }
  await assert.rejects(guiBienNhanMotLan(ref, args), /Không tải được biên nhận/)
  assert.deepEqual(await guiBienNhanMotLan(ref, args), pending)
  assert.equal(uploaded.length, 2)
  assert.deepEqual(uploaded[0], uploaded[1])
})

test('đọc biên nhận dùng JWT và liên kết có hạn; URL cũ không được dùng làm đường dẫn', async () => {
  const previousFetch = global.fetch
  let request
  global.fetch = async (url, options) => { request = { url, options }; return Response.json({ signedURL: '/object/sign/receipt?token=fake' }) }
  try {
    assert.equal(await receipts.signedReceiptUrl('https://receipts.invalid', 'public-test', 'staff-test-jwt', receiptPath),
      'https://receipts.invalid/storage/v1/object/sign/receipt?token=fake')
    await receipts.signedReceiptUrl('https://receipts.invalid', 'public-test', 'staff-test-jwt', legacyPath)
    assert.ok(request.url.endsWith(legacyPath))
    assert.equal(request.options.headers.Authorization, 'Bearer staff-test-jwt')
    assert.equal(JSON.parse(request.options.body).expiresIn, receipts.RECEIPT_LINK_SECONDS)
    await assert.rejects(receipts.signedReceiptUrl('https://receipts.invalid', 'public-test', 'jwt', 'https://old.invalid/file.pdf'), /Biên nhận cũ/)
    global.fetch = async () => new Response('', { status: 403 })
    await assert.rejects(receipts.signedReceiptUrl('https://receipts.invalid', 'public-test', 'jwt', receiptPath), /quyền đọc/)
  } finally { global.fetch = previousFetch }
})
