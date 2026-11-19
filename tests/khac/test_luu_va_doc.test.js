const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { PhongRepository } = require('../../src/infra/phongRepository')
const { DatPhongRepository } = require('../../src/infra/datPhongRepository')

const phongRepo = new PhongRepository()
const datPhongRepo = new DatPhongRepository()

test('PH3_01_doc_danh_sach_phong_tu_supabase', async () => {
  const { duLieu: dsPhong } = await phongRepo.docDanhSachPhong()

  assert.ok(Array.isArray(dsPhong), 'Danh sách phòng phải là một mảng')
  assert.ok(dsPhong.length >= 2, 'Cơ sở dữ liệu phải có ít nhất 2 phòng mẫu')

  const nook1 = dsPhong.find((p) => p.id === 'nook1')
  assert.ok(nook1, 'Phải tìm thấy phòng nook1')
  assert.ok(nook1.name.includes('Nook 1') || nook1.name === 'Nook1', 'Tên phòng nook1 phải chứa Nook 1')
  assert.equal(Number(nook1.price), 1200000)
  assert.ok(Array.isArray(nook1.amenities), 'Tiện ích phải là mảng')
})

test('PH3_02_doc_chi_tiet_phong_theo_id', async () => {
  const { duLieu: phong } = await phongRepo.docPhongTheoId('nook2')

  assert.ok(phong, 'Phải đọc được thông tin phòng nook2')
  assert.equal(phong.id, 'nook2')
  assert.ok(phong.name.includes('Nook 2') || phong.name === 'Nook2', 'Tên phòng nook2 phải chứa Nook 2')
  assert.equal(Number(phong.price), 1400000)
})

test('PH3_03_doc_danh_sach_phong_theo_danh_sach_ids', async () => {
  const { duLieu: dsPhong } = await phongRepo.docDanhSachPhongTheoIds(['nook1', 'nook2'])

  assert.ok(Array.isArray(dsPhong), 'Kết quả phải là một mảng')
  assert.equal(dsPhong.length, 2, 'Phải trả về đúng 2 phòng theo 2 id yêu cầu')
  const ids = dsPhong.map((p) => p.id)
  assert.ok(ids.includes('nook1') && ids.includes('nook2'), 'Phải chứa cả nook1 và nook2')
})

test('PH3_04_luu_va_doc_don_dat_phong_tren_supabase', async () => {
  const donMau = {
    roomId: 'nook1',
    bookingCode: `KNOCK-${Date.now().toString().slice(-4)}`,
    guestName: 'Nguyễn Văn Kiểm Thử',
    guestPhone: '0912345678',
    guestEmail: 'kiemthu@example.com',
    guestNote: 'Cần phòng thoáng mát',
    checkIn: '2026-12-01',
    checkOut: '2026-12-03',
    guestsCount: 2,
    roomPrice: 1200000,
    nights: 2,
    totalPrice: 2400000,
    paymentMethod: 'vnpay',
    status: 'da_dat'
  }

  // 1. THAO TÁC LƯU: Ghi đơn mới vào CSDL Supabase
  const donDaLuu = await datPhongRepo.luuDonDatPhong(donMau)
  assert.ok(donDaLuu.id, 'Đơn lưu thành công phải được cấp id UUID')
  assert.equal(donDaLuu.guest_name, donMau.guestName)
  assert.equal(donDaLuu.room_id, donMau.roomId)
  assert.equal(Number(donDaLuu.total_price), donMau.totalPrice)

  // 2. THAO TÁC ĐỌC: Đọc lại đơn theo id vừa lưu
  const donDocLai = await datPhongRepo.docDatPhongTheoId(donDaLuu.id)
  assert.ok(donDocLai, 'Phải đọc lại được đơn vừa lưu từ Supabase')
  assert.equal(donDocLai.booking_code, donMau.bookingCode)
  assert.equal(donDocLai.guest_phone, donMau.guestPhone)
  assert.equal(donDocLai.guest_name, donMau.guestName)

  // 3. THAO TÁC ĐỌC: Đọc danh sách tất cả các đơn đặt phòng
  const dsDon = await datPhongRepo.docDanhSachDatPhong()
  const timThay = dsDon.some((d) => d.id === donDaLuu.id)
  assert.ok(timThay, 'Đơn mới phải có mặt trong danh sách tất cả các đơn đặt phòng')

  // Dọn dẹp
  await datPhongRepo.xoaDonDatPhong(donDaLuu.id)
})

