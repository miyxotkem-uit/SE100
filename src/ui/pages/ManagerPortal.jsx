import { useEffect, useMemo, useRef, useState } from 'react'
import './ManagerPortal.css'

import { managerOperations, revenueAmounts, revenueBookings, currentReportMonth, validateReportPeriod, bookingsInReportPeriod } from '../manager-operations.js'
import { signedManagerReceiptUrl, readManagerBooking } from '../manager-repository.js'
import { UndoSettings, UndoBookingActions } from '../components/UndoBookingActions.jsx'
import { CancelRefundActions } from '../components/CancelRefundActions.jsx'
import { undoRefundAmounts } from '../../domain/booking-refund-amounts.js'
import ReceiptLink from '../components/ReceiptLink.jsx'
import { donConChiemLich } from '../../domain/chinh-sach-dat-phong.ts'

const MANAGER_NAV = [
  ['overview', 'Tổng quan', '⌂'],
  ['payments', 'Duyệt thanh toán', '◉'],
  ['overrides', 'Duyệt vượt hạn mức', '◇'],
  ['rooms', 'Danh sách phòng', '▣'],
  ['revenue', 'Báo cáo doanh thu', '▥'],
  ['undo', 'Hoàn tác đơn', '↶'],
  ['refunds', 'Hoàn tiền đơn hủy', '⇄'],
]

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
const money = (value) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`
const dateText = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : '—'
const roomsIn = (booking) => [...new Set([...(booking.room_ids || []), booking.room_id].filter(Boolean).map(String))]
const cancelled = (booking) => ['da_huy', 'huy', 'cancelled', 'canceled', 'expired'].includes(String(booking.status || '').toLowerCase())
const statusName = (status) => ({
  da_dat: 'Đã xác nhận',
  cho_thanh_toan: 'Chờ thanh toán',
  cho_duyet_coc: 'Chờ duyệt cọc',
  no_show: 'Vắng mặt',
  da_nhan_phong: 'Đang lưu trú',
  da_tra_phong: 'Đã trả phòng',
  da_hoan_tac: 'Đã hoàn tác',
  da_huy: 'Đã hủy',
  huy: 'Đã hủy',
}[status] || status || 'Chưa rõ')

const refundStatusName = (status) => ({
  chua_yeu_cau: 'Chưa yêu cầu',
  cho_cap_nhat_tai_khoan: 'Chờ khách gửi tài khoản',
  da_tiep_nhan_tai_khoan: 'Đã tiếp nhận tài khoản, chờ chuyển hoàn',
  da_nhan_tai_khoan: 'Đã tiếp nhận tài khoản, chờ chuyển hoàn',
  da_hoan_tien: 'Đã hoàn tiền',
  refunded: 'Đã hoàn tiền',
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

export function exportBookingsToExcel(data, filename = 'danh-sach-dat-phong.csv', roomName = (id) => id, amounts = null) {
  if (!data || !data.length) {
    window.alert('Không có dữ liệu đơn để xuất file.')
    return
  }
  const headers = ['"Mã đơn"', '"Khách hàng"', '"Số điện thoại"', '"Email"', '"Phòng"', '"Ngày nhận"', '"Ngày trả"', '"Số khách"', '"Tổng tiền (VNĐ)"', '"Trạng thái"', '"Hình thức thanh toán"', '"Thời gian đặt"']
  if (amounts) headers.push('"Phải thu (VNĐ)"', '"Thực thu (VNĐ)"', '"Còn nợ (VNĐ)"',
    '"Phải hoàn (VNĐ)"', '"Thực hoàn (VNĐ)"', '"Thực thu ròng (VNĐ)"')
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
    ...(amounts ? revenueCsvCells(b, amounts).map(escapeCell) : []),
  ])
  exportToCsvFile(filename, headers, rows)
}

function revenueCsvCells(booking, amounts) {
  const { due, received, debt } = amounts(booking)
  const { payable, paid } = undoRefundAmounts(booking)
  return [due, received, debt, payable, paid, received - paid]
}

function exportRoomsToExcel(rooms, filename = 'danh-sach-phong.csv') {
  if (!rooms || !rooms.length) {
    window.alert('Không có danh sách phòng để xuất file.')
    return
  }
  const headers = ['"Mã phòng"', '"Tên phòng"', '"Hạng phòng"', '"Giá (VNĐ/đêm)"', '"Sức chứa"', '"Giường"', '"Diện tích"', '"Trạng thái"']
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
  const rows = rooms.map((r) => [
    escapeCell(r.id),
    escapeCell(r.name),
    escapeCell(r.type || 'Chưa phân hạng'),
    escapeCell(r.price || 0),
    escapeCell(r.max_guests ? `${r.max_guests} khách` : '—'),
    escapeCell(r.bed || '—'),
    escapeCell(r.area || '—'),
    escapeCell(r.is_active === false ? 'Inactive (Ngừng hoạt động / Đang khóa)' : 'Active (Đang hoạt động)'),
  ])
  exportToCsvFile(filename, headers, rows)
}

export default function ManagerPortal({ user, onLogout, preview = false }) {
  const [tab, setTab] = useState('overview')
  const [rooms, setRooms] = useState([])
  const [bookings, setBookings] = useState([])
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [roomMode, setRoomMode] = useState('rooms')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [report, setReport] = useState(null)
  const [working, setWorking] = useState(false)
  const [reportPeriod, setReportPeriod] = useState(currentReportMonth)
  const [periodDraft, setPeriodDraft] = useState(reportPeriod)
  const [periodError, setPeriodError] = useState('')
  const [calculationError, setCalculationError] = useState('')
  const periodResult = useMemo(() => {
    try {
      return { report: managerOperations.summarize(rooms, bookings, reportPeriod),
        bookings: bookingsInReportPeriod(bookings, reportPeriod), error: '' }
    } catch (err) { return { report: null, bookings: [], error: err.message } }
  }, [rooms, bookings, reportPeriod])

  function applyReportPeriod(event) {
    event.preventDefault()
    try {
      validateReportPeriod(periodDraft)
    } catch (err) {
      setPeriodError(err.message)
      setCalculationError('')
      return
    }
    setPeriodError('')
    try {
      managerOperations.summarize(rooms, bookings, periodDraft)
    } catch (err) {
      setCalculationError(`Không tính được kỳ đã chọn do dữ liệu đơn: ${err.message}`)
      return
    }
    setReportPeriod({ ...periodDraft })
    setCalculationError('')
  }

  const [overridePhone, setOverridePhone] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [issuedOverride, setIssuedOverride] = useState('')
  const overrideRequestInFlight = useRef(false)

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const data = preview ? { rooms: [], bookings: [], report: managerOperations.summarize([], []) } : await managerOperations.load()
      setRooms(data.rooms)
      setBookings(data.bookings)
      setReport(data.report)
      if (data.roomsError) setError(data.roomsError)
    } catch (err) {
      setError(err.message || 'Không thể kết nối Supabase.')
      setRooms([])
      setBookings([])
      setReport(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [preview])

  const nav = MANAGER_NAV
  const title = nav.find(([key]) => key === tab)?.[1] || 'Tổng quan'
  const liveBookings = bookings.filter((booking) => !cancelled(booking))
  const arrivals = liveBookings.filter((booking) => booking.status === 'da_dat' && booking.check_in <= today())
  const departures = liveBookings.filter((booking) => booking.status === 'da_nhan_phong' && booking.check_out <= today())
  const activeRooms = rooms.filter((room) => room.is_active !== false)
  const now = Date.now()
  const currentDay = today()
  const bookingForRoomToday = (room) => liveBookings.find((booking) =>
    roomsIn(booking).includes(String(room.id)) && activeOn(booking, currentDay, now))
  const roomsFreeToday = activeRooms.filter((room) => !bookingForRoomToday(room)).length
  const pendingPayments = bookings.filter((booking) => booking.status === 'cho_duyet_coc')

  const filtered = useMemo(() => bookings.filter((booking) => {
    const text = `${booking.booking_code || ''} ${booking.guest_name || ''} ${booking.guest_phone || ''} ${booking.guest_email || ''}`.toLowerCase()
    return text.includes(search.toLowerCase())
  }), [bookings, search])

  const roomName = (id) => rooms.find((room) => String(room.id) === String(id))?.name || id
  const roomGroups = (report?.roomTypes || []).map((group) => [group.type, group])

  async function patchBooking(booking, action, amount) {
    if (working) return
    setWorking(true)
    setError('')
    setNotice('')
    try {
      if (preview) throw new Error('Chế độ xem thử không ghi dữ liệu.')
      const updated = action === 'approve'
        ? await managerOperations.approve(booking.id, amount)
        : await managerOperations.reject(booking.id)
      setSelected(updated)
      await refresh()
      setNotice(action === 'approve' ? 'Đã duyệt chuyển khoản và lưu đơn.' : 'Đã từ chối đơn chờ chuyển khoản.')
    } catch (err) {
      setError(`Không cập nhật được đơn: ${err.message}`)
    } finally { setWorking(false) }
  }

  async function issueOverride(event) {
    event.preventDefault()
    if (working || overrideRequestInFlight.current) return
    overrideRequestInFlight.current = true
    setWorking(true)
    setError('')
    setNotice('')
    setIssuedOverride('')
    try {
      if (preview) throw new Error('Không có quyền cấp mã trong chế độ xem thử; không gọi RPC.')
      if (user?.app_metadata?.role !== 'manager') throw new Error('Bạn không có quyền cấp mã duyệt vượt hạn mức.')
      const response = await managerOperations.issueOverride(overridePhone, overrideReason)
      const code = Array.isArray(response) ? response[0]?.code : undefined
      if (!code) throw new Error('RPC đã chạy nhưng không trả về trường mã duyệt.')
      setIssuedOverride(String(code))
      setNotice('Đã cấp mã duyệt. Gửi mã cho khách theo đúng số điện thoại đã nhập.')
    } catch (err) {
      setError(`Không cấp được mã duyệt: ${err.message}`)
    } finally { overrideRequestInFlight.current = false; setWorking(false) }
  }

  function navigate(key) {
    if (key === 'room-types') {
      setTab('rooms')
      setRoomMode('types')
    } else {
      setTab(key)
      if (key === 'rooms') setRoomMode('rooms')
    }
    setSelected(null)
    setNotice('')
  }

  return (
    <div className={`staff-app manager-app ${preview ? 'staff-preview-mode' : ''}`}>
      {preview && (
        <div className="staff-preview-banner">
          <strong>ĐANG XEM THỬ</strong>
          <span>Chế độ xem thử · Không đọc hoặc ghi Supabase</span>
          <a href="#manager-login">Đến đăng nhập</a>
        </div>
      )}

      <aside className="staff-sidebar">
        <a className="staff-brand" href="#overview" onClick={(e) => { e.preventDefault(); navigate('overview') }}>
          <strong>knock.</strong>
          <small>CỔNG QUẢN LÝ</small>
        </a>

        <nav className="staff-nav-group">
          <span className="staff-nav-caption">QUẢN TRỊ &amp; ĐIỀU HÀNH</span>
          {nav.map(([key, label, icon]) => (
            <button
              key={key}
              className={`staff-nav-item ${tab === key ? 'active' : ''}`}
              onClick={() => navigate(key)}
            >
              <span className="staff-nav-icon">{icon}</span>
              <span className="staff-nav-label">{label}</span>
              {key === 'payments' && pendingPayments.length > 0 && (
                <span className="staff-nav-badge" aria-label={`${pendingPayments.length} đơn chờ duyệt`}>{pendingPayments.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="staff-sidebar-bottom">
          <span className="staff-avatar">QL</span>
          <div className="staff-account">
            <strong>Chủ / Quản lý</strong>
            <small title={user?.email}>{user?.email || 'quanly@knockhomestay.vn'}</small>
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
          {report?.excludedBookings?.length > 0 && <div className="staff-alert error" role="alert"><strong>Doanh thu tạm tính, chưa đủ dữ liệu</strong><span>Đã loại {report.excludedBookings.length} đơn có số tiền không hợp lệ: {report.excludedBookings.map((item) => item.code).join(', ')}. Hãy đối chiếu tiền thực thu của các đơn này.</span></div>}

          {loading ? (
            <div className="staff-loading"><i/>Đang tải dữ liệu quản trị…</div>
          ) : (
            <>
              {/* TAB 1: TỔNG QUAN */}
              {tab === 'overview' && (
                <>
                  <div className="staff-overview-heading">
                    <div>
                      <h1>Tổng quan điều hành</h1>
                      <p>Chào Quản lý · Hiện có {pendingPayments.length} đơn chờ duyệt thanh toán cọc và {roomsFreeToday} phòng trống.</p>
                    </div>
                    <button className="staff-button secondary" onClick={() => setTab('payments')}>
                      Xem duyệt thanh toán ↗
                    </button>
                  </div>

                  <div className="staff-metrics compact">
                    <Metric label="Đơn chờ duyệt cọc" value={`${pendingPayments.length} đơn`} detail={`Tổng đơn hợp lệ ${report?.revenue ? money(report.revenue.choThanhToan) : '—'}`} tone="gold" />
                    <Metric label="Cần nhận phòng hôm nay" value={`${arrivals.length} đơn`} detail="Đơn đã đặt đến hạn check-in" />
                    <Metric label="Cần trả phòng hôm nay" value={`${departures.length} đơn`} detail="Khách đang lưu trú đến hạn check-out" />
                    <Metric label="Phòng hoạt động" value={`${rooms.filter((r) => r.is_active !== false).length} / ${rooms.length}`} detail="Phòng đang mở nhận khách" />
                  </div>

                  <div className="staff-grid-two overview-grid">
                    <section className="staff-panel">
                      <PanelTitle
                        eyebrow="CHỜ DUYỆT CỌC"
                        title="Đơn cần xử lý thanh toán"
                        action="Xem tất cả"
                        onAction={() => setTab('payments')}
                      />
                      <BookingTable rows={pendingPayments} roomName={roomName} onSelect={setSelected} />
                      <small className="staff-table-note">Hiển thị {pendingPayments.length} đơn chờ xác nhận tiền cọc chuyển khoản.</small>
                    </section>

                    <section className="staff-overview-details">
                      <InfoCard label={report?.excludedBookings?.length ? "Doanh thu tạm tính (chưa đủ)" : "Doanh thu tạm tính"} value={report?.revenue ? money(report.revenue.tongDoanhThuHieuLuc) : '—'} />
                      <InfoCard label="Tổng lượt đặt phòng" value={`${bookings.length} lượt đặt`} />
                      <InfoCard label="Tỷ lệ lấp đầy hôm nay" value={`${Math.round(report?.occupancy.tyLePhanTram || 0)}%`} />
                      <small>Số liệu quản trị theo thời gian thực.</small>
                    </section>
                  </div>

                  <div className="staff-grid-two room-status-layout">
                    <section className="staff-panel">
                      <PanelTitle eyebrow="QUẢN TRỊ TRẠNG THÁI PHÒNG" title={`${rooms.length} phòng`} />
                      <div className="staff-room-status-grid">
                        {rooms.map((room) => {
                          const booking = bookingForRoomToday(room)
                          const isInactive = room.is_active === false
                          const status = isInactive ? 'inactive' : 'active'
                          return (
                            <button
                              className={`staff-room-status ${status}`}
                              key={room.id}
                              onClick={() => {
                                setTab('rooms')
                              }}
                            >
                              <strong>{room.name}</strong>
                              <small>{room.type || 'Phòng lưu trú'} · {money(room.price)}/đêm</small>
                              <b>{isInactive ? '• Inactive' : '• Active'}</b>
                              <small>{isInactive ? 'Phòng đang ngừng hoạt động' : booking ? `${booking.guest_name} · ${statusName(booking.status)}` : 'Sẵn sàng đón khách'}</small>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    <section className="staff-panel staff-notifications">
                      <PanelTitle eyebrow="LƯỢT ĐẶT GẦN ĐÂY" title={`${bookings.slice(0, 3).length} mới`} />
                      {bookings.slice(0, 3).map((booking) => (
                        <button className="staff-notice-row" key={booking.id} onClick={() => { setSelected(booking); setTab('payments') }}>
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

              {/* TAB 2: DUYỆT THANH TOÁN (FR-08) */}
              {tab === 'payments' && (
                <>
                  <div className="staff-page-heading">
                    <div>
                      <h1>Duyệt thanh toán cọc</h1>
                      <p>Kiểm tra biên nhận chuyển khoản và phê duyệt các đơn đặt phòng của khách.</p>
                    </div>
                    <div className="staff-top-actions">
                      <button className="staff-button secondary" onClick={() => exportBookingsToExcel(pendingPayments, 'don-cho-duyet-thanh-toan.csv', roomName)}>
                        ⬇ Xuất Excel
                      </button>
                      <button className="staff-button secondary" onClick={refresh}>Làm mới danh sách</button>
                    </div>
                  </div>

                  <div className="staff-toolbar">
                    <label className="staff-search">
                      ⌕<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm mã đơn hoặc khách..." />
                    </label>
                    <span className="staff-result-count">{filtered.filter((b) => b.status === 'cho_duyet_coc').length} đơn cần duyệt</span>
                  </div>

                  <div className="staff-bookings-layout">
                    <section className="staff-panel staff-booking-list-panel">
                      <PanelTitle eyebrow="CHỜ XÁC NHẬN" title="Danh sách đơn chờ thanh toán" />
                      <BookingTable
                        rows={filtered.filter((b) => b.status === 'cho_duyet_coc')}
                        roomName={roomName}
                        onSelect={setSelected}
                      />
                    </section>
                    {(selected?.status === 'cho_duyet_coc' || filtered.find((b) => b.status === 'cho_duyet_coc')) && (
                      <BookingDetail
                        inline
                        booking={selected?.status === 'cho_duyet_coc' ? selected : filtered.find((b) => b.status === 'cho_duyet_coc')}
                        rooms={rooms}
                        close={() => setSelected(null)}
                        update={patchBooking}
                        working={working}
                      />
                    )}
                  </div>
                </>
              )}

              {tab === 'overrides' && (
                <>
                  <div className="staff-page-heading">
                    <div>
                      <h1>Duyệt vượt hạn mức</h1>
                      <p>Cấp mã một lần cho số điện thoại cụ thể khi khách cần tạo thêm đơn đang mở.</p>
                    </div>
                  </div>
                  <section className="staff-panel override-panel">
                    <PanelTitle eyebrow="CẤP MÃ DUYỆT TD-02" title="Thông tin yêu cầu" />
                    <p className="staff-muted">Mã chỉ dành cho số điện thoại được ghi bên dưới. Hãy xác minh yêu cầu trước khi cấp.</p>
                    <form className="override-form" onSubmit={issueOverride}>
                      <label className="staff-form-field">
                        <span>Số điện thoại khách · 10–11 chữ số</span>
                        <input type="tel" inputMode="numeric" autoComplete="tel" maxLength={11} required value={overridePhone} onChange={(event) => setOverridePhone(event.target.value)} placeholder="0901234567" />
                      </label>
                      <label className="staff-form-field">
                        <span>Lý do duyệt thêm đơn</span>
                        <textarea rows={4} required value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} placeholder="Ghi ngắn gọn lý do và thông tin đã xác minh" />
                      </label>
                      <button className="staff-button primary" type="submit" disabled={working}>{working ? 'Đang cấp mã…' : 'Cấp mã duyệt'}</button>
                    </form>
                    {issuedOverride && <div className="override-result" role="status"><span>MÃ DUYỆT · GỬI CHO KHÁCH</span><strong>{issuedOverride}</strong><button className="staff-button secondary" type="button" onClick={async () => { try { if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable'); await navigator.clipboard.writeText(issuedOverride); setNotice('Đã sao chép mã duyệt.') } catch { setError('Không sao chép được tự động. Hãy chọn và chép mã duyệt thủ công.') } }}>Sao chép mã</button></div>}
                    <p className="override-note">Mã được tạo qua RPC của hệ thống và được ràng buộc với số điện thoại. Không chia sẻ mã qua kênh công khai.</p>
                  </section>
                </>
              )}

              {/* TAB 3: DANH SÁCH PHÒNG & KHÓA PHÒNG (FR-07, FR-11) */}
              {tab === 'rooms' && (
                <>
                  <div className="staff-page-heading">
                    <div>
                      <h1>{roomMode === 'rooms' ? 'Danh sách phòng' : 'Hạng phòng'}</h1>
                      <p>{roomMode === 'rooms' ? 'Danh mục chỉ xem. Giá và trạng thái phòng được đồng bộ từ hệ thống ngoài.' : 'Danh sách các hạng phòng cấu hình trong hệ thống.'}</p>
                    </div>
                    {roomMode === 'rooms' && (
                      <button className="staff-button secondary" onClick={() => exportRoomsToExcel(rooms)}>
                        ⬇ Xuất Excel
                      </button>
                    )}
                  </div>

                  {roomMode === 'rooms' ? (
                    <RoomDirectory
                      rooms={rooms}
                      liveBookings={liveBookings}
                    />
                  ) : (
                    <section className="staff-panel">
                      <PanelTitle eyebrow="HẠNG PHÒNG" title="Nhóm phòng hiện có" />
                      <div className="staff-type-grid">
                        {roomGroups.map(([type, group]) => (
                          <RoomTypeCard key={type} type={type} group={group} rooms={rooms.filter((room) => group.roomIds.includes(room.id))} />
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}

              {tab === 'undo' && <section className="staff-panel">
                <PanelTitle title="Hoàn tác đơn đã hoàn tất" />
                <UndoSettings preview={preview} />
                <BookingTable rows={filtered.filter((booking) => ['da_tra_phong', 'da_hoan_tac'].includes(booking.status))}
                  roomName={roomName} onSelect={setSelected} />
              </section>}
              {tab === 'refunds' && <section className="staff-panel">
                <PanelTitle title="Hoàn tiền đơn khách hủy" />
                <BookingTable rows={filtered.filter((booking) => booking.status === 'da_huy' && Number(booking.refund_amount) > 0)}
                  roomName={roomName} onSelect={setSelected} />
              </section>}
              {/* TAB 4: BÁO CÁO DOANH THU (FR-10) */}
              {tab === 'revenue' && (
                <Revenue
                  bookings={periodResult.bookings}
                  report={periodResult.report}
                  period={reportPeriod}
                  draft={periodDraft}
                  onDraftChange={setPeriodDraft}
                  onApplyPeriod={applyReportPeriod}
                  periodError={periodError}
                  reportError={calculationError || periodResult.error}
                  roomName={roomName}
                  onSelect={setSelected}
                />
              )}
            </>
          )}
        </div>
      </main>

      {selected && tab !== 'payments' && (
        <BookingDetail
          booking={selected}
          rooms={rooms}
          close={() => setSelected(null)}
          update={patchBooking}
          onUndoSaved={preview ? undefined : async () => {
            const booking = await readManagerBooking(selected.id)
            setSelected(booking)
            await refresh()
          }}
          working={working}
        />
      )}
    </div>
  )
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

function RoomDirectory({ rooms, liveBookings }) {
  const groups = Object.entries(rooms.reduce((all, room) => {
    const type = room.type || 'Chưa phân hạng'
    all[type] ||= []
    all[type].push(room)
    return all
  }, {}))

  if (!groups.length) return <Empty text="Chưa có phòng trong danh sách." />
  return (
    <div className="staff-room-groups">
      {groups.map(([type, group]) => (
        <section className="staff-panel staff-room-group" key={type}>
          <PanelTitle eyebrow="DANH SÁCH THEO HẠNG" title={type} />
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead>
                <tr>
                  <th>MÃ PHÒNG</th>
                  <th>GIÁ / ĐÊM</th>
                  <th>KHÁCH / GIƯỜNG</th>
                  <th>TRẠNG THÁI HOẠT ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {group.map((room) => {
                  const inactive = room.is_active === false
                  return (
                    <tr key={room.id}>
                      <td>
                        <strong>{room.name}</strong>
                        <small>{room.id}</small>
                      </td>
                      <td>
                        <strong>{money(room.price)}</strong>
                      </td>
                      <td>
                        {room.max_guests || '—'} khách
                        <small>{room.bed || 'Chưa nhập giường'}</small>
                      </td>
                      <td>
                        <span className={`status-pill ${inactive ? 'cancelled' : 'confirmed'}`}>
                          {inactive ? 'Inactive' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}

function RoomTypeCard({ type, rooms, group }) {
  const lowest = group.minPrice
  const highest = group.maxPrice
  const minCapacity = group.minCapacity
  const maxCapacity = group.maxCapacity
  return (
    <article className="staff-type-card">
      <strong>{type}</strong>
      <span>{rooms.length} phòng</span>
      <p>Tối đa {minCapacity === maxCapacity ? maxCapacity : `${minCapacity}–${maxCapacity}`} khách</p>
      <small>{lowest === highest ? money(lowest) : `${money(lowest)}–${money(highest)}`} / đêm</small>
      <small>{rooms.map((room) => room.name).join(' · ')}</small>
    </article>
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

function BookingDetail({ booking, rooms, close, update, onUndoSaved, working = false, inline = false }) {
  const [paid, setPaid] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => { setPaid(booking.deposit_paid || ''); setConfirmed(false) }, [booking.id])
  const roomNames = roomsIn(booking).map((id) => rooms.find((room) => String(room.id) === id)?.name || id)

  const panel = (
    <aside className={`staff-booking-detail ${inline ? 'inline' : ''}`}>
      {!inline && <button className="staff-icon-button detail-close" onClick={close}>×</button>}
      <span className="staff-eyebrow">CHI TIẾT DUYỆT ĐƠN</span>
      <h2>{booking.booking_code || String(booking.id).slice(0, 8)}</h2>
      <span className={`status-pill ${booking.status === 'cho_thanh_toan' ? 'pending' : 'confirmed'}`}>
        {statusName(booking.status)}
      </span>

      <section className="staff-detail-section">
        <h3>Thông tin khách hàng</h3>
        <strong>{booking.guest_name}</strong>
        <p>{booking.guest_phone || 'Chưa có số điện thoại'}<br />{booking.guest_email || 'Chưa có email'}</p>
        <p className="staff-preline">{booking.guest_note || 'Không có ghi chú khách.'}</p>
      </section>

      <section className="staff-detail-section">
        <h3>Thông tin đặt phòng</h3>
        <p>Phòng · {roomNames.join(', ') || 'Chưa gán phòng'}</p>
        <p>Nhận / trả · {dateText(booking.check_in)} — {dateText(booking.check_out)}</p>
        <p>{booking.nights ?? '—'} đêm · {booking.guests_count ?? '—'} khách</p>
      </section>

      <section className="staff-detail-section">
        <h3>Số tiền &amp; Thanh toán</h3>
        <p>Tiền phòng / đêm <strong>{money(booking.room_price)}</strong></p>
        <p>Tổng tiền <strong>{money(booking.total_price)}</strong></p>
        <p>Hình thức · {booking.payment_method || 'Chuyển khoản'}</p>
        <ReceiptLink path={booking.receipt_url} signUrl={signedManagerReceiptUrl} />
      </section>

      {booking.status === 'da_hoan_tac' && <section className="staff-detail-section">
        <p>Phải hoàn {money(undoRefundAmounts(booking).payable)} · Thực hoàn {money(undoRefundAmounts(booking).paid)}</p>
        {booking.refund_transaction_code && <p>Mã giao dịch {booking.refund_transaction_code}</p>}
      </section>}
      {booking.status === 'da_huy' && Number(booking.refund_amount) > 0 && <section className="staff-detail-section">
        <p>Tiền hoàn {money(booking.refund_amount)} · {refundStatusName(booking.refund_status)}</p>
        {booking.refund_transaction_code && <p>Mã giao dịch {booking.refund_transaction_code}</p>}
        {booking.refund_completed_at && <p>Hoàn lúc {new Date(booking.refund_completed_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>}
      </section>}
      {onUndoSaved && <UndoBookingActions key={booking.id} booking={booking} onSaved={onUndoSaved} />}
      {onUndoSaved && <CancelRefundActions key={`refund-${booking.id}`} booking={booking} onSaved={onUndoSaved} />}
      <div className="staff-detail-actions">
        {booking.status === 'cho_duyet_coc' && (
          <>
          <label className="staff-form-field">Tiền cọc đã đối chiếu (30% hoặc 100% tổng đơn)<input type="number" min="0" value={paid} onChange={(event) => setPaid(event.target.value)} /></label>
          <label className="staff-form-field"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Đã đối chiếu giao dịch ngân hàng</label>
          <button
            className="staff-button primary"
            disabled={working || !confirmed}
            onClick={() => update(booking, 'approve', paid)}
          >
            ✓ Duyệt thanh toán cọc
          </button>
          </>
        )}

        {booking.status === 'cho_duyet_coc' && (
          <button
            className="staff-button danger"
            disabled={working}
            onClick={() => update(booking, 'reject')}
          >
            Từ chối / Hủy đơn
          </button>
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

export function Revenue({ bookings, report, roomName, onSelect, period, draft, onDraftChange, onApplyPeriod, periodError, reportError }) {
  const excludedIds = new Set((report?.excludedBookings || []).map((item) => item.id))
  const confirmed = revenueBookings(bookings, report)
  const excluded = bookings.filter((booking) => excludedIds.has(booking.id))
  const value = report?.revenue ? money(report.revenue.tongDoanhThuHieuLuc) : '—'
  const pending = report?.revenue ? money(report.revenue.choThanhToan) : '—'
  const filename = period ? `bao-cao-doanh-thu_${period.from}_${period.to}.csv` : 'bao-cao-doanh-thu.csv'

  return (
    <>
      <div className="staff-page-heading">
        <div>
          <h1>Báo cáo doanh thu</h1>
          <p>Doanh thu theo ngày nhận phòng; lấp đầy theo đêm lưu trú trong kỳ.</p>
        </div>
        <button className="staff-button secondary" onClick={() => exportBookingsToExcel(confirmed, filename, roomName, revenueAmounts)}>
          ⬇ Xuất Excel
        </button>
      </div>

      {period && <section className="staff-panel" aria-label="Kỳ báo cáo">
        <form className="report-period-form" onSubmit={onApplyPeriod} noValidate>
          <label className="staff-form-field">Từ ngày<input type="date" value={draft.from} onChange={(e) => onDraftChange({ ...draft, from: e.target.value })} /></label>
          <label className="staff-form-field">Đến ngày (bao gồm)<input type="date" value={draft.to} onChange={(e) => onDraftChange({ ...draft, to: e.target.value })} /></label>
          <button className="staff-button primary" type="submit">Áp dụng</button>
        </form>
        {periodError && <p role="alert">{periodError}</p>}
        <p>Kỳ đã áp dụng: {dateText(period.from)} – {dateText(period.to)} (gồm cả hai ngày).</p>
        <p>Doanh thu tính toàn bộ đơn nhận phòng trong kỳ, không phải dòng tiền theo ngày thanh toán.</p>
      </section>}

      {reportError && <div className="staff-alert error report-calculation-error" role="alert">{reportError}</div>}

      <div className="staff-alert info">
        <strong>{excluded.length ? 'Báo cáo tạm tính từ đơn hợp lệ' : 'Dữ liệu doanh thu thực tế'}</strong>
        <span>{excluded.length ? `${excluded.length} đơn cần đối chiếu chưa được cộng vào báo cáo và file xuất.` : 'Tổng giá trị đơn đã xác nhận hoặc đã thanh toán thành công.'}</span>
      </div>

      <div className="staff-metrics">
        <Metric label={excluded.length ? 'Giá trị đơn hợp lệ (tạm tính)' : 'Tổng giá trị đơn hiệu lực'} value={value} detail={`${report?.revenue?.soDonHieuLuc ?? '—'} đơn đã xác nhận/hoàn tất`} />
        <Metric label="Chờ thanh toán cọc" value={pending} detail={`${report?.revenue?.soDonChoThanhToan ?? '—'} đơn`} />
        <Metric label="Đã hủy" value={bookings.filter(cancelled).length} detail="Không tính vào tổng doanh thu" />
        {period && <Metric label="Tỷ lệ lấp đầy trong kỳ" value={report?.occupancy ? `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(report.occupancy.tyLePhanTram)}%` : '—'} detail={report?.occupancy?.tongPhongDemKhaDung === 0 ? '0 đêm-phòng khả dụng: không có phòng đang mở bán.' : `${report?.occupancy?.soDemCoKhach ?? '—'}/${report?.occupancy?.tongPhongDemKhaDung ?? '—'} đêm-phòng; chỉ đơn đã xác nhận/nhận/trả phòng.`} />}
        <Metric label="Thu gốc" value={money(report?.revenue?.tongDaThu)} />
        <Metric label="Khoản phải hoàn" value={money(report?.refunds?.payable)} />
        <Metric label="Khoản thực hoàn" value={money(report?.refunds?.paid)} />
        <Metric label="Thực thu ròng" value={money(report?.refunds?.net)} />
      </div>

      <section className="staff-panel">
        <PanelTitle
          eyebrow="ĐƠN SINH DOANH THU (GỒM VẮNG MẶT)"
          title="Chi tiết đơn sinh doanh thu"
          action="⬇ Xuất Excel"
          onAction={() => exportBookingsToExcel(confirmed, filename, roomName, revenueAmounts)}
        />
        <BookingTable rows={confirmed} roomName={roomName} onSelect={onSelect} />
      </section>
      {excluded.length > 0 && <section className="staff-panel"><PanelTitle eyebrow="CẦN ĐỐI CHIẾU" title={`${excluded.length} đơn không tính vào doanh thu`} /><BookingTable rows={excluded} roomName={roomName} onSelect={onSelect} /></section>}
    </>
  )
}
