const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { LuatQuanLyCore } = require('../../dist/domain/luat-quan-ly.core')
const { QuanLyRepository } = require('../../src/infra/quanLyRepository')

const luat = new LuatQuanLyCore()
const daDat = { maPhong: 'P1', ngayNhan: '2026-11-12', ngayTra: '2026-11-14', trangThai: 'da_dat', total_price: 1_000_000, tienCocDaTra: 300_000 }
const noShow = { maPhong: 'P2', ngayNhan: '2026-11-12', ngayTra: '2026-11-14', trangThai: 'no_show', total_price: 2_000_000, tienCocDaTra: 600_000, soTienDaThuThem: 0 }

test('#160: core chỉ cộng tiền thực nhận của đơn no_show, không ghi công nợ', () => {
  assert.deepEqual(luat.tinhBaoCaoDoanhThu([daDat, noShow]), {
    tongDoanhThuHieuLuc: 1_600_000, soDonHieuLuc: 1, choThanhToan: 0,
    soDonChoThanhToan: 0, soDonDaHuy: 0, tongCocDaThu: 900_000,
    tongDaThu: 900_000, congNoConLai: 700_000,
  })
  assert.equal(luat.tinhBaoCaoDoanhThu([{ ...noShow, soTienDaThuThem: 100_000 }]).tongDaThu, 700_000)
})

test('#160: đơn no_show không vào tỷ lệ lấp đầy', () => {
  assert.equal(luat.tinhTyLeLapDay([noShow], 2, '2026-11-12', '2026-11-14').soDemCoKhach, 0)
})

test('#160: manager-operations không loại đơn no_show khỏi báo cáo', async () => {
  const { createManagerOperations } = await import('../../src/ui/manager-operations.js')
  const booking = { id: 'B1', booking_code: 'B1', room_id: 'P1', room_ids: ['P1'], status: 'no_show', total_price: 2_000_000, deposit_paid: 600_000, additional_paid: 0, check_in: '2026-11-12', check_out: '2026-11-14' }
  const room = { id: 'P1', name: 'Phòng 1', type: 'Tiêu chuẩn', price: 1_000_000, max_guests: 3, standard_guests: 2, is_active: true }
  const op = createManagerOperations({ readManagerData: async () => ({ rooms: [room], bookings: [booking] }) }, undefined, () => new Date('2026-11-12T12:00:00.000Z'))
  const { report } = await op.load()
  assert.deepEqual(report.excludedBookings, [])
  assert.equal(report.revenue.tongDoanhThuHieuLuc, 600_000)
  assert.equal(report.revenue.congNoConLai, 0)
})

test('#160: quanLyRepository cho cùng kết quả với core cho đơn no_show', async () => {
  const repo = new QuanLyRepository()
  repo.docDanhSachDonDatPhong = async () => [
    { status: 'da_dat', total_price: 1_000_000, deposit_paid: 300_000 },
    { status: 'no_show', total_price: 2_000_000, deposit_paid: 600_000, additional_paid: 0 },
  ]
  const { tongPhaiHoan, tongThucHoan, tongThuRong, ...bookingTotals } = await repo.docBaoCaoDoanhThu()
  assert.deepEqual(bookingTotals, luat.tinhBaoCaoDoanhThu([daDat, noShow]))
  assert.deepEqual([tongPhaiHoan, tongThucHoan, tongThuRong], [0, 0, 900_000])
})
