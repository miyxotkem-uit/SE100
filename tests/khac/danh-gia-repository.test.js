const test = require('node:test')
const assert = require('node:assert/strict')

const calls = []
let failure = null
const fake = {
  async rpc(name, args) {
    calls.push({ name, args })
    if (failure) return { data: null, error: failure }
    if (name === 'review_submit') return { data: { review: { id: 'r1', rating: args.p_rating } }, error: null }
    return { data: { items: [], total: 0, summary: { count: 0, average: null, distribution: {} } }, error: null }
  },
}
const path = require.resolve('../../src/infra/supabaseClient')
require.cache[path] = { id: path, filename: path, loaded: true, exports: { supabase: fake } }
const { DanhGiaRepository } = require('../../src/infra/danhGiaRepository')
const repo = new DanhGiaRepository()

test.beforeEach(() => { calls.length = 0; failure = null })

test('lưu đánh giá chỉ qua RPC cùng lời mời, không INSERT bảng trực tiếp', async () => {
  const review = await repo.luuDanhGia({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: 'Tốt' })
  assert.equal(review.id, 'r1')
  assert.deepEqual(calls, [{ name: 'review_submit', args: {
    p_booking_code: 'KNOCK-1', p_token: 'secret', p_rating: 5, p_comment: 'Tốt',
  } }])
  await assert.rejects(repo.luuDanhGia({ bookingCode: 'KNOCK-1' }), { code: 'INVALID_INVITATION' })
})

test('lỗi xác minh hoặc ghi CSDL không bị báo thành công', async () => {
  failure = { message: 'REVIEW_ALREADY_SUBMITTED' }
  await assert.rejects(repo.luuDanhGia({ bookingCode: 'KNOCK-1', token: 'secret', rating: 5, comment: 'Tốt' }),
    { code: 'REVIEW_ALREADY_SUBMITTED' })
})

test('đọc phòng qua RPC trả thống kê độc lập với trang hiện tại', async () => {
  const result = await repo.docDanhGiaTheoPhong('nook1', { page: 2, pageSize: 3 })
  assert.deepEqual(result, { items: [], count: 0, average: null, distribution: {}, total: 0 })
  assert.equal(calls[0].name, 'review_list')
  assert.equal(calls[0].args.p_room_id, 'nook1')
  assert.equal(calls[0].args.p_page, 2)
})
