import './ReceivedAccountInfo.css'

export default function ReceivedAccountInfo({
  bank = 'ACB · Ngân hàng Á Châu',
  maskedAccountNumber = '•••• 7890',
  accountHolder = 'NGUYEN MINH AN',
  receivedAt = '11:05 · 14/10/2026 (UTC+7)',
  previousAccountNote = 'Thông tin minh họa · Tài khoản mới thay thế Vietcombank · •••• 4826.',
  maskedEmail = 'm•••@gmail.com',
  bookingCode = 'KN-261024-084',
  refundAmount = 1200000,
  onEditAccount,
}) {
  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'

  return (
    <div className="received-account-wrapper">
      <section className="received-account-card" aria-label="Tài khoản mới đã tiếp nhận">
        <div className="received-card-header">
          <h3 className="received-card-title">Tài khoản mới đã tiếp nhận</h3>
          {onEditAccount && (
            <button
              type="button"
              className="edit-account-btn"
              onClick={onEditAccount}
            >
              Cập nhật lại tài khoản ↗
            </button>
          )}
        </div>

        <div className="received-grid">
          <div className="received-row">
            <span className="received-label">Ngân hàng</span>
            <span className="received-val">{bank}</span>
          </div>
          <div className="received-row">
            <span className="received-label">Số tài khoản</span>
            <span className="received-val">{maskedAccountNumber}</span>
          </div>
          <div className="received-row">
            <span className="received-label">Tên chủ tài khoản</span>
            <span className="received-val">{accountHolder}</span>
          </div>
          <div className="received-row">
            <span className="received-label">Tiếp nhận lúc</span>
            <span className="received-val">{receivedAt}</span>
          </div>
        </div>

        <p className="received-note">{previousAccountNote}</p>
      </section>

      <section className="email-sent-section" aria-label="Email xác nhận tiếp nhận">
        <h4 className="email-sent-heading">Email xác nhận đã được gửi</h4>
        <p className="email-sent-sub">
          Gửi tới <strong>{maskedEmail}</strong> · Email đã dùng đặt phòng
        </p>

        <div className="email-preview-box">
          <strong className="email-preview-subject">
            Knock đã tiếp nhận tài khoản hoàn cọc · {bookingCode}
          </strong>
          <p className="email-preview-body">
            Knock đã nhận tài khoản {bank.split('·')[0].trim()} • {maskedAccountNumber} để xử lý khoản hoàn {money(refundAmount)}. Thông tin đang được kiểm tra; email này xác nhận tiếp nhận, không xác nhận đã chuyển tiền.
          </p>
        </div>

        <p className="email-help-text">
          Nếu chưa thấy email, hãy kiểm tra mục Spam / Thư rác. Nếu vẫn không nhận được, liên hệ Knock và nhắc mã {bookingCode}.
        </p>
      </section>
    </div>
  )
}