test('PH3_05_luu_va_doc_don_dat_combo_nhieu_phong', async () => {
  const code = `KNOCK-COMBO-${Date.now().toString().slice(-4)}`
  const donCombo = {
    bookingCode: code,
    roomIds: ['nook1', 'nook2'],
    guestName: 'Trần Thị Nhóm',
    guestPhone: '0988776655',
    guestEmail: 'nhom@example.com',
    guestNote: 'Đi nhóm 5 người',
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    guestsCount: 5,
    roomPrice: 2600000,
    nights: 2,
    totalPrice: 5200000,
    paymentMethod: 'bank',
    status: 'cho_thanh_toan'
  }

  // 1. Lưu combo nhiều phòng
  const donDaLuu = await datPhongRepo.luuDonDatPhong(donCombo)
  assert.ok(donDaLuu.id, 'Đơn combo phải được lưu thành công')
  assert.deepEqual(donDaLuu.room_ids, ['nook1', 'nook2'], 'Phải lưu chính xác mảng room_ids')
  assert.equal(donDaLuu.guests_count, 5)

  // 2. Đọc theo mã booking_code
  const donDocTheoMa = await datPhongRepo.docDatPhongTheoMa(code)
  assert.ok(donDocTheoMa, 'Phải đọc được đơn qua booking_code')
  assert.equal(donDocTheoMa.booking_code, code)
  assert.equal(donDocTheoMa.guest_name, 'Trần Thị Nhóm')

  // 3. Cập nhật trạng thái và biên nhận
  const donCapNhat = await datPhongRepo.capNhatTrangThai(code, 'da_dat', {
    receipt_url: 'https://example.com/receipt-demo.png'
  })
  assert.equal(donCapNhat.status, 'da_dat', 'Trạng thái phải chuyển sang da_dat')
  assert.equal(donCapNhat.receipt_url, 'https://example.com/receipt-demo.png')

  // Dọn dẹp
  await datPhongRepo.xoaDonDatPhong(donDaLuu.id)
})

test('PH3_06_xac_nhan_check_in_va_check_out_thuc_te', async () => {
  const code = `KNOCK-INOUT-${Date.now().toString().slice(-4)}`
  const don = {
    bookingCode: code,
    roomId: 'nook1',
    guestName: 'Lê Hoàng Checkin',
    guestPhone: '0933221100',
    checkIn: '2026-11-01',
    checkOut: '2026-11-03',
    guestsCount: 2,
    roomPrice: 1200000,
    nights: 2,
    totalPrice: 2400000,
    status: 'da_dat'
  }

  // 1. Tạo đơn mới
  const donDaLuu = await datPhongRepo.luuDonDatPhong(don)
  assert.ok(donDaLuu.id)

  // 2. Xác nhận check-in thực tế
  const checkInTime = new Date('2026-11-01T14:30:00.000Z').toISOString()
  const donSauCheckIn = await datPhongRepo.xacNhanCheckIn(code, checkInTime)
  assert.equal(donSauCheckIn.status, 'da_nhan_phong', 'Trạng thái phải là da_nhan_phong')
  assert.equal(new Date(donSauCheckIn.actual_check_in).toISOString(), checkInTime)

  // 3. Xác nhận check-out thực tế
  const checkOutTime = new Date('2026-11-03T11:45:00.000Z').toISOString()
  const donSauCheckOut = await datPhongRepo.xacNhanCheckOut(code, checkOutTime)
  assert.equal(donSauCheckOut.status, 'da_tra_phong', 'Trạng thái phải là da_tra_phong')
  assert.equal(new Date(donSauCheckOut.actual_check_out).toISOString(), checkOutTime)

  // Dọn dẹp
  await datPhongRepo.xoaDonDatPhong(donDaLuu.id)
})

