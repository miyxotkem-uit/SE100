import { useState } from 'react'
import './ConfirmCancelForm.css'

export default function ConfirmCancelForm({
  onConfirmCancel,
  onKeepBooking,
  policyDeadline = '14:00 · 17/10/2026',
  refundPercent = '100%',
  refundAmount = 1200000,
}) {
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')

  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'

  function handleSubmit(e) {
    e.preventDefault()
    if (!agreed) {
      setError('Vui lòng đánh dấu xác nhận đã đọc chính sách và điều kiện hoàn cọc.')
      return
    }
    setError('')
    if (onConfirmCancel) {
      onConfirmCancel()
    }
  }

  return (
    <section className="confirm-cancel-section" aria-labelledby="cancel-policy-title">
      <h3 id="cancel-policy-title" className="confirm-cancel-heading">
        Chính sách &amp; Điều kiện hoàn cọc
      </h3>
      <p className="confirm-cancel-desc">
        Vui lòng đọc kỹ các điều kiện hoàn cọc dưới đây trước khi tiến hành hủy đặt phòng.
      </p>

      <form className="confirm-cancel-form" onSubmit={handleSubmit} noValidate>
        <div className="cancel-policy-box">
          <div className="policy-rule-item highlight-rule">
            <span className="rule-bullet">•</span>
            <div>
              <strong>Áp dụng cho đơn này:</strong> Hủy trước <strong>{policyDeadline}</strong> được hoàn <strong>{refundPercent}</strong> tiền cọc ({money(refundAmount)}).
            </div>
          </div>
          <div className="policy-rule-item">
            <span className="rule-bullet">•</span>
            <div>
              Hủy sau {policyDeadline}: Tiền cọc không được hoàn lại theo quy định của Knock Homestay.
            </div>
          </div>
          <div className="policy-rule-item">
            <span className="rule-bullet">•</span>
            <div>
              Sau khi xác nhận hủy, bạn sẽ được chuyển tới bước <strong>Cập nhật tài khoản nhận hoàn</strong> để Knock chuyển khoản khoản tiền cọc.
            </div>
          </div>
          <div className="policy-rule-item warning-rule">
            <span className="rule-bullet">⚠</span>
            <div>
              <strong>Lưu ý:</strong> Thao tác hủy đặt phòng là <em>không thể khôi phục</em>. Lịch phòng sẽ mở lại cho khách khác ngay lập tức.
            </div>
          </div>
        </div>

        <label className={`checkbox-confirm-label ${error ? 'checkbox-has-error' : ''}`}>
          <input
            type="checkbox"
            className="checkbox-custom"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked)
              if (e.target.checked) setError('')
            }}
          />
          <span className="checkbox-text">
            Tôi xác nhận đã đọc chính sách và điều kiện hoàn cọc của Knock.
          </span>
        </label>
        {error && <span className="form-error-msg">{error}</span>}

        <div className="cancel-actions-row">
          <button
            type="submit"
            className={`confirm-cancel-btn ${!agreed ? 'is-disabled' : ''}`}
            disabled={!agreed}
          >
            Xác nhận hủy đặt phòng <span className="btn-arrow" aria-hidden="true">↗</span>
          </button>
          {onKeepBooking && (
            <button type="button" className="keep-booking-btn" onClick={onKeepBooking}>
              Giữ lại phòng (Không hủy)
            </button>
          )}
        </div>

        <p className="security-footnote">
          Cần hỗ trợ thêm trước khi quyết định? Trả lời email đặt phòng để trao đổi trực tiếp với nhân viên Knock.
        </p>
      </form>
    </section>
  )
}
