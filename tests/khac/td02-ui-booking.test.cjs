const { test } = require('node:test')
const assert = require('node:assert/strict')
const ready = import('../../src/ui/guest-booking-client.js')
const code = '123e4567-e89b-42d3-a456-426614174000'
const record = { booking_code: 'TD02 + 1', guest_phone: '0901234567', status: 'cho_thanh_toan', admin_override_code: ` ${code} ` }
const response = (body, status = 200) => ({ ok: status < 400, status, json: async () => body })
// TD-07: đơn mới phải mang thời điểm tải phòng còn hạn.
const tuoi = (value) => ({ ...value, rooms_fetched_at: [new Date().toISOString()] })

async function client(fetchImpl, options = {}) {
  const { createGuestBookingClient } = await ready
  return createGuestBookingClient({ baseUrl: 'https://td02.example.test/', publicKey: 'public-test-key', fetchImpl, ...options })
}

test('TD02 UI: INSERT gửi mã đã trim và giữ nguyên dữ liệu đầu vào', async () => {
  const api = await client(async (url, options) => {
    assert.equal(url, 'https://td02.example.test/rest/v1/bookings')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Prefer, 'return=representation')
    assert.deepEqual(JSON.parse(options.body), { ...record, admin_override_code: code })
    return response([{ ...record, id: 'booking-1', admin_override_code: null }])
  })
  assert.equal((await api.save(tuoi(record), { create: true })).id, 'booking-1')
  assert.equal(record.admin_override_code, ` ${code} `)
})

test('TD02 UI: tạo đơn rồi thanh toán không gửi lại mã đã tiêu', async () => {
  let inserted = false
  const api = await client(async (url, options) => {
    const body = JSON.parse(options.body)
    if (options.method === 'POST') {
      assert.equal(body.admin_override_code, code)
      inserted = true
    } else {
      assert.ok(inserted)
      assert.equal(options.method, 'PATCH')
      assert.equal(Object.hasOwn(body, 'admin_override_code'), false, 'trigger không cho gắn lại mã trên đơn đang mở')
      assert.equal(new URL(url).searchParams.get('booking_code'), `eq.${record.booking_code}`)
      assert.equal(new URL(url).searchParams.get('status'), 'eq.cho_thanh_toan')
    }
    return response([{ ...body, id: 'booking-1', admin_override_code: null }])
  })
  await api.save(tuoi(record), { create: true })
  for (const status of ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat']) {
    assert.equal((await api.save({ ...record, status })).status, status)
  }
})

test('TD02 UI: mã không bắt buộc trên INSERT; gửi null nếu để trống', async () => {
  const api = await client(async (_url, options) => {
    assert.equal(JSON.parse(options.body).admin_override_code, null)
    return response([{ id: 'booking-1' }])
  })
  await api.save(tuoi({ ...record, admin_override_code: '' }), { create: true })
})

test('TD02 UI: create=false PATCH không gửi mã duyệt hoặc số điện thoại', async () => {
  let requests = 0
  const api = await client(async (_url, options) => {
    requests++
    assert.equal(options.method, 'PATCH')
    const body = JSON.parse(options.body)
    assert.equal(Object.hasOwn(body, 'admin_override_code'), false)
    assert.equal(Object.hasOwn(body, 'guest_phone'), false)
    assert.equal(body.receipt_url, 'https://td02.example.test/receipt')
    return response([{ ...body, id: 'booking-1' }])
  })
  await api.save({ ...record, receipt_url: 'https://td02.example.test/receipt' }, { create: false })
  assert.equal(requests, 1)
  assert.equal(record.admin_override_code, ` ${code} `)
})

test('TD02 UI: mã sai định dạng UUID bị chặn trước API; PATCH bỏ qua mã cũ', async () => {
  const { isOverrideCodeValid } = await ready
  assert.equal(isOverrideCodeValid(''), true)
  assert.equal(isOverrideCodeValid(code), true)
  assert.equal(isOverrideCodeValid('ma-khong-hop-le'), false)
  const api = await client(() => assert.fail('không gọi API khi mã INSERT sai định dạng'))
  await assert.rejects(api.save(tuoi({ ...record, admin_override_code: 'sai-ma' }), { create: true }), /không đúng định dạng/)
  const updating = await client(async (_url, options) => {
    assert.equal(Object.hasOwn(JSON.parse(options.body), 'admin_override_code'), false)
    return response([{ id: 'booking-1' }])
  })
  await updating.save({ ...record, admin_override_code: 'sai-ma' })
})

for (const [message, expected] of [
  ['TD02_LIMIT_3: Chặn đơn thứ tư', /tối đa 3 đơn/],
  ['TD02_INVALID_CODE: Mã đã dùng', /đã được sử dụng/],
  ['TD02_BAD_PHONE: Số không hợp lệ', /10–11 chữ số/],
  ['TD02_CODE_NOT_ALLOWED: Không gắn lại mã', /chỉ được dùng khi tạo đơn mới/],
]) {
  test(`TD02 UI: ánh xạ riêng ${message.split(':')[0]}`, async () => {
    const api = await client(async () => response({ code: 'P0001', message }, 400))
    await assert.rejects(api.save(tuoi(record), { create: true }), expected)
  })
}

test('#128 UI: CSDL chặn trùng lịch thì báo phòng vừa được đặt', async () => {
  const api = await client(async () => response({ code: '23P01', message: 'conflicting key value violates exclusion constraint "bookings_no_room_overlap"' }, 409))
  await assert.rejects(api.save(tuoi(record), { create: true }), /Phòng vừa được khách khác đặt/)
})

test('TD02 UI: lỗi SQL khác không bị nhận nhầm là lỗi hạn mức', async () => {
  const api = await client(async () => response({ code: '23503', message: 'Lỗi tham chiếu phòng' }, 400))
  await assert.rejects(api.save(record), /Không lưu được đơn/)
})

test('TD02 UI: PATCH không cập nhật được hoặc phản hồi sai không báo thành công', async () => {
  for (const rows of [[], [{ id: 'a' }, { id: 'b' }], null]) {
    const api = await client(async () => response(rows))
    await assert.rejects(api.save(record), /Đơn đã thay đổi trạng thái hoặc hết hạn/)
  }
})

test('TD02 UI: thiếu cấu hình không gọi API', async () => {
  const api = await client(() => assert.fail('không gọi API thật'), { baseUrl: '' })
  await assert.rejects(api.save(record), /Thiếu cấu hình Supabase/)
})
