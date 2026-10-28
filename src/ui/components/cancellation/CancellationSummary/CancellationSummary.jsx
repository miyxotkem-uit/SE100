import { MO_TA_HOAN_COC } from '../../../../domain/chinh-sach-dat-phong.ts'
import RefundCompleteInfo from '../RefundCompleteInfo/RefundCompleteInfo.jsx'
import './CancellationSummary.css'

export default function CancellationSummary({
  status = 'update-account',
  depositPaid = 1200000,
  deduction = 0,
  refundAmount = 1200000,
  policyRule = MO_TA_HOAN_COC,
  refundDetails,
  onUpdateAccountClick,
}) {
  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'

  const getBadge = () => {
    switch (status) {
      case 'confirm-cancel':
      case 'confirm-cancellation':
        return <span className="summary-badge badge-update">• Chờ xác nhận hủy</span>
      case 'refunded':
        return <span className="summary-badge badge-refunded">• Đã hoàn cọc</span>
      case 'account-received':
        return onUpdateAccountClick ? (
          <button
            type="button"
            className="summary-badge badge-pending clickable"
            onClick={onUpdateAccountClick}
            title="Nhấp để cập nhật lại thông tin tài khoản"
          >
            • Đang kiểm tra tài khoản
          </button>
        ) : (
          <span className="summary-badge badge-pending">• Đang kiểm tra tài khoản</span>
        )
      case 'update-account':
      default:
        return onUpdateAccountClick ? (
          <button
            type="button"
            className="summary-badge badge-update clickable"
            onClick={onUpdateAccountClick}
            title="Nhấp để chuyển nhanh tới ô điền tài khoản ngân hàng"
          >
            • Cần cập nhật tài khoản
          </button>
        ) : (
          <span className="summary-badge badge-update">• Cần cập nhật tài khoản</span>
        )
    }
  }

  const isRefunded = status === 'refunded'

  return (
    <section className="cancellation-summary-card" aria-label="Khoản hoàn cọc">
      <div className="summary-card-header">
        <h3 className="summary-title">Khoản hoàn cọc của bạn</h3>
        {getBadge()}
      </div>

      <div className="summary-breakdown">
        <div className="summary-row">
          <span className="summary-label">Tiền cọc đã thanh toán</span>
          <span className="summary-val">{money(depositPaid)}</span>
        </div>
        <div className="summary-row">
          <span className="summary-label">Khấu trừ</span>
          <span className="summary-val">{money(deduction)}</span>
        </div>
      </div>

      <div className="summary-total-row">
        <span className="summary-total-label">
          {isRefunded ? 'Số tiền đã hoàn' : 'Số tiền được hoàn'}
        </span>
        <span className="summary-total-val">
          {new Intl.NumberFormat('vi-VN').format(refundAmount)} <span className="currency-unit">đ</span>
        </span>
      </div>

      <p className="summary-policy-note">{policyRule}</p>

      {isRefunded && (
        <RefundCompleteInfo
          account={refundDetails?.account || 'Vietcombank · •••• 4826'}
          note={refundDetails?.note || 'Hoàn về tài khoản đã chuyển cọc · Thông tin minh họa.'}
          estimatedDate={refundDetails?.estimatedDate || '15–19/10/2026'}
          completedAt={refundDetails?.completedAt || '09:15 · 16/10/2026 (UTC+7)'}
          transactionCode={refundDetails?.transactionCode || 'RF-261016-0084'}
        />
      )}
    </section>
  )
}
