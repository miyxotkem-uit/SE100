/**
 * CancellationPage — Trang chính cho luồng hủy phòng & hoàn cọc.
 *
 * Render theo trạng thái (status) theo thiết kế Figma:
 *   - "confirm-cancellation" → Xác nhận hủy phòng
 *   - "update-account"        → Form cập nhật tài khoản nhận hoàn
 *   - "account-received"      → Knock đã nhận tài khoản mới, email xác nhận & timeline
 *   - "refunded"              → Tiền cọc đã được hoàn, chi tiết hoàn tất & timeline full
 *
 * Nhận mã đơn từ đường dẫn hoặc props.
 */

import { useEffect, useState } from 'react'
import CancellationHeader from '../../components/cancellation/CancellationHeader'
import CancellationFooter from '../../components/cancellation/CancellationFooter'
import AlertBanner from '../../components/cancellation/AlertBanner'
import BookingInfoCard from '../../components/cancellation/BookingInfoCard'
import CancellationSummary from '../../components/cancellation/CancellationSummary'
import ConfirmCancelForm from '../../components/cancellation/ConfirmCancelForm'
import RefundAccountForm from '../../components/cancellation/RefundAccountForm'
import ReceivedAccountInfo from '../../components/cancellation/ReceivedAccountInfo'
import RefundTimeline from '../../components/cancellation/RefundTimeline'
import { readLegacyRefundMeta, submitRefundAccount, tinhHoanKhiHuy } from '../../refund-account'
import { SUPABASE_URL, SUPABASE_KEY } from '../../staff-client.js'
import { readRoomReplica } from '../../room-replica-client.js'
import './CancellationPage.css'
import { duocPhepHuy, gioNhanPhong, gioTraPhong, MO_TA_HOAN_COC } from '../../../domain/chinh-sach-dat-phong.ts'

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

function formatCancellationTimestamp(value) {
  if (!value) return value
  const timestamp = new Date(value)
  return Number.isNaN(timestamp.getTime())
    ? value
    : timestamp.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
}

