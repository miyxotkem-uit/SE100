import { useEffect, useMemo, useState } from 'react'
import './StaffPortal.css'

const API = 'https://canlufoxuqllcbjquyjo.supabase.co/rest/v1'
const SUPABASE_URL = 'https://canlufoxuqllcbjquyjo.supabase.co'
const GUEST_ID_BUCKET = 'guest-identification'
const KEY = 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

function authenticatedHeaders(extra = {}) {
  let accessToken = ''
  try {
    const session = JSON.parse(localStorage.getItem('knock_manager_session') || sessionStorage.getItem('knock_manager_session') || '{}')
    accessToken = session.access_token || ''
  } catch { /* Dùng public key fallback nếu không có phiên */ }
  return { ...headers, ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...extra }
}

const MANAGER_NAV = [
  ['overview', 'Tổng quan', '⌂'],
  ['payments', 'Duyệt thanh toán', '◉'],
  ['rooms', 'Danh sách phòng', '▣'],
  ['revenue', 'Báo cáo doanh thu', '▥'],
]

const today = () => new Date().toLocaleDateString('sv-SE')
const money = (value) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`
const dateText = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : '—'
const roomsIn = (booking) => [...new Set([...(booking.room_ids || []), booking.room_id].filter(Boolean).map(String))]
const cancelled = (booking) => ['da_huy', 'huy', 'cancelled', 'canceled', 'expired'].includes(String(booking.status || '').toLowerCase())
const statusName = (status) => ({
  da_dat: 'Đã xác nhận',
  cho_thanh_toan: 'Chờ duyệt cọc',
  da_nhan_phong: 'Đang lưu trú',
  da_tra_phong: 'Đã trả phòng',
  da_huy: 'Đã hủy',
  huy: 'Đã hủy',
}[status] || status || 'Chưa rõ')

const activeOn = (booking, day) => !cancelled(booking) && booking.check_in <= day && booking.check_out > day
async function readTable(table, query) {
  const response = await fetch(`${API}/${table}?${query}`, { headers: authenticatedHeaders() })
  if (!response.ok) throw new Error(`Không đọc được ${table}: ${response.status} ${await response.text()}`)
  return response.json()
}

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

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [roomRows, bookingRows] = await Promise.all([
        readTable('rooms', 'select=*&order=id'),
        readTable('bookings', 'select=*&order=created_at.desc'),
      ])
      setRooms(roomRows || [])
      setBookings(bookingRows || [])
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

  const nav = MANAGER_NAV
  const title = nav.find(([key]) => key === tab)?.[1] || 'Tổng quan'
  const liveBookings = bookings.filter((booking) => !cancelled(booking))
  const arrivals = liveBookings.filter((booking) => booking.status === 'da_dat' && booking.check_in <= today())
  const departures = liveBookings.filter((booking) => booking.status === 'da_nhan_phong' && booking.check_out <= today())
  const roomsFreeToday = rooms.filter((room) => !liveBookings.some((booking) => roomsIn(booking).includes(String(room.id)) && activeOn(booking, today()))).length
  const pendingPayments = bookings.filter((booking) => booking.status === 'cho_thanh_toan')

  const filtered = useMemo(() => bookings.filter((booking) => {
    const text = `${booking.booking_code || ''} ${booking.guest_name || ''} ${booking.guest_phone || ''} ${booking.guest_email || ''}`.toLowerCase()
    return text.includes(search.toLowerCase())
  }), [bookings, search])

  const roomName = (id) => rooms.find((room) => String(room.id) === String(id))?.name || id
  const roomGroups = Object.entries(rooms.reduce((groups, room) => {
    const key = room.type || 'Chưa phân hạng'
    groups[key] ||= []
    groups[key].push(room)
    return groups
  }, {}))

  async function patchBooking(booking, patch, message) {
    if (preview) {
      setBookings((all) => all.map((item) => item.id === booking.id ? { ...item, ...patch } : item))
      setSelected((prev) => prev ? { ...prev, ...patch } : null)
      setNotice(message)
      return
    }
    setError('')
    setNotice('')
    try {
      const response = await fetch(`${API}/bookings?id=eq.${encodeURIComponent(booking.id)}`, {
        method: 'PATCH',
        headers: authenticatedHeaders({ Prefer: 'return=representation' }),
        body: JSON.stringify(patch),
      })
      if (!response.ok) throw new Error(await response.text())
      const rows = await response.json()
      const updated = rows[0] || { ...booking, ...patch }
      setBookings((all) => all.map((item) => item.id === booking.id ? updated : item))
      setSelected(updated)
      setNotice(message)
    } catch (err) {
      setError(`Không cập nhật được đơn: ${err.message}`)
    }
  }

  async function toggleRoomInactive(room) {
    const currentActive = room.is_active !== false
    const nextActive = !currentActive
    const msg = nextActive ? `Đã mở hoạt động phòng ${room.name} (Active).` : `Đã khóa phòng ${room.name} để bảo trì (Inactive).`

    if (preview) {
      setRooms((all) => all.map((item) => String(item.id) === String(room.id) ? { ...item, is_active: nextActive } : item))
      setNotice(msg)
      return
    }
    setError('')
    setNotice('')
    try {
      const response = await fetch(`${API}/rooms?id=eq.${encodeURIComponent(room.id)}`, {
        method: 'PATCH',
        headers: authenticatedHeaders({ Prefer: 'return=representation' }),
        body: JSON.stringify({ is_active: nextActive }),
      })
      if (!response.ok) throw new Error(await response.text())
      setRooms((all) => all.map((item) => String(item.id) === String(room.id) ? { ...item, is_active: nextActive } : item))
      setNotice(msg)
    } catch (err) {
      setError(`Không đổi được trạng thái phòng: ${err.message}`)
    }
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
    <div className={`staff-app ${preview ? 'staff-preview-mode' : ''}`}>
      {preview && (
        <div className="staff-preview-banner">
          <strong>ĐANG XEM THỬ</strong>
          <span>Dữ liệu đọc từ Supabase · Thao tác chỉ lưu trong phiên xem thử</span>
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
                    <Metric label="Đơn chờ duyệt cọc" value={`${pendingPayments.length} đơn`} detail={`Tổng ${money(pendingPayments.reduce((sum, b) => sum + (Number(b.total_price) || 0), 0))}`} tone="gold" />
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
                      <InfoCard label="Doanh thu tạm tính" value={money(liveBookings.reduce((sum, b) => sum + (Number(b.total_price) || 0), 0))} />
                      <InfoCard label="Tổng lượt đặt phòng" value={`${bookings.length} lượt đặt`} />
                      <InfoCard label="Tỷ lệ lấp đầy hôm nay" value={`${Math.round(((rooms.length - roomsFreeToday) / (rooms.length || 1)) * 100)}%`} />
                      <small>Số liệu quản trị theo thời gian thực.</small>
                    </section>
                  </div>

                  <div className="staff-grid-two room-status-layout">
                    <section className="staff-panel">
                      <PanelTitle eyebrow="QUẢN TRỊ TRẠNG THÁI PHÒNG" title={`${rooms.length} phòng`} />
                      <div className="staff-room-status-grid">
                        {rooms.map((room) => {
                          const booking = liveBookings.find((item) => roomsIn(item).includes(String(room.id)) && activeOn(item, today()))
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
                    <span className="staff-result-count">{filtered.filter((b) => b.status === 'cho_thanh_toan').length} đơn cần duyệt</span>
                  </div>

                  <div className="staff-bookings-layout">
                    <section className="staff-panel staff-booking-list-panel">
                      <PanelTitle eyebrow="CHỜ XÁC NHẬN" title="Danh sách đơn chờ thanh toán" />
                      <BookingTable
                        rows={filtered.filter((b) => b.status === 'cho_thanh_toan')}
                        roomName={roomName}
                        onSelect={setSelected}
                      />
                    </section>
                    {(selected || filtered.find((b) => b.status === 'cho_thanh_toan')) && (
                      <BookingDetail
                        inline
                        booking={selected || filtered.find((b) => b.status === 'cho_thanh_toan')}
                        rooms={rooms}
                        close={() => setSelected(null)}
                        update={patchBooking}
                      />
                    )}
                  </div>
                </>
              )}

              {/* TAB 3: DANH SÁCH PHÒNG & KHÓA PHÒNG (FR-07, FR-11) */}
              {tab === 'rooms' && (
                <>
                  <div className="staff-page-heading">
                    <div>
                      <h1>{roomMode === 'rooms' ? 'Danh sách phòng' : 'Hạng phòng'}</h1>
                      <p>{roomMode === 'rooms' ? 'Danh sách phòng, thông tin giá phòng và khóa/mở hoạt động phòng (Active/Inactive).' : 'Danh sách các hạng phòng cấu hình trong hệ thống.'}</p>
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
                      onToggleInactive={toggleRoomInactive}
                    />
                  ) : (
                    <section className="staff-panel">
                      <PanelTitle eyebrow="HẠNG PHÒNG" title="Nhóm phòng hiện có" />
                      <div className="staff-type-grid">
                        {roomGroups.map(([type, group]) => (
                          <RoomTypeCard key={type} type={type} rooms={group} />
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}

              {/* TAB 4: BÁO CÁO DOANH THU (FR-10) */}
              {tab === 'revenue' && (
                <Revenue
                  bookings={bookings}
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

function RoomDirectory({ rooms, liveBookings, onToggleInactive }) {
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
                  <th>THAO TÁC</th>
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
                      <td className="staff-room-actions">
                        <button
                          type="button"
                          className="staff-button secondary"
                          style={{ minHeight: '32px', padding: '0 10px', fontSize: '11px' }}
                          onClick={() => onToggleInactive(room)}
                        >
                          {inactive ? 'Chuyển sang Active' : 'Chuyển sang Inactive'}
                        </button>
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

function RoomTypeCard({ type, rooms }) {
  const prices = rooms.map((room) => Number(room.price) || 0)
  const capacities = rooms.map((room) => Number(room.max_guests) || 0)
  const lowest = Math.min(...prices)
  const highest = Math.max(...prices)
  const minCapacity = Math.min(...capacities)
  const maxCapacity = Math.max(...capacities)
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

function BookingDetail({ booking, rooms, close, update, inline = false }) {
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
        {booking.receipt_url && (
          <p>
            <a href={booking.receipt_url} target="_blank" rel="noreferrer" style={{ color: '#354c3e', fontWeight: 600 }}>
              Xem ảnh biên nhận thanh toán ↗
            </a>
          </p>
        )}
      </section>

      <div className="staff-detail-actions">
        {booking.status === 'cho_thanh_toan' && (
          <button
            className="staff-button primary"
            onClick={() => update(booking, { status: 'da_dat' }, `Đã duyệt thanh toán thành công cho đơn ${booking.booking_code || booking.id}.`)}
          >
            ✓ Duyệt thanh toán cọc
          </button>
        )}

        {!cancelled(booking) && (
          <button
            className="staff-button danger"
            onClick={() => update(booking, { status: 'da_huy' }, 'Đã từ chối và hủy đơn đặt phòng.')}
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

function Revenue({ bookings, roomName, onSelect }) {
  const confirmed = bookings.filter((booking) => !cancelled(booking) && ['da_dat', 'da_nhan_phong', 'da_tra_phong'].includes(booking.status))
  const value = confirmed.reduce((sum, booking) => sum + (Number(booking.total_price) || 0), 0)
  const pending = bookings.filter((booking) => booking.status === 'cho_thanh_toan').reduce((sum, booking) => sum + (Number(booking.total_price) || 0), 0)

  return (
    <>
      <div className="staff-page-heading">
        <div>
          <h1>Báo cáo doanh thu</h1>
          <p>Tổng hợp giá trị các đơn đặt phòng và dòng tiền theo thời gian thực.</p>
        </div>
        <button className="staff-button secondary" onClick={() => exportBookingsToExcel(confirmed, 'bao-cao-doanh-thu.csv', roomName)}>
          ⬇ Xuất Excel
        </button>
      </div>

      <div className="staff-alert info">
        <strong>Dữ liệu doanh thu thực tế</strong>
        <span>Tổng giá trị đơn đã xác nhận hoặc đã thanh toán thành công.</span>
      </div>

      <div className="staff-metrics">
        <Metric label="Tổng giá trị đơn hiệu lực" value={money(value)} detail={`${confirmed.length} đơn đã xác nhận/hoàn tất`} />
        <Metric label="Chờ thanh toán cọc" value={money(pending)} detail={`${bookings.filter((b) => b.status === 'cho_thanh_toan').length} đơn`} />
        <Metric label="Đã hủy" value={bookings.filter(cancelled).length} detail="Không tính vào tổng doanh thu" />
      </div>

      <section className="staff-panel">
        <PanelTitle
          eyebrow="TỔNG HỢP ĐƠN HIỆU LỰC"
          title="Chi tiết đơn sinh doanh thu"
          action="⬇ Xuất Excel"
          onAction={() => exportBookingsToExcel(confirmed, 'bao-cao-doanh-thu.csv', roomName)}
        />
        <BookingTable rows={confirmed} roomName={roomName} onSelect={onSelect} />
      </section>
    </>
  )
}
