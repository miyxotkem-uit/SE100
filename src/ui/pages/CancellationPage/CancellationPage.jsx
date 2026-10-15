/**
 * CancellationPage — Trang chính cho luồng hủy phòng & hoàn cọc.
 *
 * Render theo trạng thái (status) theo thiết kế Figma:
 *   - "confirm-cancellation" → Xác nhận hủy phòng
 *   - "update-account"        → Form cập nhật tài khoản nhận hoàn
 *   - "account-received"      → Knock đã nhận tài khoản mới, email xác nhận & timeline
 *   - "refunded"              → Tiền cọc đã được hoàn, chi tiết hoàn tất & timeline full
 *
 * Nhận `bookingCode` và `initialStatus` từ URL hoặc props.
 */

import { useState } from 'react'
import CancellationHeader from '../../components/cancellation/CancellationHeader'
import CancellationFooter from '../../components/cancellation/CancellationFooter'
import AlertBanner from '../../components/cancellation/AlertBanner'
import DemoBanner from '../../components/cancellation/DemoBanner'
import BookingInfoCard from '../../components/cancellation/BookingInfoCard'
import CancellationSummary from '../../components/cancellation/CancellationSummary'
import ConfirmCancelForm from '../../components/cancellation/ConfirmCancelForm'
import RefundAccountForm from '../../components/cancellation/RefundAccountForm'
import ReceivedAccountInfo from '../../components/cancellation/ReceivedAccountInfo'
import RefundTimeline from '../../components/cancellation/RefundTimeline'
import { getCancellationData } from '../../mock/cancellations'
import './CancellationPage.css'

