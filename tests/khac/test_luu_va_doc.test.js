const test = require('node:test')
const assert = require('node:assert/strict')
const { PhongRepository } = require('../../src/infra/phongRepository')
const { DatPhongRepository } = require('../../src/infra/datPhongRepository')

const phongRepo = new PhongRepository()
const datPhongRepo = new DatPhongRepository()

test('PH3_01_doc_danh_sach_phong_tu_supabase', async () => {
  const dsPhong = await phongRepo.docDanhSachPhong()

  assert.ok(Array.isArray(dsPhong), 'Danh sách phòng phải là một mảng')
  assert.ok(dsPhong.length >= 2, 'Cơ sở dữ liệu phải có ít nhất 2 phòng mẫu')

  const nook1 = dsPhong.find((p) => p.id === 'nook1')
  assert.ok(nook1, 'Phải tìm thấy phòng nook1')
  assert.ok(nook1.name.includes('Nook 1') || nook1.name === 'Nook1', 'Tên phòng nook1 phải chứa Nook 1')
  assert.equal(Number(nook1.price), 1200000)
  assert.ok(Array.isArray(nook1.amenities), 'Tiện ích phải là mảng')
})

test('PH3_02_doc_chi_tiet_phong_theo_id', async () => {
  const phong = await phongRepo.docPhongTheoId('nook2')

  assert.ok(phong, 'Phải đọc được thông tin phòng nook2')
  assert.equal(phong.id, 'nook2')
  assert.ok(phong.name.includes('Nook 2') || phong.name === 'Nook2', 'Tên phòng nook2 phải chứa Nook 2')
  assert.equal(Number(phong.price), 1400000)
})

test('PH3_03_luu_va_doc_don_dat_phong_tren_supabase', async () => {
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
})
