const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { NhanVienRepository } = require('../../src/infra/nhanVienRepository')

const repo = new NhanVienRepository()

test('PH3_NV_01_doc_danh_sach_phong_va_tong_quan_hom_nay', async () => {
  // 1. Kiểm tra đọc danh sách phòng
  const rooms = await repo.docDanhSachPhong()
  assert.ok(Array.isArray(rooms), 'Danh sách phòng phải là mảng')
  assert.ok(rooms.length >= 2, 'Cơ sở dữ liệu phải có ít nhất 2 phòng')

  const room = rooms[0]
  assert.ok(room.id, 'Phòng phải có id')
  assert.ok(room.name, 'Phòng phải có tên')
  assert.equal(typeof room.is_active, 'boolean', 'Trường is_active phải là kiểu boolean')

  // 2. Kiểm tra đọc thông tin tổng quan hôm nay
  const tongQuan = await repo.docTongQuanHomNay()
  assert.ok(tongQuan, 'Phải tính được dữ liệu tổng quan')
  assert.equal(typeof tongQuan.arrivalsCount, 'number', 'Số lượt nhận phòng phải là số')
  assert.equal(typeof tongQuan.departuresCount, 'number', 'Số lượt trả phòng phải là số')
  assert.equal(typeof tongQuan.roomsFreeToday, 'number', 'Số phòng trống phải là số')
  assert.equal(typeof tongQuan.pendingPaymentsCount, 'number', 'Số đơn chờ duyệt phải là số')
  assert.equal(tongQuan.totalRooms, rooms.length, 'Tổng số phòng phải khớp danh sách phòng')
})

test('PH3_NV_02_doc_danh_sach_don_kem_bo_loc_va_tim_kiem', async () => {
  const codeUnique = `NV-FILTER-${Date.now().toString().slice(-4)}`
  const donMau = await repo.khoiTaoDonMau({
    bookingCode: codeUnique,
    guestName: 'Phan Minh Chiến',
    status: 'cho_thanh_toan'
  })

  assert.ok(donMau.id, 'Tạo đơn mẫu thành công')

  // 1. Tìm kiếm theo từ khóa chính xác
  const ketQuaTim = await repo.docDanhSachDonDatPhong({ search: codeUnique })
  assert.ok(ketQuaTim.length >= 1, 'Phải tìm thấy đơn theo mã vừa tạo')
  assert.equal(ketQuaTim[0].booking_code, codeUnique)

  // 2. Lọc theo trạng thái cho_thanh_toan
  const ketQuaTrangThai = await repo.docDanhSachDonDatPhong({ status: 'cho_thanh_toan' })
  assert.ok(ketQuaTrangThai.some((b) => b.id === donMau.id), 'Đơn mới phải xuất hiện trong bộ lọc cho_thanh_toan')

  // 3. Đọc lại đơn theo mã
  const donDocLai = await repo.docDonDatPhong(codeUnique)
  assert.ok(donDocLai, 'Phải đọc được đơn theo mã')
  assert.equal(donDocLai.guest_name, 'Phan Minh Chiến')
})

test('PH3_NV_03_duyet_thanh_toan_chuyen_sang_da_dat', async () => {
  const codeUnique = `NV-PAY-${Date.now().toString().slice(-4)}`
  const don = await repo.khoiTaoDonMau({
    bookingCode: codeUnique,
    guestName: 'KH-03',
    status: 'cho_duyet_coc'
  })

  assert.equal(don.status, 'cho_duyet_coc')

  // Nhân viên xác nhận thanh toán
  const donDaDuyet = await repo.xacNhanThanhToan(don.id, Math.round(Number(don.total_price) * 0.3))
  assert.equal(donDaDuyet.status, 'da_dat', 'Trạng thái đơn phải chuyển sang da_dat sau khi duyệt thanh toán')

  // Đọc lại từ CSDL kiểm tra
  const donKiemTra = await repo.docDonDatPhong(don.id)
  assert.equal(donKiemTra.status, 'da_dat', 'Trạng thái lưu trên CSDL phải là da_dat')
})

test('PH3_NV_04_luong_check_in_nhan_phong_va_check_out_tra_phong', async () => {
  const codeUnique = `NV-STAY-${Date.now().toString().slice(-4)}`
  const don = await repo.khoiTaoDonMau({
    bookingCode: codeUnique,
    guestName: 'Hoàng Hải Đăng',
    status: 'da_dat'
  })

  // 1. Thao tác Check-in (Nhận phòng)
  const donNhanPhong = await repo.xacNhanCheckIn(don.id)
  assert.equal(donNhanPhong.status, 'da_nhan_phong', 'Trạng thái phải là da_nhan_phong sau khi check-in')

  const donKiemTraNhan = await repo.docDonDatPhong(don.id)
  assert.equal(donKiemTraNhan.status, 'da_nhan_phong')

  // 2. Thao tác Check-out (Trả phòng)
  const donTraPhong = await repo.xacNhanCheckOut(don.id)
  assert.equal(donTraPhong.status, 'da_tra_phong', 'Trạng thái phải là da_tra_phong sau khi check-out')

  const donKiemTraTra = await repo.docDonDatPhong(don.id)
  assert.equal(donKiemTraTra.status, 'da_tra_phong')
})

test('PH3_NV_05_doc_lich_phong_7_ngay_va_huy_don_dat_phong', async () => {
  // 1. Kiểm tra đọc ma trận lịch phòng 7 ngày
  const { days, matrix } = await repo.docLichPhong7Ngay()
  assert.equal(days.length, 7, 'Phải có đúng 7 ngày trong lịch phòng')
  assert.ok(Array.isArray(matrix), 'Ma trận lịch phòng phải là mảng')
  assert.ok(matrix.length >= 2, 'Ma trận phải chứa thông tin các phòng')
  assert.equal(matrix[0].schedule.length, 7, 'Mỗi phòng phải có lịch tương ứng 7 ngày')

  // 2. Kiểm tra thao tác hủy đơn đặt phòng của nhân viên
  const codeUnique = `NV-CANCEL-${Date.now().toString().slice(-4)}`
  const don = await repo.khoiTaoDonMau({
    bookingCode: codeUnique,
    guestName: 'Đặng Tuấn Kiệt',
    status: 'da_dat'
  })

  const donDaHuy = await repo.huyDon(don.id, 'Khách yêu cầu hủy qua quầy')
  assert.equal(donDaHuy.status, 'da_huy', 'Trạng thái đơn phải chuyển sang da_huy')

  const donKiemTra = await repo.docDonDatPhong(don.id)
  assert.equal(donKiemTra.status, 'da_huy', 'CSDL phải lưu trạng thái da_huy')
})

