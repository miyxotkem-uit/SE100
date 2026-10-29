const test = require('node:test')
const assert = require('node:assert/strict')

const fixed = new Date('2026-11-10T03:00:00.000Z')
const room = { id: 'P1', name: 'Phòng 1', type: 'Tiêu chuẩn', price: 1000000, max_guests: 3, standard_guests: 2, is_active: true }
const pending = { id: 'B1', booking_code: 'B1', room_id: 'P1', room_ids: ['P1'], status: 'cho_thanh_toan', payment_method: 'bank', receipt_url: 'receipt', total_price: 2000000, deposit_paid: 0, additional_paid: 0, check_in: '2026-11-12', check_out: '2026-11-14', created_at: fixed.toISOString() }

function mockRepo(booking = pending) {
  let currentBooking = { ...booking }
  let currentRoom = { ...room }
  let writes = 0
  return {
    get writes() { return writes },
    get booking() { return currentBooking },
    get room() { return currentRoom },
    async readManagerData() { return { rooms: [currentRoom], bookings: [currentBooking] } },
    async readManagerBooking() { return { ...currentBooking } },
    async readManagerRoom() { return { ...currentRoom } },
    async updateManagerBooking(id, expected, patch) {
      if (currentBooking.id !== id || currentBooking.status !== expected) throw new Error('Đơn đã thay đổi')
      writes++
      currentBooking = { ...currentBooking, ...patch }
      return { ...currentBooking }
    },
    async updateManagerRoom(id, expected, next) {
      if (currentRoom.id !== id || currentRoom.is_active !== expected) throw new Error('Phòng đã thay đổi')
      writes++
      currentRoom = { ...currentRoom, is_active: next }
      return { ...currentRoom }
    },
  }
}

async function operations(repo) {
  const { createManagerOperations } = await import('../../src/ui/manager-operations.js')
  return createManagerOperations(repo, undefined, () => fixed)
}

test('Duyệt đúng cọc 30%, lần hai bị từ chối và không ghi lại', async () => {
  const repo = mockRepo()
  const op = await operations(repo)
  assert.equal((await op.approve('B1', 600000)).status, 'da_dat')
  await assert.rejects(op.approve('B1', 600000), /đã nhận tiền cọc/)
  assert.equal(repo.writes, 1)
})

test('Chặn duyệt thiếu biên nhận, sai tiền và lỗi ghi', async () => {
  const repo = mockRepo({ ...pending, receipt_url: '' })
  const op = await operations(repo)
  await assert.rejects(op.approve('B1', 600000), /biên nhận/)
  assert.equal(repo.writes, 0)
  const repo2 = mockRepo()
  const op2 = await operations(repo2)
  await assert.rejects(op2.approve('B1', 500000), /30% hoặc 100%/)
  repo2.updateManagerBooking = async () => { throw new Error('RLS từ chối') }
  await assert.rejects(op2.approve('B1', 600000), /RLS từ chối/)
})

test('Từ chối chỉ đơn chờ chưa nhận cọc', async () => {
  const repo = mockRepo()
  const op = await operations(repo)
  assert.equal((await op.reject('B1')).status, 'da_huy')
  assert.equal(repo.booking.refund_amount, 0)
  await assert.rejects(op.reject('B1'), /Đơn chờ chuyển khoản/)
  const paidRepo = mockRepo({ ...pending, deposit_paid: 100000 })
  await assert.rejects((await operations(paidRepo)).reject('B1'), /đã nhận tiền cọc/)
})

test('Không khóa phòng có đơn xác nhận, khóa và mở phòng trống', async () => {
  const occupied = mockRepo({ ...pending, status: 'da_dat' })
  await assert.rejects((await operations(occupied)).toggleRoom('P1'), /đơn hiệu lực/)
  assert.equal(occupied.writes, 0)
  const free = mockRepo({ ...pending, status: 'da_huy' })
  const op = await operations(free)
  assert.equal((await op.toggleRoom('P1')).is_active, false)
  assert.equal((await op.toggleRoom('P1')).is_active, true)
  assert.equal(free.writes, 2)
})

