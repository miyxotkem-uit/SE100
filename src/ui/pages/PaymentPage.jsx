import { useEffect, useState } from 'react'
import decorativeCode from '../assets/decorative-code.svg'

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'

function BankQrIllustration() {
  return <img className="transfer-qr-image" src={decorativeCode} alt="Mã QR trang trí, không dùng để chuyển khoản" />
}

export default function PaymentPage({ rooms, search, guest, bookingCode, method, onMethodChange, receipt, onReceiptChange, onBack, onEditSearch, onOpenPolicy, onFinish, onFail, onExpire, isRedirecting = false }) {
  const [secondsLeft, setSecondsLeft] = useState(15 * 60)
  const [warningDismissed, setWarningDismissed] = useState(false)
  const [receiptError, setReceiptError] = useState('')
  const total = rooms.reduce((sum, room) => sum + room.price, 0) * Math.max(search?.nights ?? 1, 1)
  const timer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`

  useEffect(() => {
    if (secondsLeft <= 0) {
      onExpire()
      return undefined
    }
    const interval = window.setInterval(() => setSecondsLeft((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearInterval(interval)
  }, [secondsLeft, onExpire])

  function submit(event) {
    event.preventDefault()
    if (method === 'bank' && !receipt) return
    onFinish()
  }

  function selectReceipt(file) {
    if (file && file.size > 10 * 1024 * 1024) {
      setReceiptError('Tệp biên nhận vượt quá 10 MB.')
      onReceiptChange(null)
      return
    }
    setReceiptError('')
    onReceiptChange(file)
  }

  return (
    <main className="payment-page">
      <button className="text-button payment-edit-search" type="button" onClick={onEditSearch}>← Sửa thông tin tìm phòng</button>
      <section className="page-intro compact-intro" aria-labelledby="payment-title">
        <p className="eyebrow">BƯỚC 3/4 · THANH TOÁN CỌC</p>
        <h1 id="payment-title">Chỉ còn một bước để nghỉ ngơi.</h1>
        <p className="intro-copy">Chọn phương thức thanh toán và hoàn tất trong thời gian giữ phòng. Khoảng nghỉ của bạn đang được giữ riêng.</p>
      </section>
      <div className={`hold-status${secondsLeft <= 300 ? ' warning' : ''}`}><span aria-hidden="true">◷</span><strong>{secondsLeft <= 0 ? 'Thời gian giữ phòng đã hết' : `Phòng đang được giữ cho bạn – còn ${timer}`}</strong><button className="timer-demo" type="button" onClick={onExpire}>Mô phỏng hết hạn</button></div>
      {secondsLeft <= 300 && !warningDismissed && <aside className="payment-warning"><span>⚠</span><p>Chỉ còn 5 phút để hoàn tất thanh toán. Hoàn tất trước khi thời gian giữ phòng kết thúc.</p><button type="button" aria-label="Đóng cảnh báo" onClick={() => setWarningDismissed(true)}>×</button></aside>}

      <div className="checkout-grid payment-grid">
        <form className="booking-form-column" onSubmit={submit}>
          <section className="checkout-card payment-methods">
            <h2>Thanh toán cọc</h2>
            <p className="form-hint">Tỷ lệ cọc: [ĐIỀN SAU: 50% hoặc 100%]</p>
            <p className="deposit-amount"><strong>Tiền cọc: chờ cấu hình tỷ lệ</strong></p>
            <p className="form-hint">Tỷ lệ cọc là thiết lập của homestay. Luồng dữ liệu đang minh họa.</p>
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
            <div className="transfer-information"><div><p>Ngân hàng: [ĐIỀN SAU]</p><p>Số tài khoản: [ĐIỀN SAU]</p><p>Người nhận: [ĐIỀN SAU]</p><p>Nội dung: {bookingCode}</p><p>Tiền cọc: chờ cấu hình tỷ lệ</p></div><BankQrIllustration /></div>
            <p className="qr-caption">QR minh họa · không dùng để thanh toán</p>
            <aside className="info-banner"><span className="info-icon">i</span><div><strong>Thời gian nhận giao dịch</strong><p>Không chuyển tiền thật vào tài khoản minh họa. Đây là luồng giao diện thử nghiệm.</p></div></aside>
            <label className="receipt-upload"><input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(event) => selectReceipt(event.target.files?.[0] ?? null)} /><span className="upload-cloud">↑</span><strong>Kéo thả ảnh biên nhận vào đây</strong><small>Hoặc chọn ảnh · JPG, PNG, PDF · Tối đa 10 MB</small><span className="upload-button">Chọn ảnh biên nhận ↗</span></label>
            {receiptError && <p className="search-error" role="alert">{receiptError}</p>}
            {receipt && <div className="receipt-preview"><span>ẢNH BIÊN NHẬN</span><div><strong>{receipt.name}</strong><small>Ảnh minh họa · đã thêm</small></div><button type="button" onClick={() => onReceiptChange(null)}>Xóa ảnh</button></div>}
            <p className="form-hint">Sau khi gửi, đơn chờ chủ nhà/quản lý duyệt. Bản minh họa không xác nhận nhận phòng.</p>
          </section>}

          <section className="checkout-card policy-card">
            <h2>Chính sách lưu trú</h2>
            <p>Hủy trước 3 ngày: hoàn 100% · Trước 1–2 ngày: 50% · Trong 24 giờ / Không đến: 0%.</p>
            <p>Nhận 14:00 · Trả 12:00. Nhận sớm / trả muộn: phụ thu 30–50% giá phòng.</p>
            <button className="text-button" type="button" onClick={onOpenPolicy}>Xem đầy đủ chính sách ↗</button>
          </section>

          <section className="checkout-card payment-actions">
            <button className="primary-button wide-button" type="submit" disabled={method === 'bank' && !receipt}>{method === 'bank' ? 'Gửi biên nhận để duyệt ↗' : 'Thanh toán cọc qua VNPAY ↗'}</button>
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
              {rooms.map((room) => <p key={room.id}>{room.name} · 2 người lớn · {formatMoney(room.price)} × {search?.nights ?? 1} đêm</p>)}
              <p>Nhận: {search?.checkIn ?? '24/10/2026'} · 14:00</p><p>Trả: {search?.checkOut ?? '25/10/2026'} · 12:00</p>
              <p>{search?.nights ?? 1} đêm · {search?.adults ?? 4} người lớn · {search?.children ?? 0} trẻ em</p>
            </div>
            <div className="summary-costs"><p>Tiền phòng: {formatMoney(total)}</p><p>Phụ thu: 0đ (trong số khách tiêu chuẩn)</p><strong>Tổng cộng: {formatMoney(total)}</strong></div>
            <div className="policy-placeholder">Tỷ lệ cọc: [ĐIỀN SAU: 50% hoặc 100%]<br />Tiền cọc: chờ cấu hình tỷ lệ<br />Thiết lập sản phẩm · không phải lỗi của khách.</div>
            <p className="summary-footnote">Giá và dữ liệu đặt phòng minh họa.</p>
          </aside>
          <p className="guest-caption">{guest?.name} · {guest?.phone}<br />{guest?.email} · Thông tin minh họa</p>
        </aside>
      </div>

      {isRedirecting && <div className="dialog-backdrop redirect-backdrop"><section className="small-dialog redirect-dialog" role="status"><span className="loading-spinner"/><h2>Đang chuyển đến VNPAY…</h2><p>Vui lòng chờ trong giây lát. Không đóng trang khi chuyển đến cổng thanh toán.</p><small>Trạng thái chuyển hướng minh họa · Không có giao dịch thực</small></section></div>}
    </main>
  )
}
