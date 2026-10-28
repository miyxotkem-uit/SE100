import './RefundCompleteInfo.css'

export default function RefundCompleteInfo({
  account = 'Vietcombank · •••• 4826',
  note = 'Hoàn về tài khoản đã chuyển cọc · Thông tin minh họa.',
  estimatedDate = '15–19/10/2026',
  completedAt = '09:15 · 16/10/2026 (UTC+7)',
  transactionCode = 'RF-261016-0084',
}) {
  return (
    <div className="refund-complete-info">
      <hr className="complete-divider" />

      <div className="complete-row">
        <span className="complete-label">Tài khoản nhận hoàn</span>
        <span className="complete-value">{account}</span>
      </div>
      <p className="complete-subnote">{note}</p>

      <div className="complete-row">
        <span className="complete-label">Thời gian dự kiến</span>
        <span className="complete-value">{estimatedDate}</span>
      </div>

      <div className="complete-row">
        <span className="complete-label">Hoàn tất lúc</span>
        <span className="complete-value">{completedAt}</span>
      </div>

      <div className="complete-row">
        <span className="complete-label">Mã giao dịch hoàn tiền</span>
        <strong className="complete-value transaction-code">{transactionCode}</strong>
      </div>
    </div>
  )
}
