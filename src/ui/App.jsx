import { useEffect, useRef, useState } from 'react'
import SiteHeader from './components/layout/SiteHeader.jsx'
import SiteFooter from './components/layout/SiteFooter.jsx'
import LandingHeader from './components/layout/LandingHeader.jsx'
import LandingFooter from './components/layout/LandingFooter.jsx'
import LandingPage from './pages/LandingPage.jsx'
import SearchPage from './pages/SearchPage.jsx'
import RoomResultsPage from './pages/RoomResultsPage.jsx'
import BookingPage from './pages/BookingPage.jsx'
import PaymentPage from './pages/PaymentPage.jsx'
import PolicyPage from './pages/PolicyPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import { getGuestSurcharge } from './guest-pricing.js'
import decorativeCode from './assets/decorative-code.svg'
import './App.css'

const steps = ['Tìm phòng', 'Thông tin', 'Thanh toán', 'Hoàn tất']

function Progress({ step }) {
  return (
    <nav className="flow-progress" aria-label="Tiến trình đặt phòng">
      {steps.map((label, index) => (
        <span className={index + 1 === step ? 'flow-step active' : 'flow-step'} key={label}>
          <span className="flow-step-number" aria-hidden="true">{index + 1}</span>
          <span className="flow-step-label">{label}</span>
          {index < steps.length - 1 && <span className="progress-arrow">→</span>}
        </span>
      ))}
    </nav>
  )
}

function BookingSummary({ rooms, search, guest }) {
  const nights = Math.max(search?.nights ?? 1, 1)
  const roomTotal = rooms.reduce((sum, room) => sum + room.price, 0) * nights
  const adults = guest?.adultGuests?.length || Number(search?.adults) || 1
  const surcharge = getGuestSurcharge(rooms, adults, guest?.children || [])
  const surchargeTotal = surcharge.total * nights
  const total = roomTotal + surchargeTotal
  const money = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'
  return (
    <aside className="summary-card" aria-label="Tóm tắt khoảng nghỉ">
      <h2>Khoảng nghỉ của bạn</h2>
      <div className="summary-photos">
        {rooms.slice(0, 2).map((room) => <img src={room.image} alt={room.name} key={room.id} />)}
      </div>
      <div className="summary-details">
        {rooms.map((room) => <p key={room.id}>{room.name} · từ {money(room.price_min ?? room.price)} / đêm</p>)}
        <p>Nhận: {search?.checkIn ?? '24/10/2026'} · 14:00</p>
        <p>Trả: {search?.checkOut ?? '25/10/2026'} · 12:00</p>
        <p>{nights} đêm · {adults} người lớn · {guest?.children?.length ?? search?.children ?? 0} trẻ em</p>
      </div>
      <div className="summary-costs">
        <p>Tiền phòng: {money(roomTotal)}</p>
        <p>Phụ thu theo số khách: {money(surchargeTotal)}</p>
        <p>Người lớn vượt chuẩn: {money(surcharge.adultFee * nights)} · Trẻ em: {money((surcharge.childFee + surcharge.teenFee) * nights)}</p>
        <strong>Tổng cộng: {money(total)}</strong>
      </div>
      <p className="summary-footnote">{adults} người lớn · {guest?.children?.length ?? search?.children ?? 0} trẻ em. Giá đã tạm tính phụ thu theo khai báo.</p>
    </aside>
  )
}

