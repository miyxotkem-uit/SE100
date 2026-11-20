import { useEffect, useRef, useState } from 'react'
import decorativeCode from '../assets/decorative-code.svg'
import { calculateBookingPrice } from '../guest-pricing.js'
import { receiptExtension } from '../booking-receipts.js'

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'

function BankQrIllustration() {
  return <img className="transfer-qr-image" src={decorativeCode} alt="Mã QR trang trí, không dùng để chuyển khoản" />
}

export default function PaymentPage({ rooms, search, guest, bookingCode, method, onMethodChange, depositPercent = 30, onDepositPercentChange = () => {}, benefit, onBenefitChange, receipt, onReceiptChange, onBack, onOpenPolicy, onFinish, onFail, onExpire, isRedirecting = false, holdExpiresAt, paymentRecorded = false, saving = false }) {
  const [secondsLeft, setSecondsLeft] = useState(15 * 60)
  const [warningDismissed, setWarningDismissed] = useState(false)
  const [receiptError, setReceiptError] = useState('')
  const expiryReported = useRef(null)
  const nights = Math.max(search?.nights ?? 1, 1)
  const adults = Number(guest?.adultsCount ?? search?.adults) || 1
  const children = Number(guest?.childrenCount ?? search?.children) || 0
  const { roomTotal, surchargeTotal, total } = calculateBookingPrice(rooms, guest.roomGuests, adults, children, nights)
  const depositAmount = Math.round(total * depositPercent / 100)
  const remainingAmount = total - depositAmount
  const timer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`

  useEffect(() => {
    if (paymentRecorded) return undefined
    function tick() {
      const remaining = Math.max(0, Math.ceil((holdExpiresAt - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining <= 0 && !saving && expiryReported.current !== holdExpiresAt && onExpire() !== false) {
        expiryReported.current = holdExpiresAt
      }
    }
    tick()
    const interval = window.setInterval(tick, 1000)
    return () => window.clearInterval(interval)
  }, [holdExpiresAt, onExpire, paymentRecorded, saving])

  function submit(event) {
    event.preventDefault()
    if (saving || (method === 'bank' && !receipt)) return
    if (depositPercent === 100 && !benefit) return
    onFinish()
  }

  function selectReceipt(file) {
    try {
      if (file) receiptExtension(file)
    } catch (error) {
      setReceiptError(error.message)
      onReceiptChange(null)
      return
    }
    setReceiptError('')
    onReceiptChange(file)
  }

  return (
    <main className="payment-page">
      <section className="page-intro compact-intro" aria-labelledby="payment-title">
        <p className="eyebrow">BƯỚC 3/4 · THANH TOÁN CỌC</p>
        <h1 id="payment-title">Chỉ còn một bước để nghỉ ngơi.</h1>
        <p className="intro-copy">Chọn phương thức thanh toán và hoàn tất trong thời gian giữ phòng. Khoảng nghỉ của bạn đang được giữ riêng.</p>
        <p className="form-hint">Mã đơn đã lưu: <strong>{bookingCode}</strong></p>
      </section>
      <div className={`hold-status${secondsLeft <= 300 ? ' warning' : ''}`}><span aria-hidden="true">◷</span><strong>{secondsLeft <= 0 ? 'Thời gian giữ phòng đã hết' : `Phòng đang được giữ cho bạn – còn ${timer}`}</strong><button className="timer-demo" type="button" onClick={onExpire}>Mô phỏng hết hạn</button></div>
      {secondsLeft <= 300 && !warningDismissed && <aside className="payment-warning"><span>⚠</span><p>Chỉ còn 5 phút để hoàn tất thanh toán. Hoàn tất trước khi thời gian giữ phòng kết thúc.</p><button type="button" aria-label="Đóng cảnh báo" onClick={() => setWarningDismissed(true)}>×</button></aside>}

      <div className="checkout-grid payment-grid">
        <form className="booking-form-column" onSubmit={submit}>
          <section className="checkout-card payment-methods">
            <div className="payment-section-heading">
              <span className="payment-section-step">01</span>
              <div><h2>Chọn cách thanh toán</h2><p className="form-hint">Hoàn tất trong 15 phút giữ phòng của bạn.</p></div>
            </div>
            <div className="deposit-options" role="group" aria-label="Tỷ lệ thanh toán">
              {[30, 100].map((percent) => <button key={percent} type="button" className={depositPercent === percent ? 'selected' : ''} aria-pressed={depositPercent === percent} onClick={() => onDepositPercentChange(percent)}>
                <span className="deposit-option-top"><strong>{percent === 30 ? 'Đặt cọc' : 'Thanh toán đủ'}</strong><span className="deposit-percent">{percent}%</span></span>
                <span className="deposit-option-amount">{formatMoney(Math.round(total * percent / 100))}</span>
                <span className="deposit-option-note">{percent === 30 ? '70% còn lại thanh toán khi nhận phòng' : 'Không còn khoản cần thanh toán'}</span>
              </button>)}
            </div>
            {depositPercent === 100 && (
              <fieldset disabled={saving || paymentRecorded}>
                <legend>Quyền lợi khi trả đủ</legend>
                <label><input type="radio" name="booking-benefit" required checked={benefit === 'nhan_som'} onChange={() => onBenefitChange('nhan_som')} /> Nhận phòng lúc 13:00 ngày nhận</label>
                <label><input type="radio" name="booking-benefit" required checked={benefit === 'tra_muon'} onChange={() => onBenefitChange('tra_muon')} /> Trả phòng lúc 13:00 ngày trả</label>
              </fieldset>
            )}
            <div className="deposit-amount"><span>{depositPercent === 30 ? 'Thanh toán ngay' : 'Tổng thanh toán ngay'}</span><strong>{formatMoney(depositAmount)}</strong><small>{depositPercent === 30 ? `Còn lại ${formatMoney(remainingAmount)} thanh toán khi nhận phòng` : 'Bạn đã thanh toán toàn bộ tiền phòng và phụ thu'}</small></div>
            <label className={`payment-method${method === 'vnpay' ? ' selected' : ''}`}>
              <input type="radio" name="payment-method" value="vnpay" checked={method === 'vnpay'} onChange={() => onMethodChange('vnpay')} />
              <span className="method-icon">⌁</span><span><strong>VNPAY</strong><small>Thanh toán an toàn tại cổng VNPAY</small>{method === 'vnpay' && <em>Bạn sẽ được chuyển đến VNPAY để tiếp tục.</em>}</span>
            </label>
            <label className={`payment-method${method === 'bank' ? ' selected' : ''}`}>
              <input type="radio" name="payment-method" value="bank" checked={method === 'bank'} onChange={() => onMethodChange('bank')} />
              <span className="method-icon">▤</span><span><strong>Chuyển khoản ngân hàng</strong><small>Chuyển khoản và gửi ảnh biên nhận</small>{method === 'bank' && <em>Bản minh họa này không nhận giao dịch thật.</em>}</span>
            </label>
          </section>

          {method === 'bank' && <section className="checkout-card transfer-details">
            <h2>Thông tin chuyển khoản</h2>
            <div className="transfer-information"><div><p>Thông tin tài khoản sẽ được cung cấp khi bật thanh toán thật.</p><p>Nội dung chuyển khoản: {bookingCode}</p><p>Số tiền: {formatMoney(depositAmount)}</p></div><BankQrIllustration /></div>
            <p className="qr-caption">QR minh họa · không dùng để thanh toán</p>
            <aside className="info-banner"><span className="info-icon">i</span><div><strong>Thời gian nhận giao dịch</strong><p>Không chuyển tiền thật vào tài khoản minh họa. Đây là luồng giao diện thử nghiệm.</p></div></aside>
            <label className="receipt-upload"><input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(event) => selectReceipt(event.target.files?.[0] ?? null)} /><span className="upload-cloud">↑</span><strong>Kéo thả ảnh biên nhận vào đây</strong><small>Hoặc chọn ảnh · JPG, PNG, PDF · Tối đa 10 MB</small><span className="upload-button">Chọn ảnh biên nhận ↗</span></label>
            {receiptError && <p className="search-error" role="alert">{receiptError}</p>}
            {receipt && <div className="receipt-preview"><span>ẢNH BIÊN NHẬN</span><div><strong>{receipt.name}</strong><small>Ảnh minh họa · đã thêm</small></div><button type="button" onClick={() => onReceiptChange(null)}>Xóa ảnh</button></div>}
            <p className="form-hint">Sau khi gửi, đơn chờ chủ nhà/quản lý duyệt. Bản minh họa không xác nhận nhận phòng.</p>
          </section>}

          <section className="checkout-card policy-card">
            <h2>Chính sách lưu trú</h2>
            <p>Tính theo 14:00 ngày nhận: trên 72 giờ hoàn 100%; 24–72 giờ hoàn 50%; dưới 24 giờ và trước 14:00 hoàn 30%. Từ 14:00 hoặc đã nhận phòng: không được hủy, không hoàn cọc.</p>
            <p>Nhận 14:00, trả 12:00. Trả đủ 100% chọn một quyền lợi lúc thanh toán: nhận 13:00 hoặc trả 13:00; cọc 30% không có quyền lợi. Mốc hủy luôn là 14:00.</p>
            <button className="text-button" type="button" onClick={onOpenPolicy}>Xem đầy đủ chính sách ↗</button>
          </section>

          <section className="checkout-card payment-actions">
            <button className="primary-button wide-button" type="submit" disabled={saving || (method === 'bank' && !receipt)}>{method === 'bank' ? 'Gửi biên nhận để duyệt ↗' : 'Thanh toán cọc qua VNPAY ↗'}</button>
            <button className="secondary-button wide-button" type="button" onClick={onBack}>Trở lại thông tin ↗</button>
            <p className="form-hint">Thanh toán qua kết nối bảo mật. Không có chức năng thanh toán thực trong bản thiết kế.</p>
            {method === 'vnpay' && <button className="simulate-failure" type="button" onClick={onFail}>Mô phỏng thanh toán thất bại</button>}
          </section>
        </form>

        <aside className="payment-aside">
          <div className="hold-badge">● Đang giữ phòng</div>
          <aside className="summary-card" aria-label="Tóm tắt khoảng nghỉ">
            <h2>Khoảng nghỉ của bạn</h2>
            <div className="summary-photos">{rooms.slice(0, 2).map((room) => <img src={room.image} alt={room.name} key={room.id} />)}</div>
            <div className="summary-details">
              {rooms.map((room) => <p key={room.id}>{room.name} · {formatMoney(room.price_min ?? room.price)} × {search?.nights ?? 1} đêm</p>)}
              <p>Nhận: {search?.checkIn ?? '24/10/2026'} · 14:00</p><p>Trả: {search?.checkOut ?? '25/10/2026'} · 12:00</p>
              <p>{nights} đêm · {adults} người lớn · {children} trẻ em</p>
            </div>
            <div className="summary-costs"><p>Tiền phòng tạm tính: {formatMoney(roomTotal)}</p><p>Phụ thu người lớn vượt chuẩn: {formatMoney(surchargeTotal)}</p><strong>Tổng tạm tính: {formatMoney(total)}</strong></div>
            <p className="summary-footnote">Trẻ em được tính vào sức chứa từng phòng; hiện chưa áp dụng phụ thu trẻ em.</p>
          </aside>
          <p className="guest-caption">{guest?.name} · {guest?.phone}<br />{guest?.email} · Thông tin người đặt</p>
        </aside>
      </div>

      {isRedirecting && <div className="dialog-backdrop redirect-backdrop"><section className="small-dialog redirect-dialog" role="status"><span className="loading-spinner"/><h2>Đang chuyển đến VNPAY…</h2><p>Vui lòng chờ trong giây lát. Không đóng trang khi chuyển đến cổng thanh toán.</p><small>Trạng thái chuyển hướng minh họa · Không có giao dịch thực</small></section></div>}
    </main>
  )
}