function readSavedAccountUpdate(bookingCode) {
  try {
    const saved = window.localStorage.getItem(`knock-refund-account:${bookingCode}`)
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

function saveAccountUpdate(bookingCode, accountInfo) {
  try {
    window.localStorage.setItem(`knock-refund-account:${bookingCode}`, JSON.stringify(accountInfo))
  } catch {
    // Keep the current page flow usable when browser storage is unavailable.
  }
}

const TITLES = {
  'confirm-cancel': {
    h1: 'Xác nhận hủy đặt phòng.',
    sub: 'Kiểm tra thông tin đặt phòng và điều kiện hoàn cọc. Sau khi xác nhận, bạn sẽ chuyển sang bước cập nhật tài khoản nhận tiền hoàn.',
  },
  'confirm-cancellation': {
    h1: 'Xác nhận hủy đặt phòng.',
    sub: 'Kiểm tra thông tin đặt phòng và điều kiện hoàn cọc. Sau khi xác nhận, bạn sẽ chuyển sang bước cập nhật tài khoản nhận tiền hoàn.',
  },
  'update-account': {
    h1: 'Cập nhật tài khoản nhận hoàn.',
    sub: 'Đặt phòng đã hủy. Bạn chỉ cần bổ sung tài khoản để Knock tiếp tục xử lý khoản hoàn.',
  },
  'account-received': {
    h1: 'Knock đã nhận tài khoản mới.',
    sub: 'Thông tin đã được lưu. Bạn có thể mở lại link này để theo dõi khoản hoàn cọc.',
  },
  'refunded': {
    h1: 'Tiền cọc đã được hoàn.',
    sub: 'Khoản hoàn đã hoàn tất. Cảm ơn bạn đã dành một khoảng nghỉ cho Knock.',
  },
}

export default function CancellationPage({
  bookingCode = 'KN-261024-084',
  initialStatus,
  onBackToHome,
  onContactClick,
}) {
  const data = getCancellationData(bookingCode)
  const savedAccountUpdate = readSavedAccountUpdate(data.bookingCode)
  const isConfirm = initialStatus === 'confirm-cancellation' || initialStatus === 'confirm-cancel'
  const startStatus = initialStatus === 'refunded'
    ? 'refunded'
    : savedAccountUpdate
      ? 'account-received'
      : initialStatus
        ? (isConfirm ? 'confirm-cancel' : initialStatus)
        : (data.initialStatus || 'confirm-cancel')

  const [status, setStatus] = useState(startStatus)
  const [accountInfo, setAccountInfo] = useState(savedAccountUpdate || data.accountInfo)
  const [cancellationReason, setCancellationReason] = useState('')
  const cancellationPending = status === 'confirm-cancel' || status === 'confirm-cancellation'

  const currentTitle = TITLES[status] || TITLES['confirm-cancel']

  function handleAccountSubmit(formData) {
    const rawNumber = formData.accountNumber.replace(/\s+/g, '')
    const last4 = rawNumber.slice(-4) || '7890'
    const now = new Date()
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} · ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()} (UTC+7)`

    const updatedAccountInfo = {
      bank: formData.bank,
      maskedAccountNumber: `•••• ${last4}`,
      accountHolder: formData.accountHolder,
      receivedAt: timeStr,
      previousAccountNote: `Thông tin minh họa · Tài khoản mới thay thế tài khoản cũ.`,
    }
    setAccountInfo(updatedAccountInfo)
    saveAccountUpdate(data.bookingCode, updatedAccountInfo)

    // Sau khi gửi form thành công -> chuyển sang Màn 2 (Knock đã nhận tài khoản mới)
    setStatus('account-received')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleCancellationConfirm(reason) {
    setCancellationReason(reason)
    setStatus('update-account')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => {
      const inputEl = document.getElementById('refund-acc-num') || document.getElementById('refund-bank')
      if (inputEl) {
        inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
        inputEl.focus()
      }
    }, 120)
  }

  function handleFocusForm() {
    setStatus('update-account')
    setTimeout(() => {
      const inputEl = document.getElementById('refund-acc-num') || document.getElementById('refund-bank')
      if (inputEl) {
        inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
        inputEl.focus()
      }
    }, 60)
  }

  return (
    <div className="cancellation-page-shell">
      <CancellationHeader
        onHomeClick={onBackToHome}
        onContactClick={onContactClick}
      />

      <main className="cancellation-main-wrap">
        <DemoBanner />

        <header className="cancellation-intro">
          <p className="cancellation-eyebrow">THÔNG TIN HỦY & HOÀN CỌC</p>
          <h1 className="cancellation-heading">{currentTitle.h1}</h1>
          <p className="cancellation-subcopy">{currentTitle.sub}</p>
        </header>

        <AlertBanner status={status} />

        <div className="cancellation-grid-layout">
          {/* Cột trái: Thông tin ghi nhận, tóm tắt hoàn cọc, form hoặc timeline */}
          <div className="cancellation-left-col">
            <section className="recorded-info-section" aria-label="Thông tin đã ghi nhận">
              <h3 className="recorded-section-title">Thông tin đã ghi nhận</h3>
              <div className="recorded-info-grid">
                <div className="recorded-info-row">
                  <span className="recorded-label">Mã đặt phòng / mã phòng</span>
                  <span className="recorded-val">{data.bookingCode} / {data.roomCode}</span>
                </div>
                <div className="recorded-info-row">
                  <span className="recorded-label">{cancellationPending ? 'Trạng thái yêu cầu' : 'Thời gian hủy'}</span>
                  <span className="recorded-val">{cancellationPending ? 'Chờ bạn xác nhận' : data.cancelTime}</span>
                </div>
                <div className="recorded-info-row">
                  <span className="recorded-label">Trạng thái đặt phòng</span>
                  <span className="recorded-val status-cancelled-text">
                    {cancellationPending ? 'Chờ xác nhận hủy' : 'Đã hủy · Không thể khôi phục'}
                  </span>
                </div>
                {!cancellationPending && cancellationReason && (
                  <div className="recorded-info-row">
                    <span className="recorded-label">Lý do hủy</span>
                    <span className="recorded-val">{cancellationReason}</span>
                  </div>
                )}
              </div>
            </section>

            <CancellationSummary
              status={status}
              depositPaid={data.depositPaid}
              deduction={data.deduction}
              refundAmount={data.refundAmount}
              policyRule={data.policyRule}
              refundDetails={data.refundDetails}
              onUpdateAccountClick={status === 'update-account' ? handleFocusForm : undefined}
            />

            {cancellationPending && (
              <ConfirmCancelForm
                policyDeadline="14:00 · 17/10/2026"
                refundPercent="100%"
                refundAmount={data.refundAmount}
                onConfirmCancel={handleCancellationConfirm}
                onKeepBooking={onBackToHome}
              />
            )}

            {status === 'update-account' && (
              <RefundAccountForm
                maskedEmail={data.maskedEmail}
                onSubmit={handleAccountSubmit}
              />
            )}

            {status === 'account-received' && (
              <>
                <ReceivedAccountInfo
                  bank={accountInfo.bank}
                  maskedAccountNumber={accountInfo.maskedAccountNumber}
                  accountHolder={accountInfo.accountHolder}
                  receivedAt={accountInfo.receivedAt}
                  previousAccountNote={accountInfo.previousAccountNote}
                  maskedEmail={data.maskedEmail}
                  bookingCode={data.bookingCode}
                  refundAmount={data.refundAmount}
                />
                <RefundTimeline
                  status={status}
                  refundAmount={data.refundAmount}
                  receivedTimestamp={accountInfo.receivedAt}
                />
              </>
            )}

            {status === 'refunded' && (
              <RefundTimeline
                status={status}
                refundAmount={data.refundAmount}
              />
            )}

            {/* Khối liên hệ hỗ trợ cuối cột trái */}
            <section className="cancellation-support-block" aria-label="Hỗ trợ liên hệ">
              <h4 className="support-heading">Knock vẫn ở đây nếu bạn cần.</h4>
              <p className="support-desc">
                Trả lời email xác nhận đặt phòng để liên hệ Knock. Nhắc mã <strong>{data.bookingCode}</strong> để được hỗ trợ về khoản hoàn cọc.
              </p>
            </section>
          </div>

          {/* Cột phải: Card chi tiết phòng đặt */}
          <div className="cancellation-right-col">
            <BookingInfoCard
              bookingCode={data.bookingCode}
              roomCode={data.roomCode}
              roomName={data.roomName}
              roomImage={data.roomImage}
              guests={data.guests}
              nights={data.nights}
              checkInDate={data.checkInDate}
              checkInTime={data.checkInTime}
              checkOutDate={data.checkOutDate}
              checkOutTime={data.checkOutTime}
              totalStay={data.totalStay}
              depositPaid={data.depositPaid}
              cancellationPending={cancellationPending}
            />
          </div>
        </div>
      </main>

      <CancellationFooter bookingCode={data.bookingCode} />
    </div>
  )
}
