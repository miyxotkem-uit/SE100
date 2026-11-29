import { useEffect, useState } from 'react'
import { readUndoWindow, setUndoWindow, undoCompletedBooking, confirmUndoRefund } from '../manager-repository.js'

export function UndoSettings({ preview }) {
  const [days, setDays] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (preview) return undefined
    let active = true
    readUndoWindow().then((days) => { if (active) setDays(String(days)) })
      .catch((err) => { if (active) setMessage(err.message) })
    return () => { active = false }
  }, [preview])

  async function save(event) {
    event.preventDefault()
    if (preview || saving) return
    setSaving(true)
    try {
      const saved = await setUndoWindow(Number(days))
      setDays(String(saved.window_days))
      setMessage('Đã lưu thời hạn hoàn tác.')
    } catch (err) {
      setMessage(err.message === 'INVALID_WINDOW' ? 'Thời hạn phải là số nguyên từ 1 đến 30 ngày.' : err.message)
    } finally { setSaving(false) }
  }

  return <form onSubmit={save}>
    <label className="staff-form-field">Thời hạn hoàn tác (ngày)
      <input type="number" min="1" max="30" step="1" required value={days} onChange={(event) => setDays(event.target.value)} />
    </label>
    <button type="submit" className="staff-button primary" disabled={preview || saving}>Lưu thời hạn</button>
    <p role="status">{message}</p>
  </form>
}

export function UndoBookingActions({ booking, onSaved }) {
  const [reason, setReason] = useState('')
  const [deduction, setDeduction] = useState('0')
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const undoing = booking.status === 'da_tra_phong'
  const readyToRefund = booking.status === 'da_hoan_tac' && booking.refund_status === 'da_tiep_nhan_tai_khoan'

  async function save(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      if (undoing) await undoCompletedBooking(booking.id, reason.trim())
      else await confirmUndoRefund(booking.id, code.trim(), Number(deduction), reason.trim())
      setReason('')
      await onSaved()
    } catch (err) {
      setError(({ WINDOW_EXPIRED: 'Đơn đã hết thời hạn hoàn tác.', MISSING_COMPLETED_AT: 'Đơn thiếu mốc hoàn tất và cần đối soát.', INVALID_STATUS: 'Đơn không còn ở trạng thái được hoàn tác.' })[err.message] || err.message)
    } finally { setSaving(false) }
  }

  if (!undoing && !readyToRefund) return null
  return <form className="staff-detail-section" onSubmit={save}>
    {readyToRefund && <>
      <p>{booking.refund_bank} · {booking.refund_account_number} · {booking.refund_account_holder}</p>
      <label className="staff-form-field">Mã giao dịch<input required value={code} onChange={(event) => setCode(event.target.value)} /></label>
      <label className="staff-form-field">Khoản khấu trừ<input type="number" min="0" max={booking.refund_amount} step="1" required value={deduction} onChange={(event) => setDeduction(event.target.value)} /></label>
    </>}
    <label className="staff-form-field">{undoing ? 'Lý do hoàn tác' : 'Lý do khấu trừ'}
      <textarea required={undoing || Number(deduction) > 0} value={reason} onChange={(event) => setReason(event.target.value)} />
    </label>
    <button className={`staff-button ${undoing ? 'danger' : 'primary'}`} disabled={saving || (undoing && !reason.trim())}>
      {undoing ? 'Hoàn tác đơn' : 'Xác nhận thực hoàn'}
    </button>
    {error && <p role="alert">{error}</p>}
  </form>
}
