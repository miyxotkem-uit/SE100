import { MO_TA_HOAN_COC } from '../../../../domain/chinh-sach-dat-phong.ts'
import RefundCompleteInfo from '../RefundCompleteInfo/RefundCompleteInfo.jsx'
import './CancellationSummary.css'

export default function CancellationSummary({
  status = 'update-account',
  isUndo = false,
  depositPaid,
  additionalPaid = 0,
  deduction,
  deductionReason,
  refundAmount,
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
        return <span className="summary-badge badge-refunded">• {isUndo ? 'Đã hoàn tiền' : 'Đã hoàn cọc'}</span>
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
      case 'cancelled-no-refund':
        if (isUndo) return null
        return <span className="summary-badge">• Không hoàn cọc</span>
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
    <section className="cancellation-summary-card" aria-label={isUndo ? 'Khoản hoàn tiền' : 'Khoản hoàn cọc'}>
      <div className="summary-card-header">
        <h3 className="summary-title">{isUndo ? 'Khoản hoàn tiền của bạn' : 'Khoản hoàn cọc của bạn'}</h3>
        {getBadge()}
      </div>

      <div className="summary-breakdown">
        <div className="summary-row">
          <span className="summary-label">{isUndo ? 'Tiền đã thanh toán khi đặt' : 'Tiền cọc đã thanh toán'}</span>
          <span className="summary-val">{money(depositPaid)}</span>
        </div>
        {isUndo && additionalPaid > 0 && (
          <div className="summary-row">
            <span className="summary-label">Tiền thu thêm lúc trả phòng</span>
            <span className="summary-val">{money(additionalPaid)}</span>
          </div>
        )}
        <div className="summary-row">
          <span className="summary-label">Khấu trừ</span>
          <span className="summary-val">{money(deduction)}</span>
        </div>
        {isUndo && deduction > 0 && deductionReason && (
          <div className="summary-row summary-deduction-reason">
            <span className="summary-label">Lý do khấu trừ</span>
            <span className="summary-val">{deductionReason}</span>
          </div>
        )}
      </div>

      <div className="summary-total-row">
        <span className="summary-total-label">
          {isRefunded ? 'Số tiền đã hoàn' : 'Số tiền được hoàn'}
        </span>
        <span className="summary-total-val">
          {new Intl.NumberFormat('vi-VN').format(refundAmount)} <span className="currency-unit">đ</span>
        </span>
      </div>

      {!isUndo && <p className="summary-policy-note">{policyRule}</p>}

      {isRefunded && (
        <RefundCompleteInfo
          account={refundDetails?.account}
          completedAt={refundDetails?.completedAt}
          transactionCode={refundDetails?.transactionCode}
        />
      )}
    </section>
  )
}
