import { useEffect, useRef, useState } from 'react'
import './RefundAccountForm.css'

const POPULAR_BANKS = [
  'ACB - Ngân hàng Á Châu',
  'Vietcombank - Ngân hàng Ngoại thương Việt Nam',
  'Techcombank - Ngân hàng Kỹ thương Việt Nam',
  'MBBank - Ngân hàng Quân Đội',
  'BIDV - Ngân hàng Đầu tư và Phát triển Việt Nam',
  'VietinBank - Ngân hàng Công Thương Việt Nam',
  'Agribank - Ngân hàng Nông nghiệp và PTNT',
  'VPBank - Ngân hàng Việt Nam Thịnh Vượng',
  'TPBank - Ngân hàng Tiên Phong',
]

export default function RefundAccountForm({
  maskedEmail = 'm•••@gmail.com',
  onSubmit,
}) {
  const [bank, setBank] = useState('ACB - Ngân hàng Á Châu')
  const [accountNumber, setAccountNumber] = useState('')
  const [accountHolder, setAccountHolder] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const accountInputRef = useRef(null)

  useEffect(() => {
    // Tự động focus vào ô nhập số tài khoản khi form hiển thị
    accountInputRef.current?.focus()
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    const newErrors = {}

    if (!bank.trim()) newErrors.bank = 'Vui lòng chọn hoặc nhập ngân hàng.'
    if (!/^[0-9]{6,20}$/.test(accountNumber.replace(/\s+/g, ''))) newErrors.accountNumber = 'Số tài khoản cần có 6–20 chữ số.'
    if (!accountHolder.trim()) newErrors.accountHolder = 'Vui lòng nhập tên chủ tài khoản.'
    if (!confirmed) newErrors.confirmed = 'Vui lòng xác nhận thông tin tài khoản.'

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setErrors({})
    if (onSubmit) {
      setSubmitting(true)
      try {
        await onSubmit({
        bank,
        accountNumber,
        accountHolder: accountHolder.toUpperCase(),
        })
      } catch (error) {
        setErrors({ submit: error.message || 'Không lưu được tài khoản. Vui lòng thử lại.' })
      } finally {
        setSubmitting(false)
      }
    }
  }

  return (
    <section className="refund-account-form-section" aria-labelledby="form-section-title">
      <h3 id="form-section-title" className="form-section-heading">Tài khoản nhận hoàn mới</h3>
      <p className="form-section-desc">
        Vui lòng cung cấp tài khoản bạn có quyền sử dụng để nhận khoản hoàn. Các trường có dấu * là bắt buộc.
      </p>
      <p className="account-update-once-note" role="note">
        Bạn chỉ có thể cập nhật tài khoản nhận hoàn một lần. Vui lòng kiểm tra kỹ thông tin trước khi gửi.
      </p>

      <form className="refund-form" onSubmit={handleSubmit} noValidate>
        <div className={`form-group ${errors.bank ? 'has-error' : ''}`}>
          <label htmlFor="refund-bank" className="form-label">
            Ngân hàng <span className="required-star">*</span>
          </label>
          <div className="input-with-select">
            <select
              id="refund-bank"
              className="form-control form-select"
              value={bank}
              onChange={(e) => setBank(e.target.value)}
            >
              {POPULAR_BANKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          {errors.bank && <span className="form-error-msg">{errors.bank}</span>}
        </div>

        <div className={`form-group ${errors.accountNumber ? 'has-error' : ''}`}>
          <label htmlFor="refund-acc-num" className="form-label">
            Số tài khoản <span className="required-star">*</span>
          </label>
          <input
            ref={accountInputRef}
            id="refund-acc-num"
            type="text"
            className="form-control"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="1234567890"
          />
          {errors.accountNumber && <span className="form-error-msg">{errors.accountNumber}</span>}
        </div>

        <div className={`form-group ${errors.accountHolder ? 'has-error' : ''}`}>
          <label htmlFor="refund-acc-holder" className="form-label">
            Tên chủ tài khoản <span className="required-star">*</span>
          </label>
          <input
            id="refund-acc-holder"
            type="text"
            className="form-control"
            value={accountHolder}
            onChange={(e) => setAccountHolder(e.target.value.toUpperCase())}
            placeholder="NGUYEN MINH AN"
          />
          {errors.accountHolder && <span className="form-error-msg">{errors.accountHolder}</span>}
        </div>

        <p className="form-helper-note">
          Nhập số tài khoản, không dùng số thẻ. Tên chủ tài khoản cần khớp thông tin tại ngân hàng.
        </p>

        <div className="form-email-box">
          <p className="email-box-title">
            Email xác nhận tiếp nhận sẽ gửi đến <strong>{maskedEmail}</strong>
          </p>
          <p className="email-box-desc">
            Đây là email đã dùng đặt phòng, không thay đổi trong luồng này. Knock sẽ gửi email sau khi bạn gửi thông tin tài khoản mới.
          </p>
        </div>

        <label className="checkbox-confirm-label">
          <input
            type="checkbox"
            className="checkbox-custom"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          <span className="checkbox-text">
            Tôi xác nhận thông tin trên là chính xác và tôi có quyền sử dụng tài khoản này để nhận khoản hoàn cọc.
          </span>
        </label>
        {errors.confirmed && <span className="form-error-msg">{errors.confirmed}</span>}

        <div className="form-actions-row">
          <button type="submit" className="submit-account-btn" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi thông tin tài khoản'} <span className="btn-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
        {errors.submit && <p className="form-error-msg" role="alert">{errors.submit}</p>}

        <p className="security-footnote">
          <strong>An toàn cùng Knock:</strong> không cung cấp mật khẩu, mã OTP hoặc thông tin đăng nhập ngân hàng. Knock không yêu cầu các thông tin này để hoàn cọc.
        </p>
      </form>
    </section>
  )
}
