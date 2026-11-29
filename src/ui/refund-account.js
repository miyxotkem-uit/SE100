import { createGuestBookingClient } from './guest-booking-client.js'
import { tienCocDaXacMinh, tiLeHoanCoc } from '../domain/chinh-sach-dat-phong.ts'

// Cùng công thức với LuatHuyPhongService.tinhTienHoan: tính trên tiền đã trả, đơn chưa thanh toán không hoàn.
export function tinhHoanKhiHuy(booking, hienTai = new Date()) {
  const depositPaid = tienCocDaXacMinh(booking.status, Number(booking.deposit_paid || 0))
  const tiLe = ['cho_thanh_toan', 'cho_duyet_coc'].includes(booking.status) ? 0 : tiLeHoanCoc(booking.check_in, hienTai)
  const refundAmount = Math.round(depositPaid * tiLe / 100)
  return { depositPaid, tiLe, refundAmount, deduction: depositPaid - refundAmount }
}

export function readLegacyRefundMeta(guestNote) {
  if (!guestNote?.includes('[CANCEL_META]:')) return {}
  try {
    return JSON.parse(guestNote.split('[CANCEL_META]:')[1]) || {}
  } catch {
    return {}
  }
}

export async function submitRefundAccount({ bookingCode, guestPhone, bank, accountNumber, accountHolder, baseUrl, key, fetchImpl = fetch }) {
  const cleanBank = bank?.trim()
  const cleanNumber = accountNumber?.replace(/\s+/g, '')
  const cleanHolder = accountHolder?.trim().toLocaleUpperCase('vi-VN')
  if (!cleanBank || !/^[0-9]{6,20}$/.test(cleanNumber || '') || !cleanHolder) {
    throw new Error('Vui lòng nhập đầy đủ ngân hàng, số tài khoản 6–20 chữ số và tên chủ tài khoản.')
  }

  const client = createGuestBookingClient({ baseUrl, publicKey: key, fetchImpl })
  const saved = await client.rpc('submit_guest_refund_account', {
    p_booking_code: bookingCode, p_guest_phone: guestPhone,
    p_bank: cleanBank, p_account_number: cleanNumber, p_account_holder: cleanHolder,
  })
  if (!saved?.refund_received_at) throw new Error('Chưa xác nhận được đã lưu tài khoản nhận hoàn. Vui lòng tải lại trang.')
  return saved
}
