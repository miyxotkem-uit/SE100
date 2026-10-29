const test = require('node:test')
const assert = require('node:assert/strict')
const { LuatHuyPhongService } = require('../../dist/domain/luat-huy-phong.service')
const { HuyPhongUseCase } = require('../../dist/app/huy-phong.service')

const account = { bookingCode: 'BK-1', bank: 'ACB', accountNumber: '1234567890', accountHolder: 'NGUYEN A' }

function makeUseCase(refundStatus, refundAmount = 100000) {
  let writes = 0
  const booking = { bookingCode: 'BK-1', status: 'da_huy', refundStatus, refundAmount }
  const repo = {
    async docThongTinHuyPhong() { return { ...booking } },
    async capNhatTaiKhoanHoanTien() {
      writes++
      booking.refundStatus = 'da_tiep_nhan_tai_khoan'
      return { refund_status: booking.refundStatus }
    },
  }
  return { useCase: new HuyPhongUseCase(new LuatHuyPhongService(), repo), writes: () => writes }
}

test('Use Case nhận lần đầu và từ chối lần hai cùng hoặc khác tài khoản', async () => {
  const { useCase, writes } = makeUseCase('cho_cap_nhat_tai_khoan')
  await useCase.capNhatTaiKhoanHoan(account)
  await assert.rejects(useCase.capNhatTaiKhoanHoan(account), /Không thể tiếp nhận/)
  await assert.rejects(useCase.capNhatTaiKhoanHoan({ ...account, accountNumber: '9999999999' }), /Không thể tiếp nhận/)
  assert.equal(writes(), 1)
})

test('Use Case chặn trạng thái thiếu, lạ và tiền hoàn bằng 0', async () => {
  for (const status of [undefined, 'unknown', 'da_nhan_tai_khoan']) {
    const { useCase, writes } = makeUseCase(status)
    await assert.rejects(useCase.capNhatTaiKhoanHoan(account), /Không thể tiếp nhận/)
    assert.equal(writes(), 0)
  }
  const { useCase, writes } = makeUseCase('cho_cap_nhat_tai_khoan', 0)
  await assert.rejects(useCase.capNhatTaiKhoanHoan(account), /Không thể tiếp nhận/)
  assert.equal(writes(), 0)
})

function loadRepository(booking, { updateError = null } = {}) {
  const clientPath = require.resolve('../../src/infra/supabaseClient')
  const repoPath = require.resolve('../../src/infra/huyPhongRepository')
  const previousClient = require.cache[clientPath]
  const previousRepo = require.cache[repoPath]
  let updateAttempts = 0
  const supabase = {
    from(table) {
      assert.equal(table, 'bookings')
      return {
        select() {
          return { eq() { return { async maybeSingle() { return { data: { ...booking }, error: null } } } } }
        },
        update(payload) {
          const filters = []
          const query = {
            eq(column, value) { filters.push((row) => row[column] === value); return query },
            gt(column, value) { filters.push((row) => Number(row[column]) > value); return query },
            in(column, values) { filters.push((row) => values.includes(row[column])); return query },
            is(column, value) { filters.push((row) => row[column] === value); return query },
            async select() {
              updateAttempts++
              if (updateError) return { data: null, error: { message: updateError } }
              if (!filters.every((check) => check(booking))) return { data: [], error: null }
              Object.assign(booking, payload)
              return { data: [{ ...booking }], error: null }
            },
          }
          return query
        },
      }
    },
  }
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: { supabase } }
  delete require.cache[repoPath]
  const { HuyPhongRepository } = require(repoPath)
  if (previousClient) require.cache[clientPath] = previousClient
  else delete require.cache[clientPath]
  if (previousRepo) require.cache[repoPath] = previousRepo
  else delete require.cache[repoPath]
  const repo = new HuyPhongRepository()
  repo._cache = new Map()
  return { repo, attempts: () => updateAttempts }
}

function cancelledBooking(overrides = {}) {
  return {
    id: 'id-1', booking_code: 'BK-1', status: 'da_huy', refund_amount: 100000,
    refund_status: 'cho_cap_nhat_tai_khoan', refund_bank: null,
    refund_account_number: null, refund_account_holder: null, refund_received_at: null,
    deposit_paid: 100000, check_in: '2026-11-10', check_out: '2026-11-12',
    ...overrides,
  }
}

test('Repository đọc trạng thái đã nhận từ bất kỳ trường tài khoản cũ nào', async () => {
  const booking = cancelledBooking({ refund_status: 'chua_yeu_cau', refund_bank: 'ACB' })
  const { repo } = loadRepository(booking)
  const info = await repo.docThongTinHuyPhong('BK-1')
  assert.equal(info.refundStatus, 'da_tiep_nhan_tai_khoan')
})

test('Repository giữ trạng thái thiếu là thiếu để Use Case từ chối', async () => {
  const { repo } = loadRepository(cancelledBooking({ refund_status: null }))
  const info = await repo.docThongTinHuyPhong('BK-1')
  assert.equal(info.refundStatus, null)
})

test('Repository chỉ ghi một lần; hai yêu cầu đồng thời có một kết quả thành công', async () => {
  const booking = cancelledBooking()
  const { repo, attempts } = loadRepository(booking)
  const writes = await Promise.allSettled([
    repo.capNhatTaiKhoanHoanTien('BK-1', account),
    repo.capNhatTaiKhoanHoanTien('BK-1', { ...account, accountNumber: '9999999999' }),
  ])
  assert.equal(writes.filter((item) => item.status === 'fulfilled').length, 1)
  assert.equal(writes.filter((item) => item.status === 'rejected').length, 1)
  assert.equal(attempts(), 2)
  assert.equal(booking.refund_account_number, '1234567890')
  await assert.rejects(repo.capNhatTaiKhoanHoanTien('BK-1', account), /đã được tiếp nhận/)
})

test('Repository không báo thành công và không cập nhật cache khi Supabase lỗi', async () => {
  const { repo } = loadRepository(cancelledBooking(), { updateError: 'database unavailable' })
  await assert.rejects(repo.capNhatTaiKhoanHoanTien('BK-1', account), /database unavailable/)
  assert.equal(repo._cache.has('BK-1'), false)
})
