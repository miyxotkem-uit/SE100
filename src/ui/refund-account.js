import { tienCocDaXacMinh, tiLeHoanCoc } from '../domain/chinh-sach-dat-phong.ts'

// Cùng công thức với LuatHuyPhongService.tinhTienHoan: tính trên tiền đã trả, đơn chưa thanh toán không hoàn.
export function tinhHoanKhiHuy(booking, hienTai = new Date()) {
  const depositPaid = tienCocDaXacMinh(booking.status, Number(booking.deposit_paid || 0))
  const tiLe = ['cho_thanh_toan', 'cho_duyet_coc'].includes(booking.status) ? 0 : tiLeHoanCoc(booking.check_in, hienTai)
  const refundAmount = Math.round(depositPaid * tiLe / 100)
  return { depositPaid, tiLe, refundAmount, deduction: depositPaid - refundAmount }
}

const USED_STATUSES = new Set(['da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan', 'da_hoan_tien'])

export function readLegacyRefundMeta(guestNote) {
  if (!guestNote?.includes('[CANCEL_META]:')) return {}
  try {
    return JSON.parse(guestNote.split('[CANCEL_META]:')[1]) || {}
  } catch {
    return {}
  }
}

export async function submitRefundAccount({ bookingCode, bank, accountNumber, accountHolder, baseUrl, key, fetchImpl = fetch }) {
  const cleanBank = bank?.trim()
  const cleanNumber = accountNumber?.replace(/\s+/g, '')
  const cleanHolder = accountHolder?.trim().toLocaleUpperCase('vi-VN')
  if (!cleanBank || !/^[0-9]{6,20}$/.test(cleanNumber || '') || !cleanHolder) {
    throw new Error('Vui lòng nhập đầy đủ ngân hàng, số tài khoản 6–20 chữ số và tên chủ tài khoản.')
  }

  const endpoint = `${baseUrl.replace(/\/$/, '')}/rest/v1/bookings`
  const headers = { apikey: key, Authorization: `Bearer ${key}` }
  const readQuery = new URLSearchParams({ booking_code: `eq.${bookingCode}`, select: 'id,status,refund_amount,refund_status,refund_bank,refund_account_number,refund_account_holder,refund_received_at,guest_note' })
  const readResponse = await fetchImpl(`${endpoint}?${readQuery}`, { headers })
  if (!readResponse.ok) throw new Error('Không đọc được trạng thái đơn trước khi lưu tài khoản.')
  const rows = await readResponse.json()
  if (!Array.isArray(rows) || rows.length !== 1 || !rows[0]?.id) {
    throw new Error('Không tìm thấy đúng một đơn đặt phòng để cập nhật.')
  }
  const booking = rows[0]
  const legacy = readLegacyRefundMeta(booking.guest_note)
  if (booking.refund_bank || booking.refund_account_number || booking.refund_account_holder || booking.refund_received_at || USED_STATUSES.has(booking.refund_status)
      || legacy.bank || legacy.accountNumber || legacy.accountHolder || legacy.receivedAt || USED_STATUSES.has(legacy.refundStatus)) {
    throw new Error('Tài khoản nhận hoàn đã được tiếp nhận. Không thể gửi lại hoặc ghi đè.')
  }
  if (booking.status !== 'da_huy' || !Number.isFinite(Number(booking.refund_amount)) || Number(booking.refund_amount) <= 0 || !['chua_yeu_cau', 'cho_cap_nhat_tai_khoan'].includes(booking.refund_status)) {
    throw new Error('Đơn không còn đủ điều kiện nhận tài khoản hoàn tiền.')
  }

  const updateQuery = new URLSearchParams({
    id: `eq.${booking.id}`,
    status: 'eq.da_huy',
    refund_amount: 'gt.0',
    refund_status: 'in.(chua_yeu_cau,cho_cap_nhat_tai_khoan)',
    refund_bank: 'is.null',
    refund_account_number: 'is.null',
    refund_account_holder: 'is.null',
    refund_received_at: 'is.null',
    select: 'id,refund_bank,refund_account_number,refund_account_holder,refund_status,refund_received_at',
  })
  const writeResponse = await fetchImpl(`${endpoint}?${updateQuery}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      refund_bank: cleanBank,
      refund_account_number: cleanNumber,
      refund_account_holder: cleanHolder,
      refund_status: 'da_tiep_nhan_tai_khoan',
      refund_received_at: new Date().toISOString(),
    }),
  })
  if (!writeResponse.ok) {
    const failure = await writeResponse.json().catch(() => ({}))
    throw new Error(failure.message || 'Không lưu được tài khoản nhận hoàn.')
  }
  const updated = await writeResponse.json()
  if (!Array.isArray(updated) || updated.length !== 1 || updated[0].id !== booking.id) {
    throw new Error('Đơn đã được xử lý bởi yêu cầu khác. Vui lòng tải lại trang.')
  }
  return updated[0]
}