export default function App() {
  const [screen, setScreen] = useState('home')
  const currentScreen = useRef('home')
  const redirectTimer = useRef(null)
  const [search, setSearch] = useState(null)
  const [selectedRooms, setSelectedRooms] = useState([])
  const [guest, setGuest] = useState({ name: '', phone: '', email: '', note: '' })
  const [bookingCode, setBookingCode] = useState('DEMO-KNOCK-2410')
  const [paymentMethod, setPaymentMethod] = useState('vnpay')
  const [depositPercent, setDepositPercent] = useState(30)
  const [receipt, setReceipt] = useState(null)
  const [focusRoomBookingAction, setFocusRoomBookingAction] = useState(false)
  const showProgress = ['booking', 'payment', 'redirect', 'success', 'pending', 'failed', 'expired'].includes(screen)

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, knockScreen: 'home', knockPath: ['home'] }, '', window.location.href)

    function restoreScreen(event) {
      const nextScreen = event.state?.knockScreen ?? 'home'
      currentScreen.current = nextScreen
      setScreen(nextScreen)
    }

    window.addEventListener('popstate', restoreScreen)
    return () => window.removeEventListener('popstate', restoreScreen)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [screen])

  useEffect(() => {
    if (screen !== 'redirect' && redirectTimer.current !== null) {
      window.clearTimeout(redirectTimer.current)
      redirectTimer.current = null
    }
  }, [screen])

  function navigate(nextScreen, { replace = false } = {}) {
    if (nextScreen === currentScreen.current) return

    const currentPath = window.history.state?.knockPath ?? [currentScreen.current]
    const nextPath = replace ? [...currentPath.slice(0, -1), nextScreen] : [...currentPath, nextScreen]
    const method = replace ? 'replaceState' : 'pushState'
    window.history[method]({ ...window.history.state, knockScreen: nextScreen, knockPath: nextPath }, '', window.location.href)
    currentScreen.current = nextScreen
    setScreen(nextScreen)
  }

  function backTo(targetScreen) {
    const currentPath = window.history.state?.knockPath ?? [currentScreen.current]
    const targetIndex = currentPath.lastIndexOf(targetScreen, currentPath.length - 2)
    if (targetIndex >= 0) {
      window.history.go(targetIndex - currentPath.length + 1)
      return
    }
    navigate(targetScreen, { replace: true })
  }

  function openPolicy() {
    navigate('policy')
  }

  function startBooking(rooms) {
    setSelectedRooms(rooms)
    navigate('booking')
  }

  function confirmBooking(details) {
    setGuest(details)
    setSearch((current) => ({ ...current, adults: details.adultGuests.length, children: details.children.length }))
    const code = `KNOCK-${Date.now().toString().slice(-4)}`
    setBookingCode(code)
    navigate('payment')
  }

  async function saveBookingToDatabase(status = 'da_dat') {
    try {
      const nights = Math.max(search?.nights ?? 1, 1)
      const total = selectedRooms.reduce((sum, room) => sum + (Number(room.price) || 0), 0) * nights
      const primaryRoom = selectedRooms[0]

      const record = {
        booking_code: bookingCode || `KNOCK-${Date.now().toString().slice(-4)}`,
        room_id: primaryRoom?.id || null,
        room_ids: selectedRooms.map((r) => r.id),
        guest_name: guest?.adultGuests?.[0]?.name || guest?.name || 'Khách',
        guest_phone: guest?.phone || '',
        guest_email: guest?.email || '',
        guest_note: [
          guest?.note,
          ...(guest?.adultGuests || []).map((person, index) => `Người lớn ${index + 1}: ${person.name}`),
          ...(guest?.children || []).map((person, index) => `Trẻ em ${index + 1}: ${person.name}, ${person.age} tuổi`),
        ].filter(Boolean).join('\n'),
        check_in: search?.checkIn || new Date().toISOString().slice(0, 10),
        check_out: search?.checkOut || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        guests_count: (Number(search?.adults) || 1) + (Number(search?.children) || 0),
        room_price: Number(primaryRoom?.price) || 0,
        nights,
        total_price: total + (Number(guest?.surchargePerNight) || 0) * nights,
        payment_method: paymentMethod || 'vnpay',
        status
      }

      await fetch('https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/bookings', {
        method: 'POST',
        headers: {
          apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
          Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(record)
      })
    } catch (err) {
      console.error('Lỗi khi lưu đơn vào CSDL Supabase:', err)
    }
  }

  function finishPayment() {
    saveBookingToDatabase(paymentMethod === 'bank' ? 'cho_thanh_toan' : 'da_dat')
    if (paymentMethod === 'bank') {
      navigate('pending')
      return
    }
    navigate('redirect')
    redirectTimer.current = window.setTimeout(() => {
      redirectTimer.current = null
      navigate('success', { replace: true })
    }, 1400)
  }

  return (
    <div className="page-shell" id="home">
      {screen === 'home'
        ? <LandingHeader onFindRooms={() => navigate('search')} />
        : <SiteHeader activeItem={screen === 'policy' ? 'policy' : screen === 'contact' ? 'contact' : 'rooms'} onHomeClick={() => navigate('home')} onRoomsClick={() => navigate('search')} onPolicyClick={openPolicy} onContactClick={() => navigate('contact')} />}
      <div className={`page-content ${screen === 'home' ? 'landing-frame' : 'flow-page'}`} key={screen}>
        {showProgress && <Progress step={screen === 'booking' ? 2 : screen === 'payment' || screen === 'redirect' ? 3 : 4} />}

        {screen === 'home' && <LandingPage onFindRooms={() => navigate('search')} />}

        {screen === 'policy' && <PolicyPage onBackToSearch={() => backTo('search')} onContact={() => navigate('contact')} />}

        {screen === 'contact' && <ContactPage onBackToSearch={() => backTo('search')} onOpenPolicy={openPolicy} />}

        {screen === 'search' && (
          <SearchPage initialValues={search} onSearch={(criteria) => {
            setSearch(criteria)
            setSelectedRooms([])
            navigate('results')
          }} onPreviewEmpty={() => navigate('empty')} />
        )}

        {screen === 'results' && (
          <RoomResultsPage search={search} onSearch={(criteria) => setSearch(criteria)} onBook={startBooking} focusBookingAction={focusRoomBookingAction} onFocusRestored={setFocusRoomBookingAction} />
        )}

        {screen === 'empty' && <SearchPage initialValues={search} showNoRooms onSearch={(criteria) => { setSearch(criteria); navigate('results') }} />}

        {screen === 'booking' && <BookingPage rooms={selectedRooms} search={search} initialGuest={guest} onDraftChange={setGuest} onBack={() => { setFocusRoomBookingAction(true); backTo('results') }} onContinue={confirmBooking} />}

        {(screen === 'payment' || screen === 'redirect') && (
          <PaymentPage rooms={selectedRooms} search={search} guest={guest} bookingCode={bookingCode} method={paymentMethod} onMethodChange={setPaymentMethod} depositPercent={depositPercent} onDepositPercentChange={setDepositPercent} receipt={receipt} onReceiptChange={setReceipt} onBack={() => backTo('booking')} onOpenPolicy={openPolicy} onFinish={finishPayment} onFail={() => navigate('failed')} onExpire={() => navigate('expired')} isRedirecting={screen === 'redirect'} />
        )}

        {(screen === 'success' || screen === 'pending' || screen === 'failed' || screen === 'expired') && (
          <section className={`outcome-page outcome-${screen}`}>
            <p className="eyebrow">BƯỚC 4/4 · KẾT QUẢ</p>
            <h1>{screen === 'success' ? 'Đặt phòng thành công. Hẹn bạn ở Knock!' : screen === 'pending' ? 'Biên nhận đã được gửi.' : screen === 'failed' ? 'Thanh toán chưa thành công.' : 'Thời gian giữ phòng đã kết thúc.'}</h1>
            <p className="intro-copy">{screen === 'success' ? 'Khoảng nghỉ của bạn đã được xác nhận trong luồng minh họa. Cảm ơn bạn đã chọn Knock.' : screen === 'pending' ? 'Chủ nhà/quản lý sẽ kiểm tra biên nhận trước khi xác nhận đơn.' : screen === 'failed' ? 'Bạn có thể thử lại khi thời gian giữ phòng vẫn còn.' : 'Đừng lo, bạn có thể tìm lại những phòng đang trống cho chuyến đi của mình.'}</p>
            <div className="outcome-layout">
              <div className="outcome-main card-panel">
                <span className="outcome-symbol">{screen === 'success' ? '✓' : screen === 'pending' ? '◷' : screen === 'failed' ? '×' : '◴'}</span>
                <p className={`status-badge status-${screen}`}>{screen === 'success' ? 'Đã thanh toán' : screen === 'pending' ? 'Chờ duyệt' : screen === 'failed' ? 'Đang giữ phòng' : 'Hết hạn'}</p>
                <h2>{screen === 'success' ? 'Thanh toán VNPAY thành công' : screen === 'pending' ? 'Đang chờ chủ nhà/quản lý duyệt đơn' : screen === 'failed' ? 'Thanh toán thất bại, vui lòng thử lại.' : 'Đơn đặt phòng đã quá hạn 15 phút giữ phòng.'}</h2>
                <p>{screen === 'pending' ? `Ảnh biên nhận ${receipt?.name ?? 'biên-nhan-minh-hoa.png'} đã được tiếp nhận. Đơn chưa được xác nhận nhận phòng.` : screen === 'success' ? 'Đã gửi Email/SMS xác nhận trong bản minh họa.' : screen === 'failed' ? 'Chưa có giao dịch thanh toán được xác nhận.' : 'Phòng không còn được giữ. Tình trạng phòng có thể thay đổi khi bạn tìm lại.'}</p>
                <strong>Mã đơn minh họa: {bookingCode}</strong>
                <p className="demo-note">Trạng thái minh họa · Không có giao dịch hoặc bản ghi thanh toán thật.</p>
                {screen === 'success' && <div className="checkin-code"><img className="success-qr" src={decorativeCode} alt="Mã QR minh họa" /><div><strong>Mã nhận phòng minh họa: DEMO-2410</strong><p>Xuất trình mã nhận phòng khi đến homestay.</p></div></div>}
                {screen === 'failed' && <button className="primary-button wide-button" onClick={() => backTo('payment')}>Thử lại thanh toán qua VNPAY ↗</button>}
                {(screen === 'pending' || screen === 'success') && <button className="secondary-button wide-button" onClick={() => navigate('search')}>{screen === 'success' ? 'Về trang chủ' : 'Xem thông tin đơn'}</button>}
                {screen === 'expired' && <button className="primary-button wide-button" onClick={() => navigate('search')}>Tìm phòng lại ↗</button>}
              </div>
              <BookingSummary rooms={selectedRooms} search={search} guest={guest} />
            </div>
          </section>
        )}
      </div>
      {screen === 'home' ? <LandingFooter onFindRooms={() => navigate('search')} /> : <SiteFooter />}
    </div>
  )
}
