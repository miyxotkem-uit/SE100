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

import { useEffect, useState } from 'react'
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
import { duocPhepHuy, tiLeHoanCoc, MO_TA_HOAN_COC } from '../../../domain/chinh-sach-dat-phong.ts'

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
  'cancelled-no-refund': {
    h1: 'Đơn đã kết thúc.',
    sub: 'Không có khoản hoàn cọc cần xử lý cho đơn này.',
  },
}

export default function CancellationPage({
  bookingCode = 'KN-261024-084',
  initialStatus,
  onBackToHome,
  onContactClick,
}) {
  const [data, setData] = useState(() => getCancellationData(bookingCode))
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
  const [cancelError, setCancelError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const cancellationPending = status === 'confirm-cancel' || status === 'confirm-cancellation'
  const cancellationAllowed = data.checkIn && duocPhepHuy(data.bookingStatus, data.checkIn, new Date())

  useEffect(() => {
    if (!bookingCode) return

    fetch(`https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/bookings?booking_code=eq.${bookingCode}&select=*`, {
      headers: {
        apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
        Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
      }
    })
      .then((res) => res.json())
      .then((records) => {
        if (!Array.isArray(records) || records.length === 0) return
        const b = records[0]
        const depositPaid = Number(b.deposit_paid ?? 0)

        const tiLe = b.status === 'cho_thanh_toan' ? 0 : tiLeHoanCoc(b.check_in, new Date())
        const ended = ['da_huy', 'no_show'].includes(b.status)
        const refundAmount = ended ? Number(b.refund_amount ?? 0) : Math.round(depositPaid * tiLe / 100)
        const deduction = ended ? Number(b.refund_deduction ?? 0) : depositPaid - refundAmount

        const rawIds = Array.isArray(b.room_ids) && b.room_ids.length > 0 ? b.room_ids : [b.room_id].filter(Boolean)
        const formatRoomCode = (id) => (id.startsWith('nook') ? `NK-0${id.slice(4)}` : String(id).toUpperCase())
        const formatRoomName = (id) => (id.startsWith('nook') ? `Nook ${id.slice(4)}` : id)

        const roomCodes = rawIds.map(formatRoomCode).join(', ')
        const roomNames = rawIds.map(formatRoomName).join(' + ')
        const displayRoomName = rawIds.length > 1 ? `Combo ${rawIds.length} phòng: ${roomNames}` : (formatRoomName(rawIds[0] || 'nook1'))

        setData((prev) => ({
          ...prev,
          bookingCode: b.booking_code,
          bookingStatus: b.status,
          checkIn: b.check_in,
          policyRule: MO_TA_HOAN_COC,
          refundPercent: `${tiLe}%`,
          roomCode: roomCodes || prev.roomCode,
          roomName: displayRoomName || prev.roomName,
          guests: `${b.guests_count || 2} khách`,
          nights: b.nights || 1,
          checkInDate: b.check_in || prev.checkInDate,
          checkOutDate: b.check_out || prev.checkOutDate,
          totalStay: Number(b.total_price || prev.totalStay),
          depositPaid,
          deduction,
          refundAmount,
          accountInfo: b.refund_bank ? {
            bank: b.refund_bank,
            maskedAccountNumber: `•••• ${String(b.refund_account_number || '').slice(-4)}`,
            accountHolder: b.refund_account_holder,
            receivedAt: b.refund_received_at || 'Đã tiếp nhận',
            previousAccountNote: 'Tài khoản đã ghi nhận trên hệ thống'
          } : prev.accountInfo
        }))

        if (b.refund_status === 'da_hoan_tien' || b.refund_status === 'refunded') {
          setStatus('refunded')
        } else if (b.refund_bank && b.refund_account_number) {
          setStatus('account-received')
        } else if (b.status === 'no_show' || (b.status === 'da_huy' && refundAmount <= 0)) {
          setStatus('cancelled-no-refund')
        } else if (b.status === 'da_huy') {
          setStatus('update-account')
        }
      })
      .catch((err) => console.warn('Không tải được đơn hủy từ Supabase:', err))
  }, [bookingCode])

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

    fetch(`https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/bookings?booking_code=eq.${data.bookingCode}`, {
      method: 'PATCH',
      headers: {
        apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
        Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        refund_bank: formData.bank,
        refund_account_number: rawNumber,
        refund_account_holder: formData.accountHolder.toUpperCase(),
        refund_status: 'da_tiep_nhan_tai_khoan',
        refund_received_at: new Date().toISOString()
      })
    }).catch((err) => console.warn('Lỗi lưu tài khoản nhận cọc:', err))

    // Sau khi gửi form thành công -> chuyển sang Màn 2 (Knock đã nhận tài khoản mới)
    setStatus('account-received')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleCancellationConfirm(reason) {
    if (cancelling) return
    setCancelling(true)
    setCancelError('')
    try {
      const url = `https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/bookings?booking_code=eq.${encodeURIComponent(data.bookingCode)}`
      const read = await fetch(`${url}&select=*`, {
        headers: {
          apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
          Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
        }
      })
      if (!read.ok) throw new Error('Không đọc được đơn đặt phòng. Vui lòng thử lại.')
      const [booking] = await read.json()
      const now = new Date()
      if (!booking || !duocPhepHuy(booking.status, booking.check_in, now)) {
        throw new Error('Đơn không đủ điều kiện hủy. Chỉ được hủy trước 14:00 ngày nhận và khi chưa nhận phòng.')
      }
      const paid = Number(booking.deposit_paid ?? 0)
      const rate = booking.status === 'cho_thanh_toan' ? 0 : tiLeHoanCoc(booking.check_in, now)
      const refund = Math.round(paid * rate / 100)
      const response = await fetch(`${url}&status=eq.${booking.status}`, {
        method: 'PATCH',
        headers: {
          apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
          Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify({
          status: 'da_huy',
          cancelled_at: new Date().toISOString(),
          cancellation_reason: reason,
          refund_amount: refund,
          refund_deduction: paid - refund,
          refund_status: refund > 0 ? 'cho_cap_nhat_tai_khoan' : 'khong_hoan'
        })
      })
      if (!response.ok) throw new Error('Không hủy được đơn. Vui lòng tải lại và kiểm tra trạng thái.')
      const [saved] = await response.json()
      if (!saved) throw new Error('Đơn vừa đổi trạng thái. Vui lòng tải lại.')
      const finalRefund = Number(saved.refund_amount ?? refund)
      setData(prev => ({ ...prev, bookingStatus: 'da_huy', refundAmount: finalRefund, deduction: Number(saved.refund_deduction ?? paid - finalRefund), cancelTime: now.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) }))
      setCancellationReason(reason)
      setStatus(finalRefund > 0 ? 'update-account' : 'cancelled-no-refund')
    } catch (err) {
      setCancelError(err.message)
      return
    } finally {
      setCancelling(false)
    }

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
        {cancelError && <p role="alert">{cancelError}</p>}
        {cancelling && <p role="status">Đang xác nhận hủy…</p>}
        {status === 'cancelled-no-refund' && <p>Đơn đã kết thúc. Không có khoản hoàn cọc cần cung cấp tài khoản.</p>}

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

            {cancellationPending && !cancellationAllowed && <p>Chỉ được hủy trước 14:00 ngày nhận và khi chưa nhận phòng. Vui lòng kiểm tra trạng thái đơn.</p>}
            {cancellationPending && cancellationAllowed && (
              <ConfirmCancelForm
                policyDeadline={`14:00 ngày nhận ${data.checkIn || data.checkInDate}`}
                refundPercent={data.refundPercent || 'Theo thời điểm xác nhận'}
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
