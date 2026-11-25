import './ReceivedAccountInfo.css'

export default function ReceivedAccountInfo({
  bank,
  maskedAccountNumber,
  accountHolder,
  receivedAt,
}) {
  return (
    <div className="received-account-wrapper">
      <section className="received-account-card" aria-label="Tài khoản mới đã tiếp nhận">
        <div className="received-card-header">
          <h3 className="received-card-title">Tài khoản mới đã tiếp nhận</h3>
        </div>

        <div className="received-grid">
          <div className="received-row">
            <span className="received-label">Ngân hàng</span>
            <span className="received-val">{bank || '—'}</span>
          </div>
          <div className="received-row">
            <span className="received-label">Số tài khoản</span>
            <span className="received-val">{maskedAccountNumber || '—'}</span>
          </div>
          <div className="received-row">
            <span className="received-label">Tên chủ tài khoản</span>
            <span className="received-val">{accountHolder || '—'}</span>
          </div>
          <div className="received-row">
            <span className="received-label">Tiếp nhận lúc</span>
            <span className="received-val">{receivedAt || '—'}</span>
          </div>
        </div>

        <p className="account-update-limit-note" role="status">
          Tài khoản nhận hoàn chỉ được cập nhật một lần. Thông tin đã tiếp nhận không thể chỉnh sửa.
        </p>
      </section>
    </div>
  )
}