export default function CancellationPage({
  bookingCode,
  onBackToHome,
  onContactClick,
}) {
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('confirm-cancel')
  const [accountInfo, setAccountInfo] = useState(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [bookingError, setBookingError] = useState('')
  const cancellationPending = status === 'confirm-cancel'
  const cancellationAllowed = data?.checkIn && duocPhepHuy(data.bookingStatus, data.checkIn, new Date())

  const bookingStatusLabel = {
    cho_thanh_toan: 'Chờ thanh toán',
    cho_duyet_coc: 'Chờ duyệt cọc',
    da_dat: 'Đã đặt',
    da_nhan_phong: 'Đã nhận phòng',
    da_tra_phong: 'Đã trả phòng',
    da_huy: 'Đã hủy',
    no_show: 'Vắng mặt',
  }[data?.bookingStatus] || '—'

  useEffect(() => {
    if (!bookingCode) {
      setBookingError('Cần mã đơn đặt phòng để tra cứu.')
      return
    }
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      setBookingError('Chưa kết nối hệ thống đặt phòng.')
      return
    }
    const controller = new AbortController()
    setData(null)
    setBookingError('')
    setAccountInfo(null)

    fetch(`${SUPABASE_URL}/rest/v1/bookings?${new URLSearchParams({ booking_code: `eq.${bookingCode}`, select: '*' })}`, {
      signal: controller.signal,
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    })
      .then((res) => {
        if (!res.ok) throw new Error('Không đọc được đơn từ hệ thống.')
        return res.json()
      })
      .then(async (records) => {
        if (!Array.isArray(records) || records.length !== 1) throw new Error('Không tìm thấy đúng một đơn đặt phòng.')
        const b = records[0]
        const legacy = readLegacyRefundMeta(b.guest_note)
        const receivedAccount = b.refund_bank || b.refund_account_number || b.refund_account_holder || b.refund_received_at
          || legacy.bank || legacy.accountNumber || legacy.accountHolder || legacy.receivedAt
        // refund_amount mặc định 0 trong CSDL nên chỉ tin số đã lưu khi đơn thật sự đã kết thúc.
        const daKetThuc = ['da_huy', 'no_show'].includes(b.status)
        const tinh = daKetThuc ? null : tinhHoanKhiHuy(b)
        const depositPaid = tinh?.depositPaid ?? Number(b.deposit_paid || 0)
        const refundAmount = daKetThuc ? Number(b.refund_amount || 0) : tinh.refundAmount
        const deduction = daKetThuc ? Number(b.refund_deduction || 0) : tinh.deduction
        const tiLe = daKetThuc ? (depositPaid > 0 ? Math.round(refundAmount * 100 / depositPaid) : 0) : tinh.tiLe

        const ids = Array.isArray(b.room_ids) && b.room_ids.length ? b.room_ids : [b.room_id].filter(Boolean)
        const rooms = ids.length ? await readRoomReplica({
          select: 'id,name,image,photos', baseUrl: SUPABASE_URL, publicKey: SUPABASE_KEY,
          fetchImpl: (url, options) => fetch(url, { ...options, signal: controller.signal }),
        }).catch(() => []) : []
        if (controller.signal.aborted) return
        const roomById = new Map(rooms.map(room => [room.id, room]))
        const mainRoom = roomById.get(b.room_id || ids[0])
        const email = b.guest_email?.match(/^([^@])[^@]*(@[^@]+)$/)
        const tien = { tongTienDon: Number(b.total_price), tienCocDaTra: depositPaid }
        const accountNumber = b.refund_account_number || legacy.accountNumber
        setData({
          bookingCode: b.booking_code,
          bookingStatus: b.status,
          checkIn: b.check_in,
          policyRule: MO_TA_HOAN_COC,
          refundPercent: `${tiLe}%`,
          roomCode: ids.join(', ') || '—',
          roomName: ids.map(id => roomById.get(id)?.name || id).join(' + ') || '—',
          roomImage: mainRoom?.photos?.[0] || mainRoom?.image,
          guests: b.guests_count,
          nights: b.nights,
          checkInDate: b.check_in,
          checkInTime: gioNhanPhong(b.deposit_percent, b.benefit, tien),
          checkOutDate: b.check_out,
          checkOutTime: gioTraPhong(b.deposit_percent, b.benefit, tien),
          totalStay: b.total_price,
          depositPaid,
          deduction,
          refundAmount,
          cancelTime: b.cancelled_at,
          maskedEmail: email ? `${email[1]}•••${email[2]}` : '',
          refundCompletedAt: b.refund_completed_at,
          refundTransactionCode: b.refund_transaction_code,
        })
        setCancellationReason(b.cancellation_reason || '')
        setAccountInfo({
          bank: b.refund_bank || legacy.bank,
          maskedAccountNumber: accountNumber ? `•••• ${String(accountNumber).slice(-4)}` : '',
          accountHolder: b.refund_account_holder || legacy.accountHolder,
          receivedAt: b.refund_received_at || legacy.receivedAt,
        })

        if (b.refund_status === 'da_hoan_tien' || b.refund_status === 'refunded') {
          setStatus('refunded')
        } else if (receivedAccount || ['da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan'].includes(b.refund_status) || ['da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan'].includes(legacy.refundStatus)) {
          setStatus('account-received')
        } else if (b.status === 'no_show' || (b.status === 'da_huy' && refundAmount <= 0)) {
          setStatus('cancelled-no-refund')
        } else if (b.status === 'da_huy') {
          setStatus('update-account')
        } else {
          setStatus('confirm-cancel')
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setBookingError(err.message || 'Không tải được đơn hủy từ hệ thống.')
      })
    return () => controller.abort()
  }, [bookingCode])

  const receivedAt = formatCancellationTimestamp(accountInfo?.receivedAt)
  const currentTitle = TITLES[status] || TITLES['confirm-cancel']

  async function handleAccountSubmit(formData) {
    const saved = await submitRefundAccount({
      ...formData,
      bookingCode: data.bookingCode,
      baseUrl: SUPABASE_URL,
      key: SUPABASE_KEY,
    })
    const updatedAccountInfo = {
      bank: saved.refund_bank,
      maskedAccountNumber: `•••• ${String(saved.refund_account_number).slice(-4)}`,
      accountHolder: saved.refund_account_holder,
      receivedAt: saved.refund_received_at,
    }
    setAccountInfo(updatedAccountInfo)
    setStatus('account-received')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleCancellationConfirm(reason) {
    const now = new Date()
    if (!duocPhepHuy(data.bookingStatus, data.checkIn, now)) {
      throw new Error('Chỉ được hủy trước 14:00 ngày nhận và khi chưa nhận phòng. Vui lòng tải lại trang.')
    }
    // Tính lại tại lúc bấm hủy để không dùng tỷ lệ đã cũ từ lúc mở trang.
    const { refundAmount, deduction } = tinhHoanKhiHuy({ status: data.bookingStatus, deposit_paid: data.depositPaid, check_in: data.checkIn }, now)
    const query = new URLSearchParams({ booking_code: `eq.${data.bookingCode}`, status: `eq.${data.bookingStatus}`, select: 'id,cancelled_at,cancellation_reason' })
    const response = await fetch(`${SUPABASE_URL}/rest/v1/bookings?${query}`, {
      method: 'PATCH',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify({
        status: 'da_huy',
        cancelled_at: now.toISOString(),
        cancellation_reason: reason,
        refund_amount: refundAmount,
        refund_deduction: deduction,
        refund_status: refundAmount > 0 ? 'cho_cap_nhat_tai_khoan' : 'khong_hoan'
      })
    })
    if (!response.ok) throw new Error('Không lưu được trạng thái hủy phòng.')
    const updated = await response.json()
    if (!Array.isArray(updated) || updated.length !== 1) throw new Error('Đơn đã thay đổi trạng thái. Vui lòng tải lại trang.')
    setData((prev) => ({ ...prev, bookingStatus: 'da_huy', refundAmount, deduction, cancelTime: updated[0].cancelled_at ?? now.toISOString() }))
    setCancellationReason(updated[0].cancellation_reason ?? reason)
    if (refundAmount <= 0) {
      setStatus('cancelled-no-refund')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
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

  if (!data) {
    return <div className="cancellation-page-shell"><CancellationHeader onHomeClick={onBackToHome} onContactClick={onContactClick} /><main className="cancellation-main-wrap"><p role={bookingError ? 'alert' : 'status'}>{bookingError || 'Đang tải thông tin đơn đặt phòng...'}</p></main></div>
  }

  return (
    <div className="cancellation-page-shell">
      <CancellationHeader
        onHomeClick={onBackToHome}
        onContactClick={onContactClick}
      />

      <main className="cancellation-main-wrap">
        <header className="cancellation-intro">
          <p className="cancellation-eyebrow">THÔNG TIN HỦY & HOÀN CỌC</p>
          <h1 className="cancellation-heading">{currentTitle.h1}</h1>
          <p className="cancellation-subcopy">{currentTitle.sub}</p>
        </header>

        <AlertBanner status={status} />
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
                  <span className="recorded-val">{cancellationPending ? (cancellationAllowed ? 'Chờ bạn xác nhận' : 'Không thể hủy') : (formatCancellationTimestamp(data.cancelTime) || '—')}</span>
                </div>
                <div className="recorded-info-row">
                  <span className="recorded-label">Trạng thái đặt phòng</span>
                  <span className="recorded-val status-cancelled-text">
                    {bookingStatusLabel}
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
              refundDetails={{
                account: [accountInfo?.bank, accountInfo?.maskedAccountNumber].filter(Boolean).join(' · '),
                completedAt: formatCancellationTimestamp(data.refundCompletedAt),
                transactionCode: data.refundTransactionCode,
              }}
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
                  receivedAt={receivedAt}
                />
                <RefundTimeline
                  status={status}
                  refundAmount={data.refundAmount}
                  receivedTimestamp={receivedAt}
                />
              </>
            )}

            {status === 'refunded' && (
              <RefundTimeline
                status={status}
                refundAmount={data.refundAmount}
                receivedTimestamp={receivedAt}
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
              bookingStatusLabel={bookingStatusLabel}
            />
          </div>
        </div>
      </main>

      <CancellationFooter />
    </div>
  )
}
