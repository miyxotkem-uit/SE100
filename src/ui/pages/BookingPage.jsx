import { useEffect, useRef, useState } from 'react'
import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'
import { calculateBookingPrice, getRoomCapacity, suggestRoomGuests } from '../guest-pricing.js'
import RoomReplicaNotice, { getRoomFreshness, useRoomFreshness } from '../components/RoomReplicaNotice.jsx'
import { isOverrideCodeValid } from '../guest-booking-client.js'

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'

function InfoField({ label, value, onChange, type = 'text', required = false, placeholder = '', error = '', inputRef, maxLength, inputMode, autoComplete, readOnly = false }) {
  return <label className={`form-field${error ? ' invalid' : ''}`}><span>{label}{required ? ' *' : ''}</span><input ref={inputRef} type={type} readOnly={readOnly} required={required} maxLength={maxLength} inputMode={inputMode} autoComplete={autoComplete} aria-invalid={error ? 'true' : undefined} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />{error && <small className="field-error">{error}</small>}</label>
}

export default function BookingPage({ rooms, search, initialGuest, holdExpiresAt, freshnessHoldExpiresAt = null, heldPhone, onCancelHold, canRecoverPendingHold = false, saving = false, onDraftChange, onBack, onContinue }) {
  const [details, setDetails] = useState(() => ({
    name: '', phone: '', email: '', note: '', adminOverrideCode: '', ...initialGuest,
    roomGuests: initialGuest?.roomGuests?.length === rooms.length && initialGuest.roomGuests.every((entry, index) => entry.roomId === rooms[index].id) ? initialGuest.roomGuests : suggestRoomGuests(rooms, Math.max(1, Number(search?.adults) || 1), Math.max(0, Number(search?.children) || 0)),
  }))
  const [now, setNow] = useState(() => Date.now())
  const phoneLocked = Boolean(holdExpiresAt && now < holdExpiresAt)
  useEffect(() => {
    if (!holdExpiresAt) return
    setNow(Date.now())
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, holdExpiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [holdExpiresAt])

  const freshness = useRoomFreshness(rooms, freshnessHoldExpiresAt)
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
  const adultsCount = Math.max(1, Number(search?.adults) || 1)
  const childrenCount = Math.max(0, Number(search?.children) || 0)
  const guestCount = adultsCount + childrenCount
  const capacity = getRoomCapacity(rooms)
  let pricing
  let allocationError = ''
  try {
    pricing = calculateBookingPrice(rooms, details.roomGuests, adultsCount, childrenCount, nights)
  } catch (error) {
    allocationError = error.message
  }
  const hasCapacity = Boolean(pricing)
  const roomTotal = pricing?.roomTotal ?? 0
  const surchargeTotal = pricing?.surchargeTotal ?? 0
  const total = pricing?.total ?? roomTotal

  useEffect(() => {
    onDraftChange?.(details)
  }, [details, onDraftChange])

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
    setDetails((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    const now = Date.now()
    if (!canRecoverPendingHold && !(freshnessHoldExpiresAt > now) && !getRoomFreshness(rooms, now).canBook) return
    const errors = {}
    const phoneClean = (phoneLocked ? heldPhone : details.phone).trim().replace(/\s+/g, '')
    if (!phoneClean) {
      errors.phone = 'Vui lòng nhập số điện thoại.'
    } else if (!/^0\d{9,10}$/.test(phoneClean)) {
      errors.phone = 'Số điện thoại phải có 10–11 chữ số và bắt đầu bằng số 0.'
    }
    if (!details.name.trim()) errors.name = 'Vui lòng nhập họ tên người đặt phòng.'
    if (!isOverrideCodeValid(details.adminOverrideCode)) errors.adminOverrideCode = 'Mã duyệt không đúng định dạng. Hãy sao chép đầy đủ mã do quản lý cấp.'
    if (!details.email.trim()) errors.email = 'Vui lòng nhập email.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(details.email.trim())) errors.email = 'Email cần có dạng ten@tenmien.com.'
    if (!hasCapacity) errors.capacity = allocationError
    setFieldErrors(errors)
    const firstInvalidField = ['name', 'phone', 'email', 'adminOverrideCode'].find((field) => errors[field] && inputRefs.current[field])
    if (firstInvalidField) {
      const input = inputRefs.current[firstInvalidField]
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      input?.focus({ preventScroll: true })
    }
    if (Object.keys(errors).length === 0 && accepted) onContinue({ ...details, phone: phoneClean, adultsCount, childrenCount })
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
          <RoomReplicaNotice {...freshness} />
          {canRecoverPendingHold && !freshness.canBook && (
            <p className="form-hint">Bạn có thể kiểm tra lại lượt giữ chỗ vừa gửi.</p>
          )}
          <section className="checkout-card">
            <h2>Thông tin liên hệ người đặt</h2>
            <p className="form-hint">Các trường có dấu * là bắt buộc.</p>
            <InfoField label="Họ và tên người đặt" value={details.name} onChange={(value) => update('name', value)} autoComplete="name" maxLength={100} required placeholder="Nguyễn Minh Anh" error={fieldErrors.name} inputRef={(element) => { inputRefs.current.name = element }} />
            <div className="form-row">
              <InfoField label="Số điện thoại" value={phoneLocked ? heldPhone : details.phone} readOnly={phoneLocked} onChange={(value) => update('phone', value)} type="tel" inputMode="numeric" autoComplete="tel" maxLength={11} required placeholder="0901234567" error={fieldErrors.phone} inputRef={(element) => { inputRefs.current.phone = element }} />
              {phoneLocked && (
                <div>
                  <small>Số điện thoại đã khóa trong thời gian giữ chỗ. Muốn đổi ngay, hãy hủy và đặt lại.</small>
                  <button type="button" className="secondary-button" disabled={saving} onClick={onCancelHold}>Hủy lượt giữ chỗ</button>
                </div>
              )}
              <InfoField label="Email" value={details.email} onChange={(value) => update('email', value)} type="email" autoComplete="email" required placeholder="minhanh@example.com" error={fieldErrors.email} inputRef={(element) => { inputRefs.current.email = element }} />
            </div>
            <InfoField label="Mã duyệt vượt hạn mức (nếu được quản lý cấp)" value={details.adminOverrideCode || ''} onChange={(value) => update('adminOverrideCode', value)} autoComplete="off" placeholder="Nhập mã duyệt" error={fieldErrors.adminOverrideCode} inputRef={(element) => { inputRefs.current.adminOverrideCode = element }} />
            <p className="form-hint">Chỉ nhập mã nếu quản lý đã cấp mã cho đúng số điện thoại đặt phòng này.</p>
            <div className="traveler-section">
              <div><h3>Số lượng khách</h3><p>{guestCount} / {capacity.maximum} khách · tiêu chuẩn {capacity.standard} khách</p></div>
              <p className="form-hint">{adultsCount} người lớn · {childrenCount} trẻ em. Chỉ cần cung cấp thông tin người đặt phòng.</p>
            </div>
            <div className="room-guest-allocation" role="group" aria-label="Phân bổ khách theo phòng">
              <h3>Phân bổ khách vào từng phòng</h3>
              {rooms.map((room, index) => <div className="room-guest-row" key={room.id}>
                <strong>{room.name} · tối đa {room.max_guests ?? room.capacity} khách</strong>
                <InfoField label="Người lớn" type="number" value={details.roomGuests?.[index]?.adults ?? 0} onChange={(value) => update('roomGuests', details.roomGuests.map((entry, at) => at === index ? { ...entry, adults: value === '' ? '' : Number(value) } : entry))} />
                <InfoField label="Trẻ em" type="number" value={details.roomGuests?.[index]?.children ?? 0} onChange={(value) => update('roomGuests', details.roomGuests.map((entry, at) => at === index ? { ...entry, children: value === '' ? '' : Number(value) } : entry))} />
              </div>)}
              <p className="form-hint">Tổng phải đủ {adultsCount} người lớn và {childrenCount} trẻ em; mỗi phòng không vượt sức chứa.</p>
            </div>
            {!hasCapacity && <p className="booking-capacity-error" role="alert">{fieldErrors.capacity || allocationError}</p>}
            <div className="guest-charge-panel">
              <strong>Phụ thu dự kiến: {formatMoney(pricing?.surchargePerNight ?? 0)} / đêm</strong>
              <span>Phụ thu người lớn vượt tiêu chuẩn: {formatMoney(pricing?.surchargePerNight ?? 0)} / đêm.</span>
              <p>Trẻ em được tính vào sức chứa từng phòng; hiện chưa áp dụng phụ thu trẻ em.</p>
            </div>
            <label className="special-request-field"><span>Yêu cầu đặc biệt (không bắt buộc)</span><textarea value={details.note} maxLength={1000} rows="4" placeholder="Ví dụ: giờ đến dự kiến, chuẩn bị nôi em bé, dị ứng thực phẩm..." onChange={(event) => update('note', event.target.value)} /></label>
            <p className="form-hint">Thông tin liên hệ chỉ dùng để phục vụ đặt phòng và gửi xác nhận.</p>
          </section>

          <section className="checkout-card policy-card">
            <h2>Chính sách lưu trú</h2>
            <p>Tính theo 14:00 ngày nhận: trên 72 giờ hoàn 100%; 24–72 giờ hoàn 50%; dưới 24 giờ và trước 14:00 hoàn 30%. Từ 14:00 hoặc đã nhận phòng: không được hủy, không hoàn cọc.</p>
            <p>Giữ phòng 15 phút, cọc 30% hoặc thanh toán đủ. Người lớn vượt chuẩn: 100.000đ/người/đêm; hiện chưa áp dụng phụ thu trẻ em và thú cưng.</p>
            <button className="text-button" type="button" onClick={() => setShowPolicyDialog(true)}>Xem đầy đủ chính sách ↗</button>
          </section>

          <section className="checkout-card confirm-card">
            <label className="policy-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span>Tôi đã đọc và đồng ý với chính sách đặt phòng, hủy phòng và phụ thu của Knock.</span></label>
            <aside className="info-banner hold-banner"><span className="info-icon">i</span><div><strong>Giữ phòng trong 15 phút</strong><p>Sau khi xác nhận đặt phòng, bạn có 15 phút để hoàn tất bước thanh toán cọc.</p></div></aside>
            <button className="primary-button wide-button" type="submit" disabled={saving || !accepted || !hasCapacity || (!freshness.canBook && !freshness.holdActive && !canRecoverPendingHold)}>Xác nhận đặt phòng ↗</button>
            <button ref={leaveTriggerRef} className="secondary-button wide-button" type="button" onClick={() => setShowLeaveDialog(true)}>Trở lại chọn phòng ↗</button>
            <button className="simulate-failure" type="button" onClick={() => setShowConflictDialog(true)}>Mô phỏng phòng vừa được đặt</button>
          </section>
        </form>

        <aside className="summary-card" aria-label="Tóm tắt đặt phòng">
          <h2>Khoảng nghỉ của bạn</h2>
          <div className="summary-photos">{rooms.slice(0, 2).map((room, i) => <img src={room.image ?? (i === 0 ? roomNook1 : roomNook2)} alt={room.name} key={room.id} />)}</div>
          <div className="summary-details">
            {rooms.map((room) => <p key={room.id}>{room.name} · từ {formatMoney(room.price_min ?? room.price)} / đêm</p>)}
            <p>Nhận: {search?.checkIn ?? '24/10/2026'} · 14:00</p><p>Trả: {search?.checkOut ?? '25/10/2026'} · 12:00</p>
            <p>{nights} đêm · {adultsCount} người lớn · {childrenCount} trẻ em</p>
          </div>
          <div className="summary-costs"><p>Tiền phòng: {formatMoney(roomTotal)}</p><p>Phụ thu {nights} đêm: {formatMoney(surchargeTotal)}</p><strong>Tổng tạm tính: {formatMoney(total)}</strong></div>
          <p className="summary-footnote">{adultsCount} người lớn · {childrenCount} trẻ em. Phụ thu chỉ tính cho người lớn vượt chuẩn theo từng phòng.</p>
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
          <p>Tính theo 14:00 ngày nhận: trên 72 giờ hoàn 100%; 24–72 giờ hoàn 50%; dưới 24 giờ và trước 14:00 hoàn 30%. Từ 14:00 hoặc đã nhận phòng: không được hủy, không hoàn cọc.</p>
          <p>Phòng giữ đến 18:00 ngày nhận. Đơn đã đặt cọc 30% chưa check-in chuyển no_show và nhả lịch sau giờ này; đơn trả đủ 100% giữ đến checkout.</p>
          <p>Giữ phòng 15 phút. Thanh toán cọc 30% hoặc đủ 100% trong thời gian này, nếu chưa thanh toán hoặc gửi biên nhận thì nhả lịch. Tiếp nhận biên nhận trong hạn: đã đặt, chờ duyệt và không tính hạn 15 phút nữa.</p>
          <p>Nhận 14:00, trả 12:00. Trả đủ 100% chọn một quyền lợi lúc thanh toán: nhận 13:00 hoặc trả 13:00; cọc 30% không có quyền lợi. Mốc hủy luôn là 14:00.</p>
          <p>Người lớn vượt tiêu chuẩn: 100.000đ/người/đêm. Mỗi phòng không vượt sức chứa tối đa.</p>
          <p>Hiện chưa áp dụng phụ thu trẻ em; vẫn tính trẻ em vào sức chứa phòng.</p>
          <p>Hiện chưa áp dụng phụ thu thú cưng.</p>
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
