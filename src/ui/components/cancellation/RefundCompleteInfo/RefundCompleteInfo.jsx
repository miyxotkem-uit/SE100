import './RefundCompleteInfo.css'

export default function RefundCompleteInfo({
  account,
  completedAt,
  transactionCode,
}) {
  return (
    <div className="refund-complete-info">
      <hr className="complete-divider" />

      <div className="complete-row">
        <span className="complete-label">Tài khoản nhận hoàn</span>
        <span className="complete-value">{account || '—'}</span>
      </div>

      <div className="complete-row">
        <span className="complete-label">Hoàn tất lúc</span>
        <span className="complete-value">{completedAt || '—'}</span>
      </div>

      <div className="complete-row">
        <span className="complete-label">Mã giao dịch hoàn tiền</span>
        <strong className="complete-value transaction-code">{transactionCode || '—'}</strong>
      </div>
    </div>
  )
}
