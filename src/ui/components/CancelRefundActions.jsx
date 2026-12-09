import { useState } from 'react'
import { confirmCancelRefund } from '../manager-repository.js'

// #221: quản lý ghi mã giao dịch sau khi đã chuyển tiền hoàn cho đơn khách hủy.
const MESSAGES = {
  FORBIDDEN: 'Chỉ tài khoản quản lý được xác nhận hoàn tiền.',
  INVALID_REFUND: 'Cần nhập mã giao dịch.',
  BOOKING_NOT_FOUND: 'Không tìm thấy đơn.',
  INVALID_REFUND_STATUS: 'Chỉ xác nhận hoàn cho đơn đã hủy.',
  REFUND_ALREADY_COMPLETED: 'Đơn đã được xác nhận hoàn trước đó; mã giao dịch cũ giữ nguyên.',
  NO_REFUND_AMOUNT: 'Đơn không có tiền hoàn.',
  REFUND_ACCOUNT_NOT_RECEIVED: 'Khách chưa gửi tài khoản nhận hoàn.',
}

export function cancelRefundMessage(code) {
  return MESSAGES[code] || code
}

export function readyForCancelRefund(booking) {
  return booking.status === 'da_huy' && Number(booking.refund_amount) > 0
    && ['da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan'].includes(booking.refund_status)
}

export function CancelRefundActions({ booking, onSaved }) {
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await confirmCancelRefund(booking.id, code.trim())
      setCode('')
      await onSaved()
    } catch (err) {
      setError(cancelRefundMessage(err.message))
    } finally { setSaving(false) }
  }

  if (!readyForCancelRefund(booking)) return null
  return <form className="staff-detail-section" onSubmit={save}>
    <h3>Xác nhận đã chuyển tiền hoàn</h3>
    <p>{booking.refund_bank} · {booking.refund_account_number} · {booking.refund_account_holder}</p>
    <label className="staff-form-field">Mã giao dịch<input required value={code} onChange={(event) => setCode(event.target.value)} /></label>
    <button className="staff-button primary" disabled={saving || !code.trim()}>Xác nhận đã hoàn</button>
    {error && <p role="alert">{error}</p>}
  </form>
}
