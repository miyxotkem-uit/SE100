const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { HuyPhongRepository } = require('../../src/infra/huyPhongRepository')

const repo = new HuyPhongRepository()

test('PH3_HUY_01_khoi_tao_va_doc_thong_tin_don_can_huy', async () => {
  const maDon = `TEST-HUY-${Date.now().toString().slice(-4)}`

  // 1. Tạo đơn đặt phòng mẫu trên Supabase
  const don = await repo.khoiTaoDonMauHuyPhong({
    bookingCode: maDon,
    roomId: 'nook1',
    guestName: 'Lê Minh Anh',
    guestPhone: '0988776655',
    guestEmail: 'minhanh@test.com',
    totalPrice: 2400000,
    roomPrice: 1200000,
    nights: 2,
    guestsCount: 2
  })
  assert.ok(don.id, 'Đơn đặt phòng phải được tạo thành công')

  // 2. Đọc thông tin phục vụ màn hình Hủy phòng
  const thongTin = await repo.docThongTinHuyPhong(maDon)
  assert.ok(thongTin, 'Phải đọc được thông tin đơn cần hủy')
  assert.equal(thongTin.bookingCode, maDon)
  assert.equal(thongTin.roomCode, 'NK-01')
  assert.ok(thongTin.roomName.includes('Nook 1') || thongTin.roomName.includes('Nook1'), 'Tên phòng phải chứa Nook 1')
  assert.equal(thongTin.totalStay, 2400000)
  assert.equal(thongTin.depositPaid, 1200000)
  assert.equal(thongTin.refundAmount, 1200000)
  assert.equal(thongTin.refundPercent, '100%')
  assert.ok(thongTin.policyDeadline, 'Phải có hạn chót chính sách hoàn cọc')
  assert.ok(thongTin.policyRule.includes('100%'), 'Chính sách hoàn cọc phải thể hiện 100%')
  assert.ok(thongTin.checkInTime.includes('14:00'), 'Giờ nhận phòng phải là 14:00')
  assert.ok(thongTin.checkOutTime.includes('12:00'), 'Giờ trả phòng phải là 12:00')
  assert.equal(thongTin.initialStatus, 'confirm-cancel')
  assert.equal(thongTin.cancelStatus, 'Chờ xác nhận hủy')
  assert.ok(thongTin.maskedEmail.includes('•••'), 'Email phải được ẩn một phần')
})

test('PH3_HUY_02_xac_nhan_huy_phong_chuyen_sang_trang_thai_cap_nhat_tai_khoan', async () => {
  const maDon = `TEST-HUY-${Date.now().toString().slice(-4)}`
  await repo.khoiTaoDonMauHuyPhong({
    bookingCode: maDon,
    roomId: 'nook2',
    totalPrice: 2800000,
    roomPrice: 1400000,
    guestEmail: 'test2@test.com'
  })

  // Thao tác: Khách bấm "Xác nhận hủy" trên giao diện
  const lyDoHuy = 'Thay đổi kế hoạch cá nhân'
  const ketQuaHuy = await repo.xacNhanHuyPhong(maDon, {
    reason: lyDoHuy,
    refundAmount: 1400000,
    deduction: 0
  })
  assert.ok(ketQuaHuy, 'Phải ghi nhận yêu cầu hủy thành công')

  // Đọc lại kiểm tra trạng thái
  const sauKhiHuy = await repo.docThongTinHuyPhong(maDon)
  assert.equal(sauKhiHuy.cancelStatus, 'Đã hủy · Không thể khôi phục')
  assert.equal(sauKhiHuy.initialStatus, 'update-account')
  assert.equal(sauKhiHuy.cancellationReason, lyDoHuy, 'Phải lưu chính xác lý do hủy đơn')
})

test('PH3_HUY_03_cap_nhat_tai_khoan_ngan_hang_chuyen_sang_da_nhan_tai_khoan', async () => {
  const maDon = `TEST-HUY-${Date.now().toString().slice(-4)}`
  await repo.khoiTaoDonMauHuyPhong({ bookingCode: maDon, totalPrice: 2000000, guestEmail: 'test3@test.com' })
  await repo.xacNhanHuyPhong(maDon)

  // Thao tác: Khách gửi thông tin tài khoản ngân hàng trên RefundAccountForm
  const thongTinTk = {
    bank: 'ACB - Ngân hàng Á Châu',
    accountNumber: '1234567890',
    accountHolder: 'LE MINH ANH'
  }
  const ketQuaTk = await repo.capNhatTaiKhoanHoanTien(maDon, thongTinTk)
  assert.ok(ketQuaTk, 'Phải lưu thông tin tài khoản thành công')

  // Đọc lại kiểm tra trạng thái
  const sauKhiCapNhat = await repo.docThongTinHuyPhong(maDon)
  assert.equal(sauKhiCapNhat.initialStatus, 'account-received')
  assert.equal(sauKhiCapNhat.accountInfo.bank, thongTinTk.bank)
  assert.equal(sauKhiCapNhat.accountInfo.maskedAccountNumber, '•••• 7890')
  assert.equal(sauKhiCapNhat.accountInfo.accountHolder, 'LE MINH ANH')
  assert.ok(sauKhiCapNhat.accountInfo.receivedAt, 'Phải có mốc thời gian tiếp nhận tài khoản')
})

test('PH3_HUY_04_hoan_tat_hoan_tien_chuyen_sang_trang_thai_refunded', async () => {
  const maDon = `TEST-HUY-${Date.now().toString().slice(-4)}`
  await repo.khoiTaoDonMauHuyPhong({ bookingCode: maDon, guestEmail: 'test4@test.com' })
  await repo.xacNhanHuyPhong(maDon)
  await repo.capNhatTaiKhoanHoanTien(maDon, {
    bank: 'Vietcombank',
    accountNumber: '999988887777',
    accountHolder: 'LE MINH ANH'
  })

  // Thao tác: Đánh dấu chuyển tiền hoàn tất
  const maGiaoDich = `RF-${Date.now()}`
  await repo.hoanTatHoanTien(maDon, { transactionCode: maGiaoDich })

  // Đọc lại kiểm tra trạng thái
  const hoanTat = await repo.docThongTinHuyPhong(maDon)
  assert.equal(hoanTat.initialStatus, 'refunded')
  assert.equal(hoanTat.refundDetails.transactionCode, maGiaoDich)
  assert.ok(hoanTat.refundDetails.completedAt, 'Phải có thời điểm hoàn tất')
  assert.ok(hoanTat.refundDetails.account.includes('Vietcombank'), 'Phải thể hiện thông tin tài khoản đã nhận tiền')
})

test('PH3_HUY_05_xu_ly_ngoai_le_va_ma_don_khong_ton_tai', async () => {
  // 1. Mã đơn không tồn tại -> docThongTinHuyPhong trả về null
  const khongCo = await repo.docThongTinHuyPhong('MA-KHONG-TON-TAI-999999')
  assert.equal(khongCo, null, 'Mã không tồn tại phải trả về null')

  // 2. Thao tác hủy đơn không tồn tại -> phải ném lỗi
  await assert.rejects(
    async () => repo.xacNhanHuyPhong('MA-KHONG-TON-TAI-999999'),
    /Không tìm thấy đơn đặt phòng/
  )

  // 3. Thiếu thông tin tài khoản ngân hàng -> phải ném lỗi
  await assert.rejects(
    async () => repo.capNhatTaiKhoanHoanTien('MA-BAT-KY', { bank: 'ACB' }),
    /Vui lòng cung cấp đầy đủ thông tin/
  )
})
