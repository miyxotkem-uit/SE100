import { useEffect, useMemo, useRef, useState } from 'react'
import './StaffPortal.css'
import { readStaffData, signedIdentityUrl, signedStaffReceiptUrl, staffAccessToken } from '../staff-client.js'
import ReceiptLink from '../components/ReceiptLink.jsx'
import { approveTransfer, checkIn, checkOut, cancelBooking, checkoutQuote, cancellationQuote } from '../staff-operations.js'
import { reviewApi } from '../review-api.js'
import { donConChiemLich } from '../../domain/chinh-sach-dat-phong.ts'

const STAFF_NAV = [
  ['overview', 'Tổng quan', '⌂'],
  ['calendar', 'Lịch phòng', '▦'],
  ['bookings', 'Đặt phòng & nhận / trả phòng', '▤'],
  ['payments', 'Duyệt thanh toán', '◉'],
]

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
const money = (value) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`
const dateText = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : '—'
const roomsIn = (booking) => [...new Set([...(booking.room_ids || []), booking.room_id].filter(Boolean).map(String))]
const cancelled = (booking) => ['da_huy', 'huy', 'cancelled', 'canceled', 'expired'].includes(String(booking.status || '').toLowerCase())
const statusName = (status) => ({
  da_dat: 'Đã đặt',
  cho_thanh_toan: 'Chờ thanh toán',
  cho_duyet_coc: 'Chờ duyệt cọc',
  no_show: 'Vắng mặt',
  da_nhan_phong: 'Đang lưu trú',
  da_tra_phong: 'Đã trả phòng',
  da_huy: 'Đã hủy',
  huy: 'Đã hủy',
}[status] || status || 'Chưa rõ')

const activeOn = (booking, day, now) => booking.check_in <= day && booking.check_out > day
  && donConChiemLich(booking.status, booking.created_at, now)
function exportToCsvFile(filename, headers, rows) {
  const bom = '\uFEFF'
  const csvContent = bom + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function exportBookingsToExcel(data, filename = 'danh-sach-dat-phong.csv', roomName = (id) => id) {
  if (!data || !data.length) {
    window.alert('Không có dữ liệu đơn để xuất file.')
    return
  }
  const headers = ['"Mã đơn"', '"Khách hàng"', '"Số điện thoại"', '"Email"', '"Phòng"', '"Ngày nhận"', '"Ngày trả"', '"Số khách"', '"Tổng tiền (VNĐ)"', '"Trạng thái"', '"Hình thức thanh toán"', '"Thời gian đặt"']
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
  const rows = data.map((b) => [
    escapeCell(b.booking_code || b.id),
    escapeCell(b.guest_name),
    escapeCell(b.guest_phone),
    escapeCell(b.guest_email),
    escapeCell(roomsIn(b).map(roomName).join(', ')),
    escapeCell(b.check_in),
    escapeCell(b.check_out),
    escapeCell(b.guests_count || 1),
    escapeCell(b.total_price || 0),
    escapeCell(statusName(b.status)),
    escapeCell(b.payment_method || '—'),
    escapeCell(b.created_at ? new Date(b.created_at).toLocaleString('vi-VN') : ''),
  ])
  exportToCsvFile(filename, headers, rows)
}

export default function StaffPortal({ user, onLogout, preview = false }) {
  const [tab, setTab] = useState('overview')
  const [rooms, setRooms] = useState([])
  const [bookings, setBookings] = useState([])
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [bookingView, setBookingView] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [emailInvite, setEmailInvite] = useState(null)
  const [pendingReviewBooking, setPendingReviewBooking] = useState(null)
  const [issuingReviewInvite, setIssuingReviewInvite] = useState(false)
  const [reviewInviteError, setReviewInviteError] = useState('')
  const reviewInviteRequest = useRef(0)

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      if (preview) {
        setRooms([])
        setBookings([])
      } else {
        const data = await readStaffData()
        setRooms(data.rooms || [])
        setBookings(data.bookings || [])
        if (data.roomsError) setError(data.roomsError)
      }
    } catch (err) {
      setError(err.message || 'Không thể kết nối Supabase.')
      setRooms([])
      setBookings([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [preview])

  const nav = STAFF_NAV
  const title = nav.find(([key]) => key === tab)?.[1] || 'Tổng quan'
  const liveBookings = bookings.filter((booking) => !cancelled(booking))
  const arrivals = liveBookings.filter((booking) => booking.status === 'da_dat' && booking.check_in <= today())
  const departures = liveBookings.filter((booking) => booking.status === 'da_nhan_phong' && booking.check_out <= today())
  const pendingPayments = bookings.filter((booking) => booking.status === 'cho_duyet_coc')
  const now = Date.now()
  const currentDay = today()
  const activeRooms = rooms.filter((room) => room.is_active !== false)
  const bookingForRoomToday = (room) => liveBookings.find((booking) =>
    roomsIn(booking).includes(String(room.id)) && activeOn(booking, currentDay, now))
  const roomsFreeToday = activeRooms.filter((room) => !bookingForRoomToday(room)).length
  const upcoming = liveBookings.filter((booking) => booking.check_in >= today()).sort((a, b) => a.check_in.localeCompare(b.check_in)).slice(0, 3)

  const filtered = useMemo(() => bookings.filter((booking) => {
    const text = `${booking.booking_code || ''} ${booking.guest_name || ''} ${booking.guest_phone || ''} ${booking.guest_email || ''}`.toLowerCase()
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'cancelled' ? cancelled(booking) : booking.status === statusFilter)
    return text.includes(search.toLowerCase()) && matchesStatus
  }), [bookings, search, statusFilter])

  const bookingRows = useMemo(() => {
    if (bookingView === 'arrivals') return filtered.filter((booking) => booking.status === 'da_dat' && booking.check_in <= today())
    if (bookingView === 'departures') return filtered.filter((booking) => booking.status === 'da_nhan_phong' && booking.check_out <= today())
    return filtered
  }, [filtered, bookingView])

  const roomName = (id) => rooms.find((room) => String(room.id) === String(id))?.name || id

  async function runAction(booking, action, message) {
    setError('')
    setNotice('')
    try {
      if (preview) throw new Error('Chế độ xem thử không cập nhật dữ liệu.')
      const updated = await action()
      setBookings((all) => all.map((item) => item.id === booking.id ? updated : item))
      setSelected((prev) => prev?.id === booking.id ? updated : prev)
      setNotice(message)
      return true
    } catch (err) {
      setError(err.message || 'Không thể thực hiện thao tác với đơn.')
      return false
    }
  }

  const onApprove = (booking, paid) => runAction(booking, () => approveTransfer(booking.id, paid), 'Đã duyệt chuyển khoản.')
  const onCheckIn = (booking, file, rate) => runAction(booking, () => checkIn(booking.id, file, rate), 'Đã lưu CCCD và xác nhận check-in.')
  async function prepareReviewInvitation(booking) {
    if (preview || !reviewApi.isConfigured || issuingReviewInvite) return
    const requestId = ++reviewInviteRequest.current
    setIssuingReviewInvite(true)
    setPendingReviewBooking(booking)
    setReviewInviteError('')
    try {
      const accessToken = await staffAccessToken()
      const invitation = await reviewApi.createInvitation({ bookingId: booking.id, accessToken })
      if (requestId !== reviewInviteRequest.current) return
      setEmailInvite({ bookingCode: booking.booking_code || String(booking.id), guestName: booking.guest_name || 'Bạn', guestEmail: booking.guest_email || '', token: invitation.token })
      setPendingReviewBooking(null)
    } catch (error) {
      if (requestId === reviewInviteRequest.current) setReviewInviteError(error.message)
    } finally { if (requestId === reviewInviteRequest.current) setIssuingReviewInvite(false) }
  }

  const onCheckOut = async (booking, values) => {
    const saved = await runAction(booking, () => checkOut(booking.id, values), 'Đã quyết toán và xác nhận check-out.')
    if (!saved) return false
    if (reviewApi.isConfigured) await prepareReviewInvitation(booking)
    return true
  }
  const onCancel = (booking, reason) => runAction(booking, () => cancelBooking(booking.id, reason), 'Đã hủy đơn và lưu mức hoàn cọc.')

  function navigate(key) {
    dismissReviewInvitation()
    setTab(key)
    setSelected(null)
    setNotice('')
    setError('')
  }

  function dismissReviewInvitation() {
    reviewInviteRequest.current += 1
    setPendingReviewBooking(null)
    setEmailInvite(null)
    setReviewInviteError('')
    setIssuingReviewInvite(false)
  }

  const reviewSiteUrl = (import.meta.env.VITE_REVIEW_SITE_URL || '').trim().replace(/#.*$/, '')
  const emailReviewUrl = emailInvite ? `${reviewSiteUrl}#review?booking=${encodeURIComponent(emailInvite.bookingCode)}&token=${encodeURIComponent(emailInvite.token)}` : ''

  return (
    <div className={`staff-app ${preview ? 'staff-preview-mode' : ''}`}>
      {preview && (
        <div className="staff-preview-banner">
          <strong>ĐANG XEM THỬ</strong>
          <span>Chế độ xem giao diện; không tải dữ liệu thật.</span>
          <a href="#staff-login">Đến đăng nhập</a>
        </div>
      )}

      <aside className="staff-sidebar">
        <a className="staff-brand" href="#overview" onClick={(e) => { e.preventDefault(); navigate('overview') }}>
          <strong>knock.</strong>
          <small>NHÂN VIÊN</small>
        </a>

        <nav className="staff-nav-group">
          <span className="staff-nav-caption">NGHIỆP VỤ NHÂN VIÊN</span>
          {nav.map(([key, label, icon]) => (
            <button
              key={key}
              className={`staff-nav-item ${tab === key ? 'active' : ''}`}
              onClick={() => navigate(key)}
            >
              <span className="staff-nav-icon">{icon}</span>
              <span className="staff-nav-label">{label}</span>
              {key === 'bookings' && arrivals.length > 0 && (
                <span className="staff-nav-badge" aria-label={`${arrivals.length} lượt cần nhận`}>{arrivals.length}</span>
              )}
              {key === 'payments' && pendingPayments.length > 0 && (
                <span className="staff-nav-badge" aria-label={`${pendingPayments.length} đơn chờ duyệt`}>
                  {pendingPayments.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="staff-sidebar-bottom">
          <span className="staff-avatar">NV</span>
          <div className="staff-account">
            <strong>Nhân viên lễ tân</strong>
            <small title={user?.email}>{user?.email || 'letan@knockhomestay.vn'}</small>
          </div>
          {onLogout && (
            <button className="staff-logout" type="button" onClick={onLogout}>
              Đăng xuất
            </button>
          )}
        </div>
      </aside>

      <main className="staff-main">
        <header className="staff-topbar">
          <span className="staff-breadcrumb">Knock Homestay <span>/</span> {title}</span>
          <div className="staff-top-actions">
            <time>{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })} · {new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</time>
            <button className="staff-button secondary" onClick={refresh} disabled={loading}>↻ Làm mới</button>
          </div>
        </header>

        <div className="staff-content">
          {error && <div className="staff-alert error" role="alert"><strong>Không thể hoàn thành thao tác</strong><span>{error}</span></div>}
          {notice && <div className="staff-alert success" role="status">{notice}</div>}
          {pendingReviewBooking && <div className="staff-alert info" role="status"><span>Trạng thái trả phòng đã được lưu. {issuingReviewInvite ? 'Đang tạo lời mời đánh giá' : 'Chưa tạo được lời mời đánh giá'} cho đơn {pendingReviewBooking.booking_code || pendingReviewBooking.id}.{reviewInviteError && ` ${reviewInviteError}`}</span><button className="staff-button secondary" disabled={issuingReviewInvite} onClick={() => prepareReviewInvitation(pendingReviewBooking)}>{issuingReviewInvite ? 'Đang tạo lời mời…' : 'Thử tạo lời mời đánh giá'}</button><button className="staff-button secondary" onClick={dismissReviewInvitation}>Đóng</button></div>}

          {loading ? (
            <div className="staff-loading"><i/>Đang tải phòng và đơn đặt phòng…</div>
          ) : (
            <>
              {/* TAB 1: TỔNG QUAN */}
              {tab === 'overview' && (
                <>
                  <div className="staff-overview-heading">
                    <div>
                      <h1>Tổng quan ca trực</h1>
                      <p>Chào bạn · Hôm nay có {arrivals.length} lượt cần nhận, {departures.length} lượt cần trả.</p>
                    </div>
                    <button className="staff-button secondary" onClick={() => setTab('bookings')}>
                      Xem đặt phòng ↗
                    </button>
                  </div>

                  <div className="staff-metrics compact">
                    <Metric label="Cần nhận phòng hôm nay" value={`${arrivals.length} · ${arrivals.reduce((n, b) => n + (Number(b.guests_count) || 0), 0)} khách`} detail="Đơn đã đặt đến hạn check-in" />
                    <Metric label="Cần trả phòng hôm nay" value={`${departures.length} · ${departures.reduce((n, b) => n + (Number(b.guests_count) || 0), 0)} khách`} detail="Khách đang lưu trú đến hạn" tone="gold" />
                    <Metric label="Phòng còn trống" value={`${roomsFreeToday} / ${activeRooms.length}`} detail="Theo các đơn còn hiệu lực" />
                  </div>

                  <div className="staff-grid-two overview-grid">
                    <section className="staff-panel">
                      <PanelTitle
                        eyebrow="NHẬN PHÒNG SẮP TỚI"
                        title="Đơn sắp nhận"
                        action="Xem tất cả đơn"
                        onAction={() => { setBookingView('all'); setTab('bookings') }}
                      />
                      <BookingTable rows={upcoming} roomName={roomName} onSelect={setSelected} />
                      <small className="staff-table-note">Hiển thị {upcoming.length} đơn sắp nhận · chọn một dòng để xem chi tiết.</small>
                    </section>

                    <section className="staff-overview-details">
                      <InfoCard label="Giờ / Mã đơn" value={upcoming[0] ? `${upcoming[0].check_in === today() ? '14:00' : '—'} · ${upcoming[0].booking_code || upcoming[0].id}` : 'Chưa có lượt nhận phòng sắp tới'} />
                      <InfoCard label="Khách / Tổng đơn" value={upcoming[0] ? `${upcoming[0].guest_name} · ${money(upcoming[0].total_price)}` : '—'} />
                      <InfoCard label="Phòng / Trạng thái" value={upcoming[0] ? `${roomsIn(upcoming[0]).map(roomName).join(', ')} · ${statusName(upcoming[0].status)}` : '—'} />
                      <small>Đồng bộ dữ liệu đặt phòng · {upcoming.length} đơn sắp tới.</small>
                    </section>
                  </div>

                  <div className="staff-checkout-strip">
                    <strong>Trả phòng sắp tới:</strong>
                    <span>{departures.length ? departures.map((booking) => `${booking.guest_name} (${roomsIn(booking).map(roomName).join(', ')})`).join(' · ') : 'Hôm nay chưa có lượt trả phòng.'}</span>
                  </div>

                  <div className="staff-grid-two room-status-layout">
                    <section className="staff-panel">
                      <PanelTitle eyebrow="TRẠNG THÁI PHÒNG" title={`${activeRooms.length} phòng`} />
                      <div className="staff-room-status-grid">
                        {activeRooms.map((room) => {
                          const booking = bookingForRoomToday(room)
                          const status = !booking ? 'available' : booking.status === 'cho_thanh_toan' ? 'hold' : booking.status === 'da_nhan_phong' ? 'occupied' : 'confirmed'
                          return (
                            <button
                              className={`staff-room-status ${status}`}
                              key={room.id}
                              onClick={() => booking && setSelected(booking)}
                            >
                              <strong>{room.name}</strong>
                              <small>{room.type || 'Phòng lưu trú'} · {room.max_guests || '—'} khách</small>
                              <b>{status === 'available' ? '• Còn trống' : status === 'hold' ? '• Chờ thanh toán' : status === 'occupied' ? '• Đang lưu trú' : '• Đã xác nhận'}</b>
                              <small>{booking?.guest_name || 'Sẵn sàng đón khách'}</small>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    <section className="staff-panel staff-notifications">
                      <PanelTitle eyebrow="ĐƠN GẦN ĐÂY" title={`${bookings.slice(0, 3).length} mới`} />
                      {bookings.slice(0, 3).map((booking) => (
                        <button className="staff-notice-row" key={booking.id} onClick={() => setSelected(booking)}>
                          <i>▤</i>
                          <span>
                            <strong>Đơn {booking.booking_code || booking.id}</strong>
                            <small>{booking.guest_name} · {roomsIn(booking).map(roomName).join(', ')}</small>
                            <small>{booking.created_at ? new Date(booking.created_at).toLocaleString('vi-VN') : statusName(booking.status)}</small>
                          </span>
                        </button>
                      ))}
                    </section>
                  </div>
                </>
              )}

              {/* TAB 2: LỊCH PHÒNG */}
              {tab === 'calendar' && (
                <Calendar rooms={activeRooms} bookings={bookings} roomName={roomName} onSelect={setSelected} />
              )}

              {/* TAB 3: ĐẶT PHÒNG & NHẬN / TRẢ PHÒNG */}
              {tab === 'bookings' && (
                <>
                  <div className="staff-page-heading">
                    <div>
                      <h1>Đặt phòng &amp; nhận / trả phòng</h1>
                      <p>Theo dõi đơn và xử lý lượt nhận, trả phòng trong cùng một nơi.</p>
                    </div>
                    <div className="staff-top-actions">
                      <button className="staff-button secondary" onClick={() => exportBookingsToExcel(bookingRows, 'danh-sach-dat-phong.csv', roomName)}>
                        ⬇ Xuất Excel
                      </button>
                      <button className="staff-button secondary" onClick={refresh}>Làm mới danh sách</button>
                    </div>
                  </div>

                  <div className="staff-toolbar">
                    <label className="staff-search">
                      ⌕<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm mã đơn hoặc khách" />
                    </label>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="all">Mọi trạng thái</option>
                      <option value="da_dat">Đã đặt</option>
                      <option value="cho_thanh_toan">Chờ thanh toán</option>
                      <option value="cho_duyet_coc">Chờ duyệt cọc</option>
                      <option value="no_show">Vắng mặt</option>
                      <option value="da_nhan_phong">Đã nhận phòng (Đang lưu trú)</option>
                      <option value="da_tra_phong">Đã trả phòng</option>
                      <option value="cancelled">Đã hủy</option>
                    </select>
                    <span className="staff-result-count">{bookingRows.length} đơn</span>
                  </div>

                  <div className="staff-booking-tabs" role="tablist" aria-label="Lọc đơn theo lượt nhận và trả phòng">
                    {[
                      ['all', 'Tất cả đơn'],
                      ['arrivals', `Nhận phòng · ${arrivals.length}`],
                      ['departures', `Trả phòng · ${departures.length}`],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={bookingView === key}
                        className={bookingView === key ? 'active' : ''}
                        onClick={() => { setBookingView(key); setSelected(null) }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="staff-bookings-layout">
                    <section className="staff-panel staff-booking-list-panel">
                      <PanelTitle
                        eyebrow={bookingView === 'arrivals' ? 'ĐƠN ĐẾN HẠN NHẬN PHÒNG' : bookingView === 'departures' ? 'ĐƠN ĐẾN HẠN TRẢ PHÒNG' : 'DANH SÁCH ĐẶT PHÒNG'}
                        title={bookingView === 'arrivals' ? 'Nhận phòng hôm nay' : bookingView === 'departures' ? 'Trả phòng hôm nay' : 'Tất cả đơn'}
                      />
                      <BookingTable rows={bookingRows} roomName={roomName} onSelect={setSelected} />
                    </section>
                    {(selected || bookingRows[0]) && (
                      <BookingDetail
                        inline
                        booking={selected || bookingRows[0]}
                        rooms={rooms}
                        section={tab}
                        close={() => setSelected(null)}
                        onApprove={user?.app_metadata?.role === 'manager' ? onApprove : undefined}
                        onCheckIn={onCheckIn}
                        onCheckOut={onCheckOut}
                        onCancel={onCancel}
                        onReviewInvite={reviewApi.isConfigured ? prepareReviewInvitation : undefined}
                      />
                    )}
                  </div>
                </>
              )}

              {tab === 'payments' && (
                <>
                  <div className="staff-page-heading">
                    <div>
                      <h1>Duyệt thanh toán</h1>
                      <p>Kiểm tra biên nhận và xác nhận các khoản thanh toán đang chờ.</p>
                    </div>
                    <button className="staff-button secondary" onClick={refresh}>Làm mới danh sách</button>
                  </div>
                  {pendingPayments.length ? (
                    <div className="staff-bookings-layout">
                      <section className="staff-panel staff-booking-list-panel">
                        <PanelTitle eyebrow="CHỜ NHÂN VIÊN XÁC NHẬN" title={`${pendingPayments.length} khoản thanh toán`} />
                        <BookingTable rows={pendingPayments} roomName={roomName} onSelect={setSelected} />
                      </section>
                      <BookingDetail
                        inline
                        booking={selected && selected.status === 'cho_duyet_coc' ? selected : pendingPayments[0]}
                        rooms={rooms}
                        section={tab}
                        close={() => setSelected(null)}
                        onApprove={user?.app_metadata?.role === 'manager' ? onApprove : undefined}
                        onCheckIn={onCheckIn}
                        onCheckOut={onCheckOut}
                        onCancel={onCancel}
                        onReviewInvite={reviewApi.isConfigured ? prepareReviewInvitation : undefined}
                      />
                    </div>
                  ) : (
                    <Empty text="Không có khoản thanh toán nào đang chờ duyệt." />
                  )}
                </>
              )}
            </>
          )}
        </div>
      </main>

      {selected && !['bookings', 'payments'].includes(tab) && (
        <BookingDetail
          booking={selected}
          rooms={rooms}
          section={tab}
          close={() => setSelected(null)}
          onApprove={user?.app_metadata?.role === 'manager' ? onApprove : undefined}
          onCheckIn={onCheckIn}
          onCheckOut={onCheckOut}
          onCancel={onCancel}
          onReviewInvite={!preview && reviewApi.isConfigured ? prepareReviewInvitation : undefined}
        />
      )}
      {emailInvite && <ReviewEmailPreview invite={emailInvite} reviewUrl={emailReviewUrl} close={() => setEmailInvite(null)} />}
    </div>
  )
}

function ReviewEmailPreview({ invite, reviewUrl, close }) {
  return <div className="review-email-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <section className="review-email-modal" role="dialog" aria-modal="true" aria-labelledby="review-email-title">
      <button className="review-email-close" onClick={close} aria-label="Đóng">×</button>
      <span className="review-email-kicker">MÔ PHỎNG · EMAIL MỜI ĐÁNH GIÁ</span>
      <h2 id="review-email-title">Lời mời đánh giá đã sẵn sàng</h2>
      <p className="review-email-to">Đến <strong>{invite.guestEmail || 'Khách chưa cung cấp email'}</strong></p>
      <div className="review-email-preview"><span>Tiêu đề</span><strong>Cảm ơn bạn đã nghỉ tại Knock — kể Knock nghe nhé</strong><hr /><p>Chào {invite.guestName},</p><p>Cảm ơn bạn đã chọn Knock. Kỳ lưu trú của bạn đã hoàn tất. Nếu có vài phút, tụi mình rất muốn nghe cảm nhận của bạn.</p><p>Mã đặt phòng: <strong>{invite.bookingCode}</strong></p><a href={reviewUrl}>Viết đánh giá của bạn ↗</a></div>
      <p className="review-email-note">Đây là bản xem trước email, chưa gửi thư thật. Đường dẫn sử dụng lời mời được hệ thống đánh giá xác nhận.</p>
      <a className="review-email-open" href={reviewUrl} onClick={close}>Mở luồng đánh giá <span>↗</span></a>
    </section>
  </div>
}

function Metric({ label, value, detail, tone = '' }) {
  return (
    <article className={`staff-metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  )
}

function Empty({ text }) {
  return (
    <div className="staff-empty">
      <span>◇</span>
      <p>{text}</p>
    </div>
  )
}

function InfoCard({ label, value }) {
  return (
    <article className="staff-info-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  )
}

function PanelTitle({ eyebrow, title, action, onAction }) {
  return (
    <div className="staff-panel-heading">
      <div>
        <span className="staff-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {action && (
        <button className="staff-link" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

function BookingTable({ rows, roomName, onSelect }) {
  if (!rows.length) return <Empty text="Không có đơn đặt phòng phù hợp." />
  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead>
          <tr>
            <th>MÃ ĐƠN / KHÁCH</th>
            <th>PHÒNG</th>
            <th>THỜI GIAN LƯU TRÚ</th>
            <th>TỔNG ĐƠN</th>
            <th>TRẠNG THÁI</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((booking) => (
            <tr key={booking.id} onClick={() => onSelect(booking)}>
              <td>
                <strong>{booking.booking_code || String(booking.id).slice(0, 8)}</strong>
                <small>{booking.guest_name} · {booking.guest_phone || 'Chưa có SĐT'}</small>
              </td>
              <td>{roomsIn(booking).map(roomName).join(', ') || 'Chưa gán phòng'}</td>
              <td>
                {dateText(booking.check_in)}
                <small>đến {dateText(booking.check_out)} · {booking.guests_count ?? '—'} khách</small>
              </td>
              <td>{money(booking.total_price)}</td>
              <td>
                <span className={`status-pill ${cancelled(booking) ? 'cancelled' : booking.status === 'cho_thanh_toan' ? 'pending' : booking.status === 'da_nhan_phong' ? 'occupied' : 'confirmed'}`}>
                  {statusName(booking.status)}
                </span>
              </td>
              <td>
                <button className="staff-row-open" aria-label="Xem chi tiết">→</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function BookingDetail({ booking, rooms, section, close, onApprove, onCheckIn, onCheckOut, onCancel, onReviewInvite, inline = false }) {
  const [identityFile, setIdentityFile] = useState(null)
  const [identityPreview, setIdentityPreview] = useState('')
  const [identityUrl, setIdentityUrl] = useState('')
  const [working, setWorking] = useState(false)
  const [earlyRate, setEarlyRate] = useState('')
  const [lateRate, setLateRate] = useState('')
  const [extraFee, setExtraFee] = useState(() => String(booking.additional_fee || 0))
  const [amountCollected, setAmountCollected] = useState('')
  const [depositReceived, setDepositReceived] = useState(() => String(booking.deposit_paid || Math.round(Number(booking.total_price || 0) * 0.3)))
  const [confirmedTransfer, setConfirmedTransfer] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const roomNames = roomsIn(booking).map((id) => rooms.find((room) => String(room.id) === id)?.name || id)

  useEffect(() => {
    setIdentityFile(null)
    setEarlyRate('')
    setLateRate('')
    setExtraFee(String(booking.additional_fee || 0))
    setAmountCollected('')
    setDepositReceived(String(booking.deposit_paid || Math.round(Number(booking.total_price || 0) * 0.3)))
    setConfirmedTransfer(false)
    setCancelReason('')
  }, [booking.id])

  let checkout = null
  let checkoutError = ''
  if (booking.status === 'da_nhan_phong') {
    try { checkout = checkoutQuote(booking, { lateRate, extraFee }) }
    catch (err) { checkoutError = err.message }
  }
  let cancellation = null
  let cancellationError = ''
  if (['cho_thanh_toan', 'cho_duyet_coc', 'da_dat'].includes(booking.status)) {
    try { cancellation = cancellationQuote(booking) }
    catch (err) { cancellationError = err.message }
  }

  async function execute(action) {
    setWorking(true)
    try { await action() } finally { setWorking(false) }
  }

  useEffect(() => {
    if (!identityFile) {
      setIdentityPreview('')
      return undefined
    }
    const previewUrl = URL.createObjectURL(identityFile)
    setIdentityPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [identityFile])

  useEffect(() => {
    let stale = false
    if (!['da_nhan_phong', 'da_tra_phong'].includes(booking.status)) {
      setIdentityUrl('')
      return () => { stale = true }
    }
    signedIdentityUrl(booking.identity_path || `${booking.id}/identity-card`)
      .then((url) => { if (!stale) setIdentityUrl(url || '') })
      .catch(() => {})
    return () => { stale = true }
  }, [booking.id, booking.status, booking.identity_path])

  const panel = (
    <aside className={`staff-booking-detail ${inline ? 'inline' : ''}`}>
      {!inline && <button className="staff-icon-button detail-close" onClick={close}>×</button>}
      <span className="staff-eyebrow">CHI TIẾT ĐẶT PHÒNG</span>
      <h2>{booking.booking_code || String(booking.id).slice(0, 8)}</h2>
      <span className="status-pill confirmed">{statusName(booking.status)}</span>

      <section className="staff-detail-section">
        <h3>Thông tin khách</h3>
        <strong>{booking.guest_name}</strong>
        <p>{booking.guest_phone || 'Chưa có số điện thoại'}<br />{booking.guest_email || 'Chưa có email'}</p>
        <p className="staff-preline">{booking.guest_note || 'Không có ghi chú khách.'}</p>
      </section>

      <section className="staff-detail-section">
        <h3>Thông tin lưu trú</h3>
        <p>Phòng · {roomNames.join(', ') || 'Chưa gán phòng'}</p>
        <p>Nhận / trả · {dateText(booking.check_in)} — {dateText(booking.check_out)}</p>
        <p>{booking.nights ?? '—'} đêm · {booking.guests_count ?? '—'} khách</p>
      </section>

      <section className="staff-detail-section">
        <h3>Tiền phòng &amp; thanh toán</h3>
        <p>Tiền phòng / đêm <strong>{money(booking.room_price)}</strong></p>
        <p>Tổng đơn <strong>{money(booking.total_price)}</strong></p>
        <p>Tiền cọc đã ghi nhận <strong>{money(booking.deposit_paid)}</strong></p>
        <p>Phương thức · {booking.payment_method || '—'}</p>
        <ReceiptLink path={booking.receipt_url} signUrl={signedStaffReceiptUrl} />
      </section>

      <section className="staff-detail-section">
        <h3>Lịch sử trạng thái</h3>
        <p>{booking.created_at ? new Date(booking.created_at).toLocaleString('vi-VN') : 'Chưa có thời gian tạo'} · {statusName(booking.status)}</p>
      </section>

      {identityUrl && (
        <a className="staff-id-saved-link" href={identityUrl} target="_blank" rel="noreferrer">
          Xem CCCD đã lưu (liên kết riêng tư, hết hạn sau 5 phút)
        </a>
      )}

      <div className="staff-detail-actions">
        {booking.status === 'da_tra_phong' && onReviewInvite && <button className="staff-button secondary" disabled={working} onClick={() => execute(() => onReviewInvite(booking))}>{working ? 'Đang tạo lời mời…' : 'Tạo lời mời đánh giá'}</button>}
        {booking.status === 'cho_duyet_coc' && onApprove && (
          <div className="staff-id-upload">
            <label className="staff-form-field">
              <span>Số tiền đã nhận qua chuyển khoản (30% hoặc 100% tổng đơn)</span>
              <input type="number" min="0" step="1" value={depositReceived} onChange={(event) => setDepositReceived(event.target.value)} />
            </label>
            <label className="staff-form-field">
              <span><input type="checkbox" checked={confirmedTransfer} onChange={(event) => setConfirmedTransfer(event.target.checked)} /> Đã đối chiếu giao dịch ngân hàng</span>
            </label>
            <button className="staff-button primary" disabled={working || !confirmedTransfer}
              onClick={() => execute(() => onApprove?.(booking, depositReceived))}>
              Duyệt thanh toán
            </button>
          </div>
        )}

        {booking.status === 'da_dat' && booking.check_in <= today() && (
          <div className="staff-id-upload">
            <label className="staff-form-field">
              <span>Ảnh CCCD người đặt · JPG, PNG hoặc WEBP · tối đa 10 MB</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setIdentityFile(event.target.files?.[0] || null)} />
            </label>
            <small className="staff-privacy-note">Ảnh CCCD sẽ được tải lên bucket riêng tư của homestay.</small>
            <label className="staff-form-field">
              <span>Phụ thu nhận trước 14:00 (trả đủ chọn nhận sớm: trước 13:00)</span>
              <select value={earlyRate} onChange={(event) => setEarlyRate(event.target.value)}>
                <option value="">Chọn tỷ lệ khi nhận sớm</option><option value="30">30%</option><option value="50">50%</option>
              </select>
            </label>
            {identityPreview && <img src={identityPreview} alt="Xem trước ảnh CCCD" />}
            <button
              className="staff-button primary"
              disabled={!identityFile || working}
              onClick={() => execute(() => onCheckIn?.(booking, identityFile, earlyRate))}
            >
              {working ? <span>Đang lưu ảnh...</span> : <span>Xác nhận check-in (Lưu CCCD)</span>}
            </button>
          </div>
        )}

        {booking.status === 'da_nhan_phong' && (
          <div className="staff-id-upload">
            <label className="staff-form-field"><span>Phụ thu trả sau 12:00 (trả đủ chọn trả muộn: sau 13:00)</span>
              <select value={lateRate} onChange={(event) => setLateRate(event.target.value)}>
                <option value="">Chọn tỷ lệ khi trả trễ</option><option value="30">30%</option><option value="50">50%</option>
              </select>
            </label>
            <label className="staff-form-field"><span>Phụ thu phát sinh khác</span>
              <input type="number" min="0" step="1" value={extraFee} onChange={(event) => setExtraFee(event.target.value)} />
            </label>
            {checkout ? <p>Còn cần thu: <strong>{money(checkout.dueNow)}</strong> (đã thu thêm: {money(checkout.previouslyPaid)})</p>
              : <p>{checkoutError}</p>}
            <label className="staff-form-field"><span>Số tiền vừa thu</span>
              <input type="number" min="0" step="1" value={amountCollected} onChange={(event) => setAmountCollected(event.target.value)} />
            </label>
            <button className="staff-button primary" disabled={working || !checkout || Number(amountCollected) < checkout.dueNow}
              onClick={() => execute(() => onCheckOut?.(booking, { lateRate, extraFee, amountCollected }))}>
              Xác nhận check-out
            </button>
          </div>
        )}

        {['cho_thanh_toan', 'cho_duyet_coc', 'da_dat'].includes(booking.status) && (
          <div className="staff-id-upload">
            {cancellation ? <p>Hoàn cọc: <strong>{money(cancellation.tienHoan)}</strong> ({cancellation.tiLeHoan}%), khấu trừ: {money(cancellation.tienKhauTru)}. Việc hoàn tiền thực hiện riêng.</p>
              : <p>{cancellationError}</p>}
            <label className="staff-form-field"><span>Lý do hủy</span>
              <input value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
            </label>
            <button className="staff-button danger" disabled={working || !cancellation}
              onClick={() => {
                if (window.confirm(`Hủy đơn và ghi nhận hoàn cọc ${money(cancellation.tienHoan)}?`)) {
                  execute(() => onCancel?.(booking, cancelReason))
                }
              }}>Hủy đơn</button>
          </div>
        )}
      </div>
    </aside>
  )

  return inline ? panel : (
    <div className="staff-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      {panel}
    </div>
  )
}

function Calendar({ rooms, bookings, roomName, onSelect }) {
  const [week, setWeek] = useState(0)
  const now = Date.now()
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date()
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() + week * 7 + i)
    return date.toLocaleDateString('sv-SE')
  })

  return (
    <section className="staff-panel">
      <PanelTitle eyebrow="TÌNH TRẠNG ĐẶT PHÒNG" title="Lịch phòng 7 ngày" />
      <div className="staff-panel-heading">
        <p className="staff-muted">Đơn chiếm phòng trong khoảng từ ngày nhận đến trước ngày trả.</p>
        <div className="staff-calendar-controls">
          <button onClick={() => setWeek(week - 1)}>←</button>
          <button onClick={() => setWeek(0)}>Hôm nay</button>
          <button onClick={() => setWeek(week + 1)}>→</button>
        </div>
      </div>
      <div className="staff-calendar-wrap">
        <table className="staff-calendar">
          <thead>
            <tr>
              <th>PHÒNG</th>
              {days.map((day) => (
                <th key={day}>
                  {new Date(`${day}T12:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <tr key={room.id}>
                <th>
                  <strong>{room.name}</strong>
                  <small>Tối đa {room.max_guests || '—'} khách</small>
                </th>
                {days.map((day) => {
                  const booking = bookings.find((item) => roomsIn(item).includes(String(room.id)) && activeOn(item, day, now))
                  return (
                    <td key={day}>
                      {booking ? (
                        <button
                          className="calendar-booking"
                          title={`${booking.guest_name} · ${booking.booking_code || booking.id}`}
                          onClick={() => onSelect(booking)}
                        >
                          {booking.guest_name || 'Đã đặt'}
                        </button>
                      ) : (
                        <span className="calendar-open">Trống</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="staff-legend">
        <span><i className="legend-booked" />Có đơn lưu trú</span>
        <span><i className="legend-open" />Chưa có đơn giao ngày</span>
      </div>
    </section>
  )
}
