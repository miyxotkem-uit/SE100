const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { QuanLyRepository } = require('../../src/infra/quanLyRepository')

const repo = new QuanLyRepository()

test('PH3_QL_01_cap_nhat_trang_thai_hoat_dong_phong_is_active', async () => {
  // 1. Kiểm tra đọc danh sách phòng
  const rooms = await repo.docDanhSachPhong()
  assert.ok(Array.isArray(rooms) && rooms.length >= 2, 'Danh sách phòng phải là mảng có ít nhất 2 phòng')

  const room = rooms[0]
  assert.ok(room.id, 'Phòng phải có id')
  assert.equal(typeof room.is_active, 'boolean', 'Trường is_active phải là boolean')

  // 2. Quản lý chuyển trạng thái phòng sang Inactive (ngừng hoạt động)
  const roomInactive = await repo.capNhatTrangThaiHoatDongPhong(room.id, false)
  assert.equal(roomInactive.is_active, false, 'Phòng phải chuyển sang is_active = false')

  // Đọc lại từ CSDL kiểm tra
  const checkInactive = await repo.docPhongTheoId(room.id)
  assert.equal(checkInactive.is_active, false, 'CSDL phải lưu trạng thái is_active = false')

  const danhSachInactive = await repo.docDanhSachPhongTheoTrangThai(false)
  assert.ok(danhSachInactive.some((r) => r.id === room.id), 'Phòng ngừng hoạt động phải nằm trong danh sách Inactive')

  // 3. Khôi phục lại trạng thái Active
  const roomActive = await repo.capNhatTrangThaiHoatDongPhong(room.id, true)
  assert.equal(roomActive.is_active, true, 'Phòng phải chuyển lại is_active = true')
})

test('PH3_QL_02_cau_hinh_thong_tin_va_gia_phong', async () => {
  const roomId = 'nook2'
  const giaMoi = 1550000
  const sucChuaMoi = 4

  // Quản lý cập nhật giá và cấu hình phòng
  const updated = await repo.capNhatThongTinPhong(roomId, {
    price: giaMoi,
    max_guests: sucChuaMoi
  })

  assert.equal(updated.price, giaMoi, 'Giá phòng phải được cập nhật')
  assert.equal(updated.max_guests, sucChuaMoi, 'Sức chứa phòng phải được cập nhật')

  // Đọc lại từ repository để kiểm chứng
  const recheck = await repo.docPhongTheoId(roomId)
  assert.equal(recheck.price, giaMoi)
  assert.equal(recheck.max_guests, sucChuaMoi)
})

test('PH3_QL_03_thong_ke_hang_phong', async () => {
  const thongKe = await repo.docThongKeHangPhong()
  assert.ok(Array.isArray(thongKe) && thongKe.length > 0, 'Thống kê hạng phòng phải trả về danh sách nhóm')

  for (const hang of thongKe) {
    assert.ok(hang.type, 'Hạng phòng phải có tên type')
    assert.ok(hang.count >= 1, 'Số lượng phòng trong hạng phải >= 1')
    assert.ok(hang.minPrice > 0, 'Giá min phải > 0')
    assert.ok(hang.maxPrice >= hang.minPrice, 'Giá max phải >= giá min')
    assert.ok(hang.minCapacity >= 1, 'Sức chứa min phải >= 1')
    assert.ok(hang.maxCapacity >= hang.minCapacity, 'Sức chứa max phải >= sức chứa min')
    assert.ok(Array.isArray(hang.roomIds) && hang.roomIds.length === hang.count, 'Danh sách roomIds phải khớp với count')
  }
})