test('Báo cáo combo cộng tiền một lần, lấp đầy theo từng phòng', async () => {
  const repo = mockRepo({ ...pending, status: 'da_dat', room_ids: ['P1', 'P2'], check_in: '2026-11-10', check_out: '2026-11-11', deposit_paid: 600000 })
  repo.readManagerData = async () => ({ rooms: [room, { ...room, id: 'P2', name: 'Phòng 2' }], bookings: [repo.booking] })
  const report = (await (await operations(repo)).load()).report
  assert.equal(report.revenue.tongDoanhThuHieuLuc, 2000000)
  assert.equal(report.occupancy.soDemCoKhach, 2)
  assert.equal(report.occupancy.tyLePhanTram, 100)
})

test('Vai trò lấy từ App Metadata, không tự nâng quyền', async () => {
  const { managerRole } = await import('../../src/ui/manager-repository.js')
  assert.equal(managerRole({ app_metadata: { role: 'manager' } }), 'manager')
  assert.equal(managerRole({ user_metadata: { role: 'manager' } }), null)
  assert.equal(managerRole({ app_metadata: { role: 'staff' } }), null)
})

test('Adapter không nhận 0 hoặc nhiều bản ghi cập nhật là thành công', async () => {
  const { oneUpdatedRow } = await import('../../src/ui/manager-repository.js')
  assert.throws(() => oneUpdatedRow([], 'Đơn'), /Hãy tải lại/)
  assert.throws(() => oneUpdatedRow([{}, {}], 'Phòng'), /Hãy tải lại/)
  assert.deepEqual(oneUpdatedRow([{ id: 'B1' }], 'Đơn'), { id: 'B1' })
})

test('Báo cáo cộng phụ thu đã ghi nhận và tiền thực thu', async () => {
  const repo = mockRepo({ ...pending, status: 'da_tra_phong', total_price: 2000000,
    deposit_paid: 600000, additional_fee: 100000, additional_paid: 1500000 })
  const report = (await (await operations(repo)).load()).report.revenue
  assert.equal(report.tongDoanhThuHieuLuc, 2100000)
  assert.equal(report.tongDaThu, 2100000)
  assert.equal(report.congNoConLai, 0)
})

test('Đơn có tiền thu vượt tổng không làm mất danh sách phòng và đơn', async () => {
  const repo = mockRepo({ ...pending, status: 'da_tra_phong', deposit_paid: 600000, additional_paid: 12233333 })
  const data = await (await operations(repo)).load()
  assert.equal(data.rooms.length, 1)
  assert.equal(data.bookings.length, 1)
  assert.equal(data.report.roomTypes.length, 1)
  assert.equal(data.report.revenue.tongDoanhThuHieuLuc, 0)
  assert.equal(data.report.excludedBookings.length, 1)
  assert.equal(data.report.excludedBookings[0].code, 'B1')
})

test('Báo cáo tạm tính chỉ cộng đơn hợp lệ và nêu rõ đơn bị loại', async () => {
  const valid = { ...pending, id: 'B2', booking_code: 'B2', status: 'da_dat', deposit_paid: 600000 }
  const invalid = { ...pending, id: 'B3', booking_code: 'B3', status: 'da_tra_phong', deposit_paid: 600000, additional_paid: 12233333 }
  const repo = mockRepo(valid)
  repo.readManagerData = async () => ({ rooms: [room], bookings: [valid, invalid] })
  const report = (await (await operations(repo)).load()).report
  assert.equal(report.revenue.tongDoanhThuHieuLuc, 2000000)
  assert.equal(report.revenue.soDonHieuLuc, 1)
  assert.deepEqual(report.excludedBookings.map((item) => item.code), ['B3'])
})
