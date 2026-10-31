import { useState } from 'react'
import './ConfirmCancelForm.css'

export default function ConfirmCancelForm({
  onConfirmCancel,
  onKeepBooking,
  policyDeadline = '14:00 ngày nhận phòng',
  refundPercent = 'theo thời điểm xác nhận',
  refundAmount = 1200000,
}) {
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [confirmationOpen, setConfirmationOpen] = useState(false)
  const [cancellationReason, setCancellationReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'

  function handleSubmit(e) {
    e.preventDefault()
    if (!agreed) {
      setError('Vui lòng đánh dấu xác nhận đã đọc chính sách và điều kiện hoàn cọc.')
      return
    }
    setError('')
    setConfirmationOpen(true)
  }

  async function handleFinalConfirmation(e) {
    e.preventDefault()
    if (submitting) return
    const reason = cancellationReason.trim()
    if (!reason) {
      setReasonError('Vui lòng nhập lý do hủy phòng.')
      return
    }

    setReasonError('')
    setSubmitting(true)
    try {
      if (onConfirmCancel) await onConfirmCancel(reason)
      setConfirmationOpen(false)
    } catch (error) {
      setReasonError(error.message || 'Không hủy được đơn. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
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
              <strong>Áp dụng cho đơn này:</strong> Khoản hoàn dự kiến khi xác nhận trước <strong>{policyDeadline}</strong>: <strong>{refundPercent}</strong> tiền cọc ({money(refundAmount)}).
            </div>
          </div>
          <div className="policy-rule-item">
            <span className="rule-bullet">•</span>
            <div>
              Trên 72 giờ hoàn 100%; từ 24 đến 72 giờ hoàn 50%; dưới 24 giờ và trước 14:00 ngày nhận hoàn 30%. Từ 14:00 hoặc đã nhận phòng: không được hủy, hoàn 0%.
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

      {confirmationOpen && (
        <div
          className="cancel-dialog-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmationOpen(false)
          }}
        >
          <section
            className="cancel-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-dialog-title"
            aria-describedby="cancel-dialog-description"
          >
            <p className="cancel-dialog-eyebrow">XÁC NHẬN LẦN CUỐI</p>
            <h2 id="cancel-dialog-title">Bạn có chắc chắn muốn hủy phòng?</h2>
            <p id="cancel-dialog-description" className="cancel-dialog-description">
              Yêu cầu hủy phòng sẽ không thể hoàn tác. Vui lòng cho Knock biết lý do hủy trước khi tiếp tục.
            </p>

            <form className="cancel-reason-form" onSubmit={handleFinalConfirmation} noValidate>
              <label className="cancel-reason-label" htmlFor="cancel-reason">
                Lý do hủy phòng <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="cancel-reason"
                className={`cancel-reason-input${reasonError ? ' has-error' : ''}`}
                value={cancellationReason}
                onChange={(e) => {
                  setCancellationReason(e.target.value)
                  if (reasonError && e.target.value.trim()) setReasonError('')
                }}
                placeholder="Chia sẻ ngắn gọn lý do bạn muốn hủy đặt phòng..."
                rows={4}
                maxLength={500}
                required
                autoFocus
                aria-invalid={Boolean(reasonError)}
                aria-describedby={reasonError ? 'cancel-reason-error' : undefined}
              />
              {reasonError && (
                <span id="cancel-reason-error" className="cancel-reason-error" role="alert">
                  {reasonError}
                </span>
              )}
              <div className="cancel-dialog-actions">
                <button type="button" className="cancel-dialog-back-btn" disabled={submitting} onClick={() => setConfirmationOpen(false)}>
                  Quay lại
                </button>
                <button type="submit" className="cancel-dialog-submit-btn" disabled={submitting}>
                  {submitting ? 'Đang hủy...' : 'Xác nhận hủy phòng'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
