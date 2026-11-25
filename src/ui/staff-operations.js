import { LuatNhanVienService } from '../domain/luat-nhan-vien.service.ts'
import { LuatHuyPhongService } from '../domain/luat-huy-phong.service.ts'
import {
  conditionalBookingUpdate, readBooking, removeIdentity, uploadIdentity, staffAccessToken,
} from './staff-client.js'

const staffRules = new LuatNhanVienService()
const cancellationRules = new LuatHuyPhongService()

function money(value, label) {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 0) throw new RangeError(`${label} không hợp lệ.`)
  return number
}

function checkRate(value) {
  if (value === '' || value == null) return undefined
  const number = Number(value)
  if (number !== 30 && number !== 50) throw new RangeError('Chọn tỷ lệ phụ thu 30% hoặc 50%.')
  return number
}

function bookingPayment(booking) {
  return {
    tyLeThanhToan: booking.deposit_percent,
    quyenLoi: booking.benefit,
    tongTienDon: Number(booking.total_price),
    tienCocDaTra: Number(booking.deposit_paid),
  }
}

export async function approveTransfer(id, depositAmount) {
  await staffAccessToken(true)
  const booking = await readBooking(id)
  if (!['bank', 'chuyen_khoan'].includes(booking.payment_method)) {
    throw new RangeError('Chỉ duyệt đơn thanh toán chuyển khoản.')
  }
  const paid = money(depositAmount, 'Tiền cọc đã nhận')
  const total = money(booking.total_price, 'Tổng tiền đơn')
  if (paid !== Math.round(total * 0.3) && paid !== total) {
    throw new RangeError('Tiền cọc đã nhận phải là 30% hoặc 100% tổng đơn.')
  }
  const result = staffRules.duyetThanhToanChuyenKhoan(
    booking.status, booking.receipt_url, true, new Date(),
  )
  return conditionalBookingUpdate(id, booking.status, {
    status: result.trangThaiMoi, deposit_paid: paid,
  })
}

export async function checkIn(id, file, earlyRate) {
  const booking = await readBooking(id)
  const now = new Date()
  const result = staffRules.xacNhanCheckIn({
    maDon: booking.booking_code || booking.id,
    trangThaiHienTai: booking.status,
    ngayNhan: booking.check_in,
    thoiDiemCheckIn: now,
    tepCCCD: { tenTep: file?.name, dinhDang: file?.type, kichThuocBytes: file?.size },
    giaMoiDem: money(booking.room_price, 'Giá mỗi đêm'),
    thanhToan: bookingPayment(booking),
    tiLePhuThuSom: checkRate(earlyRate),
  })
  const path = await uploadIdentity(id, file)
  try {
    return await conditionalBookingUpdate(id, booking.status, {
      status: result.trangThaiMoi,
      actual_check_in: now.toISOString(),
      identity_path: path,
      early_checkin_fee: result.phuThuCheckInSom,
    })
  } catch (error) {
    // Phản hồi 4xx xác nhận PATCH bị từ chối. Với lỗi chưa rõ kết quả, đọc lại đơn.
    const rejected = error.status >= 400 && error.status < 500
    const current = rejected ? null : await readBooking(id).catch(() => null)
    if (current?.identity_path === path) return current
    if (rejected || (current && current.status !== booking.status)) {
      await removeIdentity(path).catch(() => {})
    }
    throw error
  }
}

export function checkoutQuote(booking, { lateRate, extraFee = 0 } = {}) {
  if (!staffRules.kiemTraChuyenTrangThai(booking.status, 'da_tra_phong')) {
    throw new RangeError('Chỉ đơn đang lưu trú mới được check-out.')
  }
  const payment = bookingPayment(booking)
  const lateFee = staffRules.tinhPhuThuCheckOutTre(
    money(booking.room_price, 'Giá mỗi đêm'), new Date(), booking.check_out, checkRate(lateRate),
    payment,
  )
  const totals = staffRules.tinhCongNoConLai(
    money(payment.tongTienDon, 'Tổng đơn'), money(payment.tienCocDaTra, 'Tiền cọc'),
    money(booking.early_checkin_fee || 0, 'Phụ thu nhận sớm'), lateFee,
    money(extraFee, 'Phụ thu phát sinh'),
  )
  const previouslyPaid = money(booking.additional_paid || 0, 'Tiền đã thu thêm')
  return { ...totals, lateFee, previouslyPaid, dueNow: Math.max(0, totals.tienConPhaiThu - previouslyPaid) }
}

export async function checkOut(id, { lateRate, extraFee, amountCollected }) {
  const booking = await readBooking(id)
  const collected = money(amountCollected, 'Tiền vừa thu')
  const previouslyPaid = money(booking.additional_paid || 0, 'Tiền đã thu thêm')
  const payment = bookingPayment(booking)
  const now = new Date()
  const result = staffRules.xacNhanCheckOut({
    maDon: booking.booking_code || booking.id,
    trangThaiHienTai: booking.status,
    ngayTra: booking.check_out,
    thoiDiemCheckOut: now,
    giaMoiDem: money(booking.room_price, 'Giá mỗi đêm'),
    ...payment,
    tongTienDon: money(payment.tongTienDon, 'Tổng đơn'),
    tienCocDaTra: money(payment.tienCocDaTra, 'Tiền cọc'),
    phuThuCheckInSom: money(booking.early_checkin_fee || 0, 'Phụ thu nhận sớm'),
    phuThuPhatSinh: money(extraFee, 'Phụ thu phát sinh'),
    tiLePhuThuTre: checkRate(lateRate),
    soTienThuThem: previouslyPaid + collected,
  })
  return conditionalBookingUpdate(id, booking.status, {
    status: result.trangThaiMoi,
    actual_check_out: now.toISOString(),
    late_checkout_fee: result.phuThuCheckOutTre,
    additional_fee: money(extraFee, 'Phụ thu phát sinh'),
    additional_paid: previouslyPaid + collected,
  })
}

export function cancellationQuote(booking) {
  const result = cancellationRules.huyDon({
    maDon: booking.booking_code || booking.id,
    trangThaiHienTai: booking.status,
    ngayNhan: booking.check_in,
    ngayTra: booking.check_out,
    tienCocDaTra: money(booking.deposit_paid, 'Tiền cọc đã trả'),
    thoiDiemHuy: new Date(),
  })
  return result
}

export async function cancelBooking(id, reason) {
  const booking = await readBooking(id)
  const result = cancellationQuote(booking)
  const why = String(reason || '').trim()
  return conditionalBookingUpdate(id, booking.status, {
    status: result.trangThai,
    cancelled_at: new Date().toISOString(),
    cancellation_reason: why ? `Nhân viên hủy đơn: ${why}` : 'Nhân viên xác nhận hủy đơn',
    refund_amount: result.tienHoan,
    refund_deduction: result.tienKhauTru,
  })
}
