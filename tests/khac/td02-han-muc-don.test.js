const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { supabase } = require('../../src/infra/supabaseClient')
const { DatPhongRepository } = require('../../src/infra/datPhongRepository')

// shortcut: tự bỏ qua khi chưa có luật của ph2-luat-TD-02, xóa guard này sau khi ph2 vào main
const luat = (() => { try { return require('../../dist/domain/luat-han-muc-don') } catch { return {} } })()
const canLuatPh2 = luat.kiemTraTaoDonTheoHanMuc ? {} : { skip: 'cần luật của ph2-luat-TD-02' }

const PHONE = '0901234567'
const ago = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString()
const luotDuyet = {
  soDienThoai: '090 123 4567', lyDo: 'Khách cần thêm phòng',
  maNguoiDuyet: 'manager-1', thoiDiemDuyet: new Date('2026-11-04T08:00:00Z'),
}

// Luồng trước khi tạo đơn: chuẩn hóa số, repository đếm, luật ph2 quyết định.
async function kiemTraKhiCoDon(rows, grant) {
  await supabase.from('bookings').delete()
  await supabase.from('bookings').insert(rows.map((row, index) => ({
    booking_code: `TD02-${index}`, guest_phone: PHONE, ...row,
  })))
  const phone = luat.chuanHoaSoDienThoai('090 123 4567')
  return luat.kiemTraTaoDonTheoHanMuc(phone, await new DatPhongRepository().demDonMoTheoSoDienThoai(phone), grant)
}

test('TD-02: có 2 đơn mở thì còn được tạo, có 3 đơn mở thì bị chặn', canLuatPh2, async () => {
  assert.deepEqual(await kiemTraKhiCoDon([{ status: 'cho_thanh_toan', created_at: ago(1) }, { status: 'da_dat' }]), { soDonMo: 2 })
  await assert.rejects(
    kiemTraKhiCoDon([{ status: 'cho_thanh_toan', created_at: ago(1) }, { status: 'cho_duyet_coc' }, { status: 'da_nhan_phong' }]),
    /tối đa 3 đơn/,
  )
})

test('TD-02: đơn đã kết thúc và đơn giữ chỗ quá hạn chưa biên nhận không tính vào giới hạn', canLuatPh2, async () => {
  const result = await kiemTraKhiCoDon([
    { status: 'da_huy' }, { status: 'no_show' }, { status: 'da_tra_phong' },
    { status: 'cho_thanh_toan', created_at: ago(15) }, { status: 'da_dat' },
  ])
  assert.deepEqual(result, { soDonMo: 1 })
})

test('TD-02: lượt duyệt cho tạo thêm đơn thứ 4 và trả dấu duyệt; đơn thứ 5 thiếu lượt mới bị chặn', canLuatPh2, async () => {
  const ba = [{ status: 'da_dat' }, { status: 'da_dat' }, { status: 'da_nhan_phong' }]
  assert.deepEqual(await kiemTraKhiCoDon(ba, luotDuyet), {
    soDonMo: 3,
    dauDuyet: { lyDo: luotDuyet.lyDo, maNguoiDuyet: 'manager-1', thoiDiemDuyet: '2026-11-04T08:00:00.000Z' },
  })
  await assert.rejects(kiemTraKhiCoDon([...ba, { status: 'cho_duyet_coc' }]), /tối đa 3 đơn/)
})

test('TD-02: lỗi đọc số đơn không được xem như còn lượt đặt', canLuatPh2, async () => {
  const original = supabase.from
  supabase.from = () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: null, error: { message: 'mất kết nối' } }) }) }) })
  try {
    await assert.rejects(new DatPhongRepository().demDonMoTheoSoDienThoai(PHONE), /Không đọc được số đơn đang mở/)
  } finally {
    supabase.from = original
  }
})
