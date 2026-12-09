import { useEffect, useState } from 'react'
import { guestBookingClient } from '../guest-booking-client.js'
import { BOOKING_LOOKUP_HASH, saveBookingLookup } from '../booking-lookup-session.js'
import { readRoomReplica } from '../room-replica-client.js'
import './BookingLookupPage.css'

const statuses = {
  cho_thanh_toan: 'Chờ thanh toán',
  cho_duyet_coc: 'Chờ duyệt cọc',
  da_dat: 'Đã xác nhận',
  da_nhan_phong: 'Đang lưu trú',
  da_tra_phong: 'Đã trả phòng',
  da_huy: 'Đã hủy',
  no_show: 'Không đến',
  da_hoan_tac: 'Đã hoàn tác',
}
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

// #221: khoản hoàn chỉ báo hoàn tất khi quản lý đã ghi mã giao dịch.
function refundText(booking) {
  if (booking.refund_status === 'da_hoan_tien' || booking.refund_status === 'refunded') {
    const at = booking.refund_completed_at
      ? new Date(booking.refund_completed_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : ''
    return `Đã hoàn tất${at ? ` lúc ${at}` : ''}${booking.refund_transaction_code ? ` · Mã giao dịch ${booking.refund_transaction_code}` : ''}`
  }
  if (['da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan'].includes(booking.refund_status)) return 'Đã tiếp nhận tài khoản, chờ chuyển hoàn'
  return 'Chờ khách gửi tài khoản nhận hoàn'
}

function displayDate(value) {
  return typeof value === 'string' ? value.split('-').reverse().join('/') : '—'
}

export default function BookingLookupPage({ initialCredentials }) {
  const [code, setCode] = useState(initialCredentials?.code ?? '')
  const [phone, setPhone] = useState(initialCredentials?.phone ?? '')
  const [request, setRequest] = useState(() => initialCredentials?.code && initialCredentials?.phone
    ? initialCredentials : null)
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(Boolean(request))
  const [error, setError] = useState('')
  const [rooms, setRooms] = useState(null)

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    guestBookingClient.rpc('get_booking_for_guest', {
      p_booking_code: request.code,
      p_guest_phone: request.phone,
    }, controller.signal).then((rows) => {
      if (controller.signal.aborted) return
      if (!Array.isArray(rows) || rows.length > 1) throw new Error('Invalid booking lookup response')
      setBooking(rows[0] ?? null)
      if (window.location.hash === BOOKING_LOOKUP_HASH) saveBookingLookup(rows.length ? request : null)
      if (!rows.length) setError('Không tìm thấy đơn')
    }).catch(() => {
      if (!controller.signal.aborted) setError('Không tải được thông tin đơn. Vui lòng thử lại.')
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [request])

  const hasBooking = booking !== null
  useEffect(() => {
    if (!hasBooking || rooms !== null) return
    let active = true
    readRoomReplica({ select: 'id,name' }).then((rows) => {
      if (active) setRooms(new Map(rows.map(({ id, name }) => [id, name])))
    }).catch(() => { if (active) setRooms(new Map()) })
    return () => { active = false }
  }, [hasBooking, rooms])

  function lookup(credentials) {
    saveBookingLookup(null)
    setBooking(null)
    setError('')
    setLoading(true)
    setRequest({ ...credentials })
  }

  const roomIds = booking?.room_ids?.length ? booking.room_ids : [booking?.room_id].filter(Boolean)
  return (
    <main className="booking-lookup">
      <a href="#home">← Về trang chủ</a>
      <h1>Tra cứu đơn</h1>
      <form onSubmit={(event) => {
        event.preventDefault()
        lookup({ code: code.trim(), phone: phone.replace(/\s+/g, '') })
      }}>
        <label>Mã đơn<input value={code} onChange={(event) => setCode(event.target.value)} required /></label>
        <label>Số điện thoại<input type="tel" autoComplete="tel" value={phone}
          onChange={(event) => setPhone(event.target.value)} required /></label>
        <button className="primary-button" type="submit" disabled={loading || !code.trim() || !phone.trim()}>Tra cứu</button>
      </form>
      {loading && <p role="status">Đang tải thông tin đơn…</p>}
      {error && <p role="alert">{error}</p>}
      {booking && (
        <section aria-labelledby="booking-lookup-details">
          <h2 id="booking-lookup-details">Chi tiết đơn {booking.booking_code}</h2>
          <dl>
            <dt>Trạng thái</dt><dd>{statuses[booking.status] ?? 'Chưa xác định'}</dd>
            <dt>Nhận phòng</dt><dd>{displayDate(booking.check_in)}</dd>
            <dt>Trả phòng</dt><dd>{displayDate(booking.check_out)}</dd>
            <dt>Phòng</dt><dd>{roomIds.map((id) => rooms?.get(id) || id).join(', ') || '—'}</dd>
            <dt>Tổng tiền</dt><dd>{money.format(booking.total_price ?? 0)}</dd>
            <dt>Tiền cọc đã xác minh</dt><dd>{money.format(booking.deposit_paid ?? 0)}</dd>
            <dt>Biên nhận</dt><dd>{booking.has_receipt ? 'Đã gửi biên nhận' : 'Chưa gửi biên nhận'}
              {booking.status === 'cho_duyet_coc' && ' · Chờ đối chiếu'}</dd>
            {Number(booking.refund_amount) > 0 && <>
              <dt>Tiền hoàn</dt><dd>{money.format(Number(booking.refund_amount))}</dd>
              <dt>Hoàn tiền</dt><dd>{refundText(booking)}</dd>
            </>}
          </dl>
          <button className="secondary-button" type="button" onClick={() => lookup(request)}>Tải lại thông tin</button>
        </section>
      )}
    </main>
  )
}