test('PH3_QL_04_bao_cao_doanh_thu_va_danh_sach_don_doanh_thu', async () => {
  const ts = Date.now().toString().slice(-4)
  // Tạo các đơn mẫu để kiểm tra báo cáo doanh thu
  const don1 = await repo.khoiTaoDonMau({
    bookingCode: `QL-REV1-${ts}`,
    roomId: 'nook1',
    totalPrice: 2000000,
    depositPaid: 600000,
    status: 'da_dat'
  })
  const don2 = await repo.khoiTaoDonMau({
    bookingCode: `QL-REV2-${ts}`,
    roomId: 'nook2',
    totalPrice: 3000000,
    depositPaid: 900000,
    status: 'da_nhan_phong'
  })
  const don3 = await repo.khoiTaoDonMau({
    bookingCode: `QL-REV3-${ts}`,
    roomId: 'nook3',
    totalPrice: 1500000,
    status: 'cho_thanh_toan'
  })

  // 1. Kiểm tra tính toán báo cáo tổng hợp
  const baoCao = await repo.docBaoCaoDoanhThu()
  assert.ok(baoCao.soDonHieuLuc >= 2, 'Số đơn hiệu lực phải bao gồm ít nhất don1 và don2')
  assert.ok(baoCao.tongDoanhThuHieuLuc >= 5000000, 'Tổng doanh thu hiệu lực phải cộng dồn đúng')
  assert.ok(baoCao.choThanhToan >= 1500000, 'Tổng tiền chờ thanh toán phải tính đúng')
  assert.ok(baoCao.tongDaThu > 0, 'Tổng tiền đã thu phải lớn hơn 0')
  assert.ok(baoCao.congNoConLai >= 0, 'Công nợ còn lại không được âm')

  // 2. Kiểm tra danh sách chi tiết đơn doanh thu phục vụ xuất Excel
  const danhSachDoanhThu = await repo.docDanhSachDonDoanhThu()
  assert.ok(Array.isArray(danhSachDoanhThu), 'Danh sách đơn doanh thu phải là mảng')
  assert.ok(danhSachDoanhThu.some((d) => d.booking_code === don1.booking_code), 'Phải có đơn 1 trong danh sách doanh thu')
  assert.ok(danhSachDoanhThu.some((d) => d.booking_code === don2.booking_code), 'Phải có đơn 2 trong danh sách doanh thu')
  // Đơn chờ thanh toán không được nằm trong danh sách doanh thu hiệu lực
  assert.ok(!danhSachDoanhThu.some((d) => d.booking_code === don3.booking_code), 'Đơn chờ thanh toán không xuất hiện trong đơn hiệu lực')

  const row = danhSachDoanhThu[0]
  assert.ok(row.booking_code, 'Dòng phải có mã đơn')
  assert.ok(row.guest_name, 'Dòng phải có tên khách')
  assert.ok(row.room_names, 'Dòng phải có tên phòng hiển thị')
})

test('PH3_QL_05_bao_cao_ty_le_lap_day', async () => {
  const tuNgay = '2026-11-01'
  const denNgay = '2026-11-08' // 7 ngày

  const lapDay = await repo.docBaoCaoTyLeLapDay(tuNgay, denNgay)
  assert.ok(lapDay, 'Phải tính được báo cáo tỷ lệ lấp đầy')
  assert.ok(lapDay.tongPhongDemKhaDung > 0, 'Tổng số phòng-đêm khả dụng phải > 0')
  assert.equal(typeof lapDay.soDemCoKhach, 'number', 'Số đêm có khách phải là số')
  assert.ok(lapDay.tyLePhanTram >= 0 && lapDay.tyLePhanTram <= 100, 'Tỷ lệ phần trăm phải nằm trong khoảng 0-100%')

  // Kiểm tra xử lý ngoại lệ khi khoảng ngày không hợp lệ
  await assert.rejects(
    async () => repo.docBaoCaoTyLeLapDay('2026-11-10', '2026-11-05'),
    { name: 'RangeError' },
    'Phải quăng lỗi RangeError khi từ ngày >= đến ngày'
  )
})

test('PH3_QL_06_cap_phat_va_luu_ma_smart_lock', async () => {
  const ts = Date.now().toString().slice(-4)
  const don = await repo.khoiTaoDonMau({
    bookingCode: `QL-LOCK-${ts}`,
    roomId: 'nook4',
    status: 'da_dat'
  })

  // 1. Cấp phát mã khóa tự động
  const capPhat = await repo.capPhatSmartLock(don.id)
  assert.ok(capPhat.smartLockCode, 'Phải có mã Smart Lock được cấp')
  assert.match(capPhat.smartLockCode, /^\d{8}$/, 'Mã tự sinh phải gồm đúng 8 chữ số')
  assert.equal(capPhat.isNew, true)

  // 2. Đọc lại mã khóa từ CSDL
  const maDaLuu = await repo.docMaSmartLock(don.id)
  assert.equal(maDaLuu, capPhat.smartLockCode, 'Mã đọc lại phải trùng khớp mã đã cấp')

  // Cấp phát lại không dùng force sẽ giữ nguyên mã cũ
  const capPhatLai = await repo.capPhatSmartLock(don.id)
  assert.equal(capPhatLai.smartLockCode, capPhat.smartLockCode)
  assert.equal(capPhatLai.isNew, false)

  // 3. Quản lý chủ động đổi mã thủ công hợp lệ
  const maMoi = '88889999'
  await repo.luuMaSmartLock(don.id, maMoi)
  const checkMoi = await repo.docMaSmartLock(don.id)
  assert.equal(checkMoi, maMoi, 'Phải cập nhật mã Smart Lock thủ công thành công')

  // Kiểm tra ngoại lệ khi mã không hợp lệ (không phải chữ số)
  await assert.rejects(
    async () => repo.luuMaSmartLock(don.id, 'ma-khong-hop-le'),
    { name: 'RangeError' },
    'Phải từ chối mã không hợp lệ'
  )
})
