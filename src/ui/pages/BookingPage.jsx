import { useEffect, useRef, useState } from 'react'
import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'
import { getGuestSurcharge, getRoomCapacity } from '../guest-pricing.js'

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'

function InfoField({ label, value, onChange, type = 'text', required = false, placeholder = '', error = '', inputRef, maxLength, inputMode, autoComplete }) {
  return <label className={`form-field${error ? ' invalid' : ''}`}><span>{label}{required ? ' *' : ''}</span><input ref={inputRef} type={type} required={required} maxLength={maxLength} inputMode={inputMode} autoComplete={autoComplete} aria-invalid={error ? 'true' : undefined} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />{error && <small className="field-error">{error}</small>}</label>
}

export default function BookingPage({ rooms, search, initialGuest, onDraftChange, onBack, onContinue }) {
  const [details, setDetails] = useState(() => ({
    name: '', phone: '', email: '', note: '', ...initialGuest,
    adultGuests: initialGuest?.adultGuests?.length ? initialGuest.adultGuests : [{ name: '' }],
    children: initialGuest?.children || [],
  }))
  const [childrenIncluded, setChildrenIncluded] = useState(Boolean(initialGuest?.children?.length))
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
  const roomTotal = rooms.reduce((sum, room) => sum + room.price, 0) * nights
  const guestCount = details.adultGuests.length + details.children.length
  const capacity = getRoomCapacity(rooms)
  const hasCapacity = rooms.length > 0 && details.adultGuests.length > 0 && guestCount <= capacity.maximum
  const surcharge = getGuestSurcharge(rooms, details.adultGuests.length, details.children || [])
  const surchargeTotal = surcharge.total * nights
  const total = roomTotal + surchargeTotal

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

  function updateGuest(list, index, field, value) {
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[`${list}-${index}-${field}`]
      return next
    })
    setDetails((current) => {
      const updated = {
        ...current,
        [list]: current[list].map((guest, guestIndex) => guestIndex === index ? { ...guest, [field]: value } : guest),
      }
      onDraftChange?.(updated)
      return updated
    })
  }

  function updateTravelers(transform) {
    setFieldErrors({})
    setDetails((current) => {
      const updated = transform(current)
      onDraftChange?.(updated)
      return updated
    })
  }

  function addAdult() {
    if (guestCount >= capacity.maximum) return
    updateTravelers((current) => ({ ...current, adultGuests: [...current.adultGuests, { name: '' }] }))
  }

  function removeAdult(index) {
    if (details.adultGuests.length <= 1) return
    updateTravelers((current) => ({ ...current, adultGuests: current.adultGuests.filter((_, guestIndex) => guestIndex !== index) }))
  }

  function addChild() {
    if (guestCount >= capacity.maximum) return
    updateTravelers((current) => ({ ...current, children: [...current.children, { name: '', age: '' }] }))
    setChildrenIncluded(true)
  }

  function removeChild(index) {
    const remaining = details.children.filter((_, childIndex) => childIndex !== index)
    updateTravelers((current) => ({ ...current, children: remaining }))
    if (remaining.length === 0) setChildrenIncluded(false)
  }

  function setHasChildren(checked) {
    if (checked && guestCount >= capacity.maximum) return
    setChildrenIncluded(checked)
    updateTravelers((current) => ({
      ...current,
      children: checked ? (current.children.length ? current.children : [{ name: '', age: '' }]) : [],
    }))
  }

  function submit(event) {
    event.preventDefault()
    const errors = {}
    const phoneClean = details.phone.trim().replace(/\s+/g, '')
    if (!phoneClean) {
      errors.phone = 'Vui lòng nhập số điện thoại.'
    } else if (!/^0\d{9}$/.test(phoneClean)) {
      errors.phone = 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0.'
    }
    if (!details.email.trim()) errors.email = 'Vui lòng nhập email.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(details.email.trim())) errors.email = 'Email cần có dạng ten@tenmien.com.'
    details.adultGuests.forEach((guest, index) => {
      if (!guest.name.trim()) errors[`adult-${index}-name`] = 'Vui lòng nhập họ tên khách.'
    })
    details.children.forEach((child, index) => {
      if (!child.name.trim()) errors[`child-${index}-name`] = 'Vui lòng nhập họ tên trẻ em.'
      if (child.age === '' || !Number.isInteger(Number(child.age)) || Number(child.age) < 0 || Number(child.age) > 17) errors[`child-${index}-age`] = 'Nhập tuổi từ 0 đến 17.'
    })
    if (!hasCapacity) errors.capacity = `Nhóm có ${guestCount} khách, sức chứa tối đa của phòng đã chọn là ${capacity.maximum} khách.`
    setFieldErrors(errors)
    const firstInvalidField = ['phone', 'email', ...Object.keys(errors)].find((field) => errors[field] && inputRefs.current[field])
    if (firstInvalidField) {
      const input = inputRefs.current[firstInvalidField]
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      input?.focus({ preventScroll: true })
    }
    if (Object.keys(errors).length === 0 && accepted) onContinue({ ...details, adultsCount: details.adultGuests.length, childrenCount: details.children.length, surchargePerNight: surcharge.total })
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
            <h2>Thông tin liên hệ người đặt</h2>
            <p className="form-hint">Các trường có dấu * là bắt buộc.</p>
            <div className="form-row">
              <InfoField label="Số điện thoại" value={details.phone} onChange={(value) => update('phone', value)} type="tel" inputMode="numeric" autoComplete="tel" maxLength={10} required placeholder="0901234567" error={fieldErrors.phone} inputRef={(element) => { inputRefs.current.phone = element }} />
              <InfoField label="Email" value={details.email} onChange={(value) => update('email', value)} type="email" autoComplete="email" required placeholder="minhanh@example.com" error={fieldErrors.email} inputRef={(element) => { inputRefs.current.email = element }} />
            </div>
            <div className="traveler-section">
              <div><h3>Thông tin hành khách</h3><p>{guestCount} / {capacity.maximum} khách · tiêu chuẩn {capacity.standard} khách</p></div>
              <p className="form-hint">Nhập họ tên từng người. Thêm khách lần lượt; tổng số người không được vượt sức chứa phòng.</p>
              {details.adultGuests.map((guest, index) => {
                const fieldKey = `adult-${index}-name`
                return <div className="traveler-entry" key={fieldKey}>
                  <label className={`form-field${fieldErrors[fieldKey] ? ' invalid' : ''}`}>
                    <span>{index === 0 ? 'Người đặt / hành khách người lớn 1' : `Hành khách người lớn ${index + 1}`} · Họ và tên *</span>
                    <input ref={(element) => { inputRefs.current[fieldKey] = element }} value={guest.name} required maxLength={100} autoComplete="off" placeholder="Họ và tên theo giấy tờ" aria-invalid={fieldErrors[fieldKey] ? 'true' : undefined} onChange={(event) => updateGuest('adultGuests', index, 'name', event.target.value)} />
                    {fieldErrors[fieldKey] && <small className="field-error">{fieldErrors[fieldKey]}</small>}
                  </label>
                  {index > 0 && <button className="remove-guest-button" type="button" onClick={() => removeAdult(index)}>Xóa</button>}
                </div>
              })}
              <button className="add-guest-button" type="button" disabled={guestCount >= capacity.maximum} onClick={addAdult}>＋ Thêm hành khách người lớn</button>
              <label className="children-toggle"><input type="checkbox" checked={childrenIncluded} disabled={!childrenIncluded && guestCount >= capacity.maximum} onChange={(event) => setHasChildren(event.target.checked)} /><span>Có trẻ em đi cùng</span></label>
              {childrenIncluded && details.children.map((child, index) => {
                const nameKey = `child-${index}-name`
                const ageKey = `child-${index}-age`
                return <div className="traveler-child-row" key={nameKey}>
                  <label className={`form-field${fieldErrors[nameKey] ? ' invalid' : ''}`}>
                    <span>Trẻ em {index + 1} · Họ và tên *</span>
                    <input ref={(element) => { inputRefs.current[nameKey] = element }} value={child.name} required maxLength={100} autoComplete="off" placeholder="Họ và tên trẻ em" aria-invalid={fieldErrors[nameKey] ? 'true' : undefined} onChange={(event) => updateGuest('children', index, 'name', event.target.value)} />
                    {fieldErrors[nameKey] && <small className="field-error">{fieldErrors[nameKey]}</small>}
                  </label>
                  <label className={`form-field${fieldErrors[ageKey] ? ' invalid' : ''}`}>
                    <span>Tuổi *</span>
                    <input ref={(element) => { inputRefs.current[ageKey] = element }} type="number" min="0" max="17" step="1" inputMode="numeric" value={child.age} required placeholder="Tuổi" aria-invalid={fieldErrors[ageKey] ? 'true' : undefined} onChange={(event) => updateGuest('children', index, 'age', event.target.value)} />
                    {fieldErrors[ageKey] && <small className="field-error">{fieldErrors[ageKey]}</small>}
                  </label>
                  <button className="remove-guest-button" type="button" onClick={() => removeChild(index)}>Xóa</button>
                </div>
              })}
              {childrenIncluded && <button className="add-guest-button" type="button" disabled={guestCount >= capacity.maximum} onClick={addChild}>＋ Thêm hành khách trẻ em</button>}
            </div>
            {!hasCapacity && <p className="booking-capacity-error" role="alert">{fieldErrors.capacity || `Đã chọn phòng có sức chứa tối đa ${capacity.maximum} khách, nhưng nhóm có ${guestCount} khách. Vui lòng quay lại chọn thêm phòng.`}</p>}
            <div className="guest-charge-panel">
              <strong>Phụ thu dự kiến: {formatMoney(surcharge.total)} / đêm</strong>
              <span>Người lớn vượt tiêu chuẩn: {formatMoney(surcharge.adultFee)} · Trẻ 6–11 tuổi: {formatMoney(surcharge.childFee)} · Trẻ từ 12 tuổi: {formatMoney(surcharge.teenFee)}</span>
              <p>Người lớn vượt mức tiêu chuẩn: 200.000đ/người/đêm. Trẻ dưới 6 tuổi: miễn phí 1 bé; trẻ 6–11 tuổi: 100.000đ/đêm; từ 12 tuổi: 200.000đ/đêm kèm giường phụ.</p>
            </div>
            <label className="special-request-field"><span>Yêu cầu đặc biệt (không bắt buộc)</span><textarea value={details.note} maxLength={1000} rows="4" placeholder="Ví dụ: giờ đến dự kiến, chuẩn bị nôi em bé, dị ứng thực phẩm..." onChange={(event) => update('note', event.target.value)} /></label>
            <p className="form-hint">Thông tin liên hệ và danh sách khách chỉ dùng để phục vụ đặt phòng.</p>
          </section>

          <section className="checkout-card policy-card">
            <h2>Chính sách lưu trú</h2>
            <p>Hủy trước 3 ngày: hoàn 100% · trước 1–2 ngày: 50% · trong 24 giờ: 0%.</p>
            <p>Giữ phòng 15 phút, cọc 30% hoặc thanh toán đủ. Khách thêm: 200.000đ/người/đêm; trẻ em và thú cưng tính theo chính sách.</p>
            <button className="text-button" type="button" onClick={() => setShowPolicyDialog(true)}>Xem đầy đủ chính sách ↗</button>
          </section>

          <section className="checkout-card confirm-card">
            <label className="policy-check"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span>Tôi đã đọc và đồng ý với chính sách đặt phòng, hủy phòng và phụ thu của Knock.</span></label>
            <aside className="info-banner hold-banner"><span className="info-icon">i</span><div><strong>Giữ phòng trong 15 phút</strong><p>Sau khi xác nhận đặt phòng, bạn có 15 phút để hoàn tất bước thanh toán cọc.</p></div></aside>
            <button className="primary-button wide-button" type="submit" disabled={!accepted || !hasCapacity}>Xác nhận đặt phòng ↗</button>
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
            <p>{nights} đêm · {details.adultGuests.length} người lớn · {details.children.length} trẻ em</p>
          </div>
          <div className="summary-costs"><p>Tiền phòng: {formatMoney(roomTotal)}</p><p>Phụ thu {nights} đêm: {formatMoney(surchargeTotal)}</p><strong>Tổng tạm tính: {formatMoney(total)}</strong></div>
          <p className="summary-footnote">{details.adultGuests.length} người lớn · {details.children.length} trẻ em. Giá đã tạm tính phụ thu theo thông tin khách khai báo.</p>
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
          <p>Hủy trước 3 ngày: hoàn cọc 100%; trước 1–2 ngày: 50%; trong 24 giờ: 0%. Tiền hoàn được xử lý trong tối đa 72 giờ.</p>
          <p>Phòng giữ đến 18:00 ngày nhận. Đơn cọc bị hủy và không hoàn tiền sau giờ này; đơn đã thanh toán 100% vẫn được giữ.</p>
          <p>Giữ phòng 15 phút. Thanh toán cọc 30% hoặc đủ 100% trong thời gian này, nếu không phòng được nhả tự động.</p>
          <p>Nhận 14:00, trả 12:00. Nhận sớm trước 12:00 hoặc trả muộn sau 14:00: phụ thu 30–50%.</p>
          <p>Khách vượt mức tiêu chuẩn: 200.000đ/người/đêm, gồm giường phụ và đồ dùng. Tối đa theo từng hạng phòng.</p>
          <p>Trẻ dưới 6 tuổi: miễn phí cho 1 trẻ ngủ chung giường; từ 6 đến dưới 12 tuổi: 100.000đ/đêm; từ 12 tuổi: tính như người lớn, phụ thu 200.000đ/đêm kèm giường phụ.</p>
          <p>Thú cưng: 200.000đ/con, tối đa 2 con; gồm vệ sinh đặc biệt và nệm cho thú dưới 8kg.</p>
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
