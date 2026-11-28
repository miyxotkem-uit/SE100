const { test } = require('node:test')
const assert = require('node:assert/strict')
const ready = import('../../src/ui/guest-booking-client.js')
const { LOI_DU_LIEU_PHONG_CU } = require('../../dist/app/dat-phong.service')

// #133: adapter tự kiểm tuổi dữ liệu phòng trước POST, không chỉ dựa vào nút trên giao diện.
const phutTruoc = (phut) => new Date(Date.now() - phut * 60_000).toISOString()
const record = { booking_code: 'TD07-1', room_id: 'p1', room_ids: ['p1', 'p2'], guest_phone: '0900000000', status: 'cho_thanh_toan' }

async function client() {
  const { createGuestBookingClient } = await ready
  const calls = []
  const api = createGuestBookingClient({
    baseUrl: 'https://td07.example.test', publicKey: 'public-test-key',
    fetchImpl: async (url, options) => {
      calls.push({ url, options })
      return { ok: true, json: async () => [{ ...JSON.parse(options.body), id: 'booking-td07' }] }
    },
  })
  return { api, calls }
}

for (const [ten, roomsFetchedAt, loi] of [
  ['mot_phong_qua_1_gio', [phutTruoc(5), phutTruoc(61)], { message: LOI_DU_LIEU_PHONG_CU }],
  ['khong_co_thoi_diem_tai', undefined, /Không tải được dữ liệu phòng/],
  ['danh_sach_rong', [], /Không tải được dữ liệu phòng/],
  ['mot_phong_chua_tai', [phutTruoc(5), null], /Không tải được dữ liệu phòng/],
]) {
  test(`TD07_save_${ten}_tu_choi_va_khong_gui_supabase`, async () => {
    const { api, calls } = await client()
    await assert.rejects(api.save({ ...record, rooms_fetched_at: roomsFetchedAt }, { create: true }), loi)
    assert.equal(calls.length, 0)
  })
}

test('TD07_save_du_lieu_chua_qua_1_gio_gui_don_va_khong_ghi_cot_phu', async () => {
  const { api, calls } = await client()
  const saved = await api.save({ ...record, rooms_fetched_at: [phutTruoc(1), phutTruoc(59)] }, { create: true })
  assert.equal(saved.id, 'booking-td07')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].options.method, 'POST')
  const body = JSON.parse(calls[0].options.body)
  assert.equal('rooms_fetched_at' in body, false)
  assert.equal(new URL(calls[0].url).pathname, '/rest/v1/rpc/create_booking_hold')
  assert.equal(body.p_booking_code, 'TD07-1')
})

test('TD07_save_loi_ghi_van_tra_ve_nguoi_dung', async () => {
  const { createGuestBookingClient } = await ready
  const api = createGuestBookingClient({ baseUrl: 'https://td07.example.test', publicKey: 'k',
    fetchImpl: async () => ({ ok: false, json: async () => ({ message: 'loi' }) }) })
  await assert.rejects(api.save({ ...record, rooms_fetched_at: [phutTruoc(1)] }, { create: true }), /Không lưu được đơn/)
})
