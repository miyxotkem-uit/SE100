import { useEffect, useRef, useState } from 'react'
import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'

function InfoField({ label, value, onChange, type = 'text', required = false, placeholder = '', error = '', inputRef }) {
  return <label className={`form-field${error ? ' invalid' : ''}`}><span>{label}{required ? ' *' : ''}</span><input ref={inputRef} type={type} required={required} aria-invalid={error ? 'true' : undefined} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />{error && <small className="field-error">{error}</small>}</label>
}

export default function BookingPage({ rooms, search, initialGuest, onDraftChange, onBack, onContinue }) {
  const [details, setDetails] = useState(() => ({ name: '', phone: '', email: '', note: '', ...initialGuest }))
  const [fieldErrors, setFieldErrors] = useState({})
  const [accepted, setAccepted] = useState(false)
  const [showLeaveDialog, setShowLeaveDialog] = useState(false)
  const [showPolicyDialog, setShowPolicyDialog] = useState(false)
  const [showConflictDialog, setShowConflictDialog] = useState(false)
  const inputRefs = useRef({})
  const leaveDialogRef = useRef(null)
  const leaveTriggerRef = useRef(null)
  const leaveDialogWasOpen = useRef(false)
  const nights = Math.max(search?.nights ?? 1, 1)
  const total = rooms.reduce((sum, room) => sum + room.price, 0) * nights

  useEffect(() => {
    if (showLeaveDialog) {
      leaveDialogWasOpen.current = true
      leaveDialogRef.current?.focus()
    } else if (leaveDialogWasOpen.current) {
      leaveDialogWasOpen.current = false
      leaveTriggerRef.current?.focus()
    }
  }, [showLeaveDialog])

  function update(field, value) {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setDetails((current) => {
      const updated = { ...current, [field]: value }
      onDraftChange?.(updated)
      return updated
    })
  }

  function submit(event) {
    event.preventDefault()
    const errors = {}
    if (!details.name.trim()) errors.name = 'Vui lòng nhập họ và tên.'
    const phoneClean = details.phone.trim().replace(/\s+/g, '')
    if (!phoneClean) {
      errors.phone = 'Vui lòng nhập số điện thoại.'
    } else if (!/^0\d{9,10}$/.test(phoneClean)) {
      errors.phone = 'Số điện thoại phải từ 10 đến 11 chữ số và bắt đầu bằng số 0.'
    }
    if (!details.email.trim()) errors.email = 'Vui lòng nhập email.'
    else if (event.currentTarget.querySelector('input[type="email"]')?.validity.typeMismatch) errors.email = 'Email chưa đúng định dạng.'
    setFieldErrors(errors)
    const firstInvalidField = ['name', 'phone', 'email'].find((field) => errors[field])
    if (firstInvalidField) {
      const input = inputRefs.current[firstInvalidField]
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      input?.focus({ preventScroll: true })
    }
    if (Object.keys(errors).length === 0 && accepted) onContinue(details)
  }

  return (
    <main className="checkout-page">
      <section className="page-intro compact-intro" aria-labelledby="booking-title">
        <p className="eyebrow">BƯỚC 2/4 · THÔNG TIN KHÁCH</p>
        <h1 id="booking-title">Cho Knock biết về bạn nhé.</h1>
        <p className="intro-copy">Điền thông tin liên hệ để chúng mình gửi xác nhận và chuẩn bị đón bạn. Kiểm tra lại khoảng nghỉ trước khi giữ phòng.</p>
      </section>
      <div className="checkout-grid">
        <form className="booking-form-column" noValidate onSubmit={submit}>
          <section className="checkout-card">
            <h2>Thông tin người đặt</h2>
            <p className="form-hint">Các trường có dấu * là bắt buộc.</p>
            <InfoField label="Họ và tên" value={details.name} onChange={(value) => update('name', value)} required placeholder="Nguyễn Minh Anh" error={fieldErrors.name} inputRef={(element) => { inputRefs.current.name = element }} />
            <div className="form-row">
              <InfoField label="Số điện thoại" value={details.phone} onChange={(value) => update('phone', value)} type="tel" required placeholder="0901234567" error={fieldErrors.phone} inputRef={(element) => { inputRefs.current.phone = element }} />
              <InfoField label="Email" value={details.email} onChange={(value) => update('email', value)} type="email" required placeholder="minhanh@example.com" error={fieldErrors.email} inputRef={(element) => { inputRefs.current.email = element }} />
            </div>
            <InfoField label="Ghi chú cho homestay" value={details.note} onChange={(value) => update('note', value)} placeholder="Mình dự kiến đến lúc 14:00." />
            <p className="form-hint">Thông tin liên hệ minh họa. Chỉ dùng để phục vụ đặt phòng.</p>
          </section>

          <section className="checkout-card policy-card">
            <h2>Chính sách lưu trú</h2>
            <p>Hủy trước 3 ngày: hoàn 100% · Trước 1–2 ngày: 50% · Trong 24 giờ / Không đến: 0%.</p>
            <p>Nhận 14:00 · Trả 12:00. Nhận sớm / trả muộn: phụ thu 30–50% giá phòng.</p>
            <button className="text-button" type="button" onClick={() => setShowPolicyDialog(true)}>Xem đầy đủ chính sách ↗</button>
          </section>

          <section className="checkout-card confirm-card">
            <label className="policy-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span>Tôi đã đọc và đồng ý với chính sách đặt phòng, hủy phòng và phụ thu của Knock.</span></label>
            <aside className="info-banner hold-banner"><span className="info-icon">i</span><div><strong>Giữ phòng trong 15 phút</strong><p>Sau khi xác nhận đặt phòng, bạn có 15 phút để hoàn tất bước thanh toán cọc.</p></div></aside>
            <button className="primary-button wide-button" type="submit" disabled={!accepted}>Xác nhận đặt phòng ↗</button>
            <button ref={leaveTriggerRef} className="secondary-button wide-button" type="button" onClick={() => setShowLeaveDialog(true)}>Trở lại chọn phòng ↗</button>
            <button className="simulate-failure" type="button" onClick={() => setShowConflictDialog(true)}>Mô phỏng phòng vừa được đặt</button>
          </section>
        </form>

        <aside className="summary-card" aria-label="Tóm tắt đặt phòng">
          <h2>Khoảng nghỉ của bạn</h2>
          <div className="summary-photos">{rooms.slice(0, 2).map((room, i) => <img src={room.image ?? (i === 0 ? roomNook1 : roomNook2)} alt={room.name} key={room.id} />)}</div>
          <div className="summary-details">
            {rooms.map((room) => <p key={room.id}>{room.name} · 2 người lớn · {formatMoney(room.price)} × {nights} đêm</p>)}
            <p>Nhận: {search?.checkIn ?? '24/10/2026'} · 14:00</p><p>Trả: {search?.checkOut ?? '25/10/2026'} · 12:00</p>
            <p>{nights} đêm · {search?.adults ?? 2} người lớn · {search?.children ?? 0} trẻ em</p>
          </div>
          <div className="summary-costs"><p>Tiền phòng: {formatMoney(total)}</p><p>Phụ thu: 0đ (trong số khách tiêu chuẩn)</p><strong>Tổng cộng: {formatMoney(total)}</strong></div>
          <div className="policy-placeholder">Tỷ lệ cọc: [ĐIỀN SAU: 50% hoặc 100%]<br />Tiền cọc: chờ cấu hình tỷ lệ<br />Thiết lập sản phẩm · không phải lỗi của khách.</div>
          <p className="summary-footnote">Giá và dữ liệu đặt phòng minh họa.</p>
        </aside>
      </div>

      {showLeaveDialog && <div className="dialog-backdrop" role="presentation" onClick={() => setShowLeaveDialog(false)}>
        <section ref={leaveDialogRef} className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title" tabIndex={-1} onClick={(event) => event.stopPropagation()}>
          <button className="dialog-close" type="button" aria-label="Đóng" onClick={() => setShowLeaveDialog(false)}>×</button>
          <h2 id="leave-title">Bạn muốn trở lại chọn phòng?</h2>
          <p>Thông tin đang nhập có thể chưa được lưu. Phòng chưa được giữ cho đến khi bạn xác nhận đặt phòng.</p>
          <button className="primary-button wide-button" type="button" onClick={() => setShowLeaveDialog(false)}>Tiếp tục đặt phòng ↗</button>
          <button className="secondary-button wide-button" type="button" onClick={onBack}>Trở lại chọn phòng ↗</button>
        </section>
      </div>}
      {showPolicyDialog && <div className="dialog-backdrop" role="presentation" onClick={() => setShowPolicyDialog(false)}>
        <section className="small-dialog policy-dialog" role="dialog" aria-modal="true" aria-labelledby="policy-title" onClick={(event) => event.stopPropagation()}>
          <button className="dialog-close" type="button" aria-label="Đóng" onClick={() => setShowPolicyDialog(false)}>×</button>
          <h2 id="policy-title">Chính sách lưu trú</h2>
          <p>Hủy trước 3 ngày: hoàn 100%. Hủy trước 1–2 ngày: hoàn 50%. Hủy trong 24 giờ hoặc không đến: không hoàn tiền.</p>
          <p>Nhận phòng lúc 14:00, trả phòng lúc 12:00. Nhận sớm hoặc trả muộn có thể phụ thu 30–50% giá phòng.</p>
          <button className="primary-button wide-button" type="button" onClick={() => setShowPolicyDialog(false)}>Đã hiểu</button>
        </section>
      </div>}
      {showConflictDialog && <div className="dialog-backdrop conflict-backdrop" role="presentation" onClick={() => setShowConflictDialog(false)}>
        <section className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="conflict-title" onClick={(event) => event.stopPropagation()}>
          <button className="dialog-close" type="button" aria-label="Đóng" onClick={() => setShowConflictDialog(false)}>×</button>
          <p className="eyebrow">MÔ PHỎNG · PHÒNG VỪA ĐƯỢC ĐẶT</p>
          <h2 id="conflict-title">Phòng này vừa được đặt, vui lòng chọn phòng khác.</h2>
          <p>Nook2 không còn trống cho {search?.checkIn ?? '24/10/2026'}–{search?.checkOut ?? '25/10/2026'}. Thông tin liên hệ của bạn được giữ lại khi trở về kết quả.</p>
          <button className="primary-button wide-button" type="button" onClick={onBack}>Chọn phòng khác ↗</button>
        </section>
      </div>}
    </main>
  )
}
