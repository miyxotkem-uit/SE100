import { useCallback, useEffect, useRef, useState } from 'react'
import SiteHeader from './components/layout/SiteHeader.jsx'
import SiteFooter from './components/layout/SiteFooter.jsx'
import LandingHeader from './components/layout/LandingHeader.jsx'
import LandingFooter from './components/layout/LandingFooter.jsx'
import BookingLookupPage from './pages/BookingLookupPage.jsx'
import { BOOKING_LOOKUP_HASH, readBookingLookupOnReload, saveBookingLookup } from './booking-lookup-session.js'
import LandingPage from './pages/LandingPage.jsx'
import SearchPage from './pages/SearchPage.jsx'
import RoomResultsPage from './pages/RoomResultsPage.jsx'
import BookingPage from './pages/BookingPage.jsx'
import PaymentPage from './pages/PaymentPage.jsx'
import PolicyPage from './pages/PolicyPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import CancellationPage from './pages/CancellationPage/CancellationPage.jsx'
import { storedStaffUser } from './staff-client.js'
import StaffLoginPage from './pages/StaffLoginPage.jsx'
import StaffPortal from './pages/StaffPortal.jsx'
import ManagerLoginPage from './pages/ManagerLoginPage.jsx'
import ManagerPortal from './pages/ManagerPortal.jsx'
import ReviewPage from './pages/ReviewPage.jsx'
import { clearManagerSession, managerRole } from './manager-repository.js'
import { calculateBookingPrice } from './guest-pricing.js'
import { createReceiptPath, guestBookingClient, kiemTuoiDuLieuPhong } from './guest-booking-client.js'
import { createBookingRecord } from './booking-record.js'
import { toISODate } from './search-dates.js'
import { chayMotLuot, guiBienNhanMotLan, kiemDonVuaLuu, taoDonMotLan } from './booking-submit.js'
import decorativeCode from './assets/decorative-code.svg'
import './App.css'
import { duocPhepHuy, THOI_GIAN_GIU_MS } from '../domain/chinh-sach-dat-phong.ts'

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
  const adults = Number(guest?.adultsCount ?? search?.adults) || 1
  const children = Number(guest?.childrenCount ?? search?.children) || 0
  const { roomTotal, surchargeTotal, total } = calculateBookingPrice(rooms, guest.roomGuests, adults, children, nights)
  const money = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'
  return (
    <aside className="summary-card" aria-label="Tóm tắt khoảng nghỉ">
      <h2>Khoảng nghỉ của bạn</h2>
      <div className="summary-photos">
        {rooms.slice(0, 2).map((room) => <img src={room.image} alt={room.name} key={room.id} />)}
      </div>
      <div className="summary-details">
        {rooms.map((room) => <p key={room.id}>{room.name} · từ {money(room.price_min ?? room.price)} / đêm</p>)}
        {search?.checkIn && <p>Nhận: {search.checkIn} · 14:00</p>}
        {search?.checkOut && <p>Trả: {search.checkOut} · 12:00</p>}
        <p>{nights} đêm · {adults} người lớn · {children} trẻ em</p>
      </div>
      <div className="summary-costs">
        <p>Tiền phòng: {money(roomTotal)}</p>
        <p>Phụ thu theo số khách: {money(surchargeTotal)}</p>
        <p>Người lớn vượt chuẩn: {money(surchargeTotal)}</p>
        <strong>Tổng cộng: {money(total)}</strong>
      </div>
      <p className="summary-footnote">{adults} người lớn · {children} trẻ em. Phụ thu chỉ tính cho người lớn vượt chuẩn theo từng phòng.</p>
    </aside>
  )
}

function parseCancellationRoute() {
  const hash = window.location.hash || ''
  const search = window.location.search || ''

  const match = hash.match(/#\/(?:dat-phong|booking)\/([^/?#]+)\/(?:huy|cancel)/i)
  if (match) {
    try { return { isCancellation: true, bookingCode: decodeURIComponent(match[1]) } }
    catch { return { isCancellation: true, bookingCode: '' } }
  }

  if (hash.startsWith('#cancellation') || search.includes('cancellation')) {
    const queryStr = hash.includes('?') ? hash.split('?')[1] : (search.startsWith('?') ? search.slice(1) : '')
    const params = new URLSearchParams(queryStr)
    return {
      isCancellation: true,
      bookingCode: params.get('booking') || params.get('code') || '',
    }
  }

  return { isCancellation: false, bookingCode: '' }
}

function parseReviewRoute() {
  const hash = window.location.hash || ''
  if (!/^#review(?:\?|$)/.test(hash)) return { isReview: false, bookingCode: '' }
  const params = new URLSearchParams(hash.includes('?') ? hash.split('?')[1] : '')
  return { isReview: true, bookingCode: params.get('booking') || '', token: params.get('token') || '', demoPreview: params.get('demo') === '1' }
}

function storedManagerUser() {
  try {
    const raw = localStorage.getItem('knock_manager_session') || sessionStorage.getItem('knock_manager_session')
    const session = raw ? JSON.parse(raw) : null
    return managerRole(session?.user) && (Number(session.expires_at) > Date.now() || session.refresh_token) ? session.user : null
  } catch { return null }
}

export default function App() {
  const [staffRoute, setStaffRoute] = useState(() => window.location.hash)
  const [staffUser, setStaffUser] = useState(storedStaffUser)
  const [managerRoute, setManagerRoute] = useState(() => window.location.hash)
  const [managerUser, setManagerUser] = useState(storedManagerUser)
  const [screen, setScreen] = useState('home')
  const currentScreen = useRef('home')
  const [search, setSearch] = useState(null)
  const [selectedRooms, setSelectedRooms] = useState([])
  const searchRef = useRef(search)
  const selectedRoomsRef = useRef(selectedRooms)
  const confirmedBookingRef = useRef(null)
  const [guest, setGuest] = useState({ name: '', phone: '', email: '', note: '' })
  const [bookingDraft, setBookingDraft] = useState(guest)
  const confirmedGuestRef = useRef(guest)
  const bookingDraftRef = useRef(guest)
  const handleBookingDraftChange = useCallback((details) => {
    bookingDraftRef.current = details
    setBookingDraft(details)
  }, [])
  const pendingLookup = useRef(null)
  const lookupRoute = useRef(window.location.hash === BOOKING_LOOKUP_HASH)
  const [lookupCredentials, setLookupCredentials] = useState(readBookingLookupOnReload)
  const [bookingCode, setBookingCode] = useState('')
  const paymentMethod = 'bank'
  const [depositPercent, setDepositPercent] = useState(30)
  const [receipt, setReceipt] = useState(null)
  const [heldTotal, setHeldTotal] = useState(null)
  const uploadedReceiptRef = useRef(null)
  const [bookingFormVersion, setBookingFormVersion] = useState(0)
  const [holdStartedAt, setHoldStartedAt] = useState(null)
  const [bookingError, setBookingError] = useState('')
  const [saving, setSaving] = useState(false)
  const confirmingRef = useRef(false)
  const pendingCodeRef = useRef(null)
  const pendingPhoneRef = useRef('')
  const pendingRoomGuestsRef = useRef(null)
  // Điểm nối cho UI radio quyền lợi do người điều khiển bổ sung.
  const [benefit, setBenefit] = useState(null)
  const [focusRoomBookingAction, setFocusRoomBookingAction] = useState(false)
  const [cancellationCode, setCancellationCode] = useState(() => parseCancellationRoute().bookingCode)
  const showProgress = ['booking', 'payment', 'redirect', 'success', 'pending', 'failed', 'expired'].includes(screen)
  const canShowResults = screen === 'results' && search?.checkIn >= toISODate(new Date())
    && search?.checkOut > search?.checkIn

  useEffect(() => { searchRef.current = search }, [search])
  useEffect(() => { selectedRoomsRef.current = selectedRooms }, [selectedRooms])

  useEffect(() => {
    if (!readBookingLookupOnReload()) saveBookingLookup(null)

    const syncHash = () => {
      const hash = window.location.hash
      const isLookup = hash === BOOKING_LOOKUP_HASH
      if (isLookup !== lookupRoute.current) {
        lookupRoute.current = isLookup
        saveBookingLookup(null)
        setLookupCredentials(isLookup ? pendingLookup.current : null)
        pendingLookup.current = null
      }
      setStaffRoute(hash)
      setManagerRoute(hash)
    }
    const expireSession = () => {
      setStaffUser(null)
      window.location.hash = '#staff-login'
    }
    const expireManagerSession = () => { setManagerUser(null); window.location.hash = '#manager-login' }
    window.addEventListener('hashchange', syncHash)
    window.addEventListener('popstate', syncHash)
    window.addEventListener('staff-auth-expired', expireSession)
    window.addEventListener('manager-auth-expired', expireManagerSession)
    return () => {
      window.removeEventListener('hashchange', syncHash)
      window.removeEventListener('popstate', syncHash)
      window.removeEventListener('staff-auth-expired', expireSession)
      window.removeEventListener('manager-auth-expired', expireManagerSession)
    }
  }, [])

  useEffect(() => {
    if (staffRoute === '#staff-portal' && !storedStaffUser()) {
      setStaffUser(null)
      window.location.hash = '#staff-login'
    }
  }, [staffRoute])

  useEffect(() => {
    const route = parseCancellationRoute()
    const initialScreen = route.isCancellation ? 'cancellation' : 'home'
    if (route.isCancellation) {
      setCancellationCode(route.bookingCode)
    }
    currentScreen.current = initialScreen
    setScreen(initialScreen)
    window.history.replaceState({ ...window.history.state, knockScreen: initialScreen, knockPath: [initialScreen] }, '', window.location.href)

    function restoreScreen(event) {
      let nextScreen = event.state?.knockScreen ?? 'home'
      const paymentScreen = ['payment', 'redirect'].includes(nextScreen)
      if (paymentScreen || ['success', 'pending', 'failed', 'expired'].includes(nextScreen)) {
        const confirmed = confirmedBookingRef.current
        const currentSearch = searchRef.current
        const currentRooms = selectedRoomsRef.current
        const sameSearch = confirmed && currentSearch
          && ['checkIn', 'checkOut', 'nights'].every((key) => currentSearch[key] === confirmed.search[key])
        const sameRooms = confirmed && currentRooms.length === confirmed.roomIds.length
          && currentRooms.every((room, index) => room.id === confirmed.roomIds[index])
        let validPrice = false
        if (sameSearch && sameRooms) {
          try {
            calculateBookingPrice(currentRooms, confirmedGuestRef.current.roomGuests,
              confirmedGuestRef.current.adultsCount, confirmedGuestRef.current.childrenCount, currentSearch.nights)
            validPrice = true
          } catch { /* Đơn cũ không còn đủ dữ liệu để hiển thị giá. */ }
        }
        if (!validPrice || (paymentScreen
          && JSON.stringify(bookingDraftRef.current) !== JSON.stringify(confirmedGuestRef.current))) {
          nextScreen = validPrice ? 'booking' : currentSearch ? 'results' : 'search'
          const path = event.state?.knockPath ?? [nextScreen]
          window.history.replaceState({ ...event.state, knockScreen: nextScreen,
            knockPath: [...path.slice(0, -1), nextScreen] }, '', window.location.href)
        }
      }
      currentScreen.current = nextScreen
      setScreen(nextScreen)
    }

    function handleHashChange() {
      const nextRoute = parseCancellationRoute()
      if (nextRoute.isCancellation) {
        setCancellationCode(nextRoute.bookingCode)
        navigate('cancellation')
      }
    }

    window.addEventListener('popstate', restoreScreen)
    window.addEventListener('hashchange', handleHashChange)
    return () => {
      window.removeEventListener('popstate', restoreScreen)
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [screen])

  useEffect(() => {
    if (!['#home', '#stay', '#reviews', '#plan'].includes(staffRoute)) return undefined
    // A retained section hash must not override a later Find rooms action.
    if (currentScreen.current !== 'home') {
      navigate('home', { replace: true })
    }
    // Hash navigation can mount the landing page after the browser tried to scroll.
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(staffRoute.slice(1))?.scrollIntoView({ behavior: 'instant' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [staffRoute])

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

  function matchesHeldRoomsAndDates(held = confirmedBookingRef.current) {
    if (!held || !search || selectedRooms.length !== held.roomIds.length) return false
    const heldIds = new Set(held.roomIds.map(String))
    return selectedRooms.every((room) => heldIds.has(String(room.id)))
      && search.checkIn === held.search.checkIn
      && search.checkOut === held.search.checkOut
  }

  function confirmBooking(details) {
    return chayMotLuot(confirmingRef, async () => {
      setSaving(true)
      setBookingError('')
      const reuseHold = holdStartedAt && Date.now() < holdStartedAt + THOI_GIAN_GIU_MS
      try {
        const phone = details.phone.trim().replace(/\s+/g, '')
        if (reuseHold && phone !== confirmedGuestRef.current.phone) {
          throw new Error('Số điện thoại đã được khóa. Hãy hủy lượt giữ chỗ và đặt lại nếu muốn đổi số.')
        }
        let recoveredCreatedAt
        let recoveredScope
        async function recoverHold(code) {
          const heldPhone = pendingPhoneRef.current
          const previous = await guestBookingClient.findPendingHold(code, heldPhone)
          if (!previous) return false
          const createdAt = Date.parse(previous.created_at)
          if (previous.booking_code !== code || !Number.isFinite(createdAt) || createdAt > Date.now()) {
            throw new Error('Thông tin đơn vừa gửi chưa đầy đủ. Vui lòng thử lại.')
          }
          if (previous.status !== 'cho_thanh_toan' || Date.now() >= createdAt + THOI_GIAN_GIU_MS) {
            pendingCodeRef.current = null
            throw new Error('Lượt giữ chỗ trước đã kết thúc. Hãy xác nhận lại để tạo đơn mới.')
          }
          recoveredScope = {
            roomIds: Array.isArray(previous.room_ids) && previous.room_ids.length
              ? previous.room_ids : previous.room_id != null ? [previous.room_id] : [],
            search: { checkIn: previous.check_in, checkOut: previous.check_out },
            roomGuests: pendingRoomGuestsRef.current,
          }
          recoveredCreatedAt = createdAt
          confirmedBookingRef.current = recoveredScope
          confirmedGuestRef.current = { ...confirmedGuestRef.current, phone: heldPhone }
          const draft = { ...details, phone: heldPhone, adminOverrideCode: '' }
          bookingDraftRef.current = draft
          setBookingDraft(draft)
          setBookingCode(code)
          setHoldStartedAt(recoveredCreatedAt ?? createdAt)
          pendingCodeRef.current = null
          if (phone !== heldPhone) {
            throw new Error('Số điện thoại đã được khóa. Hãy hủy lượt giữ chỗ và đặt lại nếu muốn đổi số.')
          }
          return true
        }
        const luu = (code, create) => {
          if (create) {
            pendingPhoneRef.current = phone
            pendingRoomGuestsRef.current = details.roomGuests
          } else {
            const held = recoveredScope ?? confirmedBookingRef.current
            if (!matchesHeldRoomsAndDates(held)) {
              kiemTuoiDuLieuPhong(selectedRooms.map((room) => room.fetched_at))
            }
            const heldGuests = held?.roomGuests
            const sameAllocation = heldGuests?.length === details.roomGuests.length
              && details.roomGuests.every(({ roomId, adults, children }) => heldGuests.some(
                (room) => room.roomId === roomId && room.adults === adults && room.children === children,
              ))
            if (!sameAllocation) {
              throw new Error('Phân bổ khách theo phòng đã đổi. Hãy hủy lượt giữ chỗ và đặt lại.')
            }
          }
          return saveBookingToDatabase('cho_thanh_toan', { code, details, create })
        }
        const { saved, createdAt } = reuseHold
          ? { saved: await luu(bookingCode, false), createdAt: holdStartedAt }
          : await taoDonMotLan(pendingCodeRef, () => `KNOCK-${crypto.randomUUID()}`, { coDon: recoverHold, luu })
        if (reuseHold) kiemDonVuaLuu(saved)
        const confirmed = { ...details, adminOverrideCode: '' }
        confirmedGuestRef.current = confirmed
        bookingDraftRef.current = confirmed
        confirmedBookingRef.current = { roomIds: selectedRooms.map((room) => room.id),
          search: { ...search, adults: details.adultsCount, children: details.childrenCount },
          roomGuests: details.roomGuests }
        setGuest(confirmed)
        setBookingDraft(confirmed)
        setSearch((current) => ({ ...current, adults: details.adultsCount, children: details.childrenCount }))
        setBookingCode(saved.booking_code)
        setHeldTotal(Number.isFinite(Number(saved.total_price)) ? Number(saved.total_price) : null)
        setHoldStartedAt(recoveredCreatedAt ?? createdAt)
        navigate('payment')
      } catch (err) {
        setBookingError(err.message)
      } finally {
        setSaving(false)
      }
    })
  }

  function cancelHeldBooking() {
    return chayMotLuot(confirmingRef, async () => {
      const now = new Date()
      if (!holdStartedAt || now.getTime() >= holdStartedAt + THOI_GIAN_GIU_MS) return
      if (!duocPhepHuy('cho_thanh_toan', confirmedBookingRef.current?.search.checkIn ?? search?.checkIn, now)) {
        setBookingError('Chỉ được hủy trước 14:00 ngày nhận phòng.')
        return
      }
      if (!window.confirm('Hủy lượt giữ chỗ này? Phòng sẽ được mở lại cho khách khác.')) return
      setSaving(true)
      setBookingError('')
      try {
        await guestBookingClient.cancelHold(bookingCode, confirmedGuestRef.current.phone)
        const draft = { ...bookingDraftRef.current, phone: '', adminOverrideCode: '' }
        bookingDraftRef.current = draft
        confirmedGuestRef.current = draft
        confirmedBookingRef.current = null
        pendingCodeRef.current = null
        uploadedReceiptRef.current = null
        setGuest(draft)
        setBookingDraft(draft)
        setBookingCode('')
        setHoldStartedAt(null)
        setReceipt(null)
        setHeldTotal(null)
        setBenefit(null)
        setDepositPercent(30)
        setBookingFormVersion((version) => version + 1)
      } catch (err) {
        setBookingError(err.message)
      } finally {
        setSaving(false)
      }
    })
  }

  async function saveBookingToDatabase(status, { code = bookingCode, details = guest, create = false, receiptPath, receiptUploadId } = {}) {
    const record = { ...createBookingRecord({ rooms: selectedRooms, search, details, code, status,
      depositPercent, benefit, paymentMethod, receiptPath }), receipt_upload_id: receiptUploadId, room_allocations: details.roomGuests.map(({ roomId, adults, children }) => ({ roomId, soNguoiLon: adults, soTreEm: children })), rooms_fetched_at: selectedRooms.map((room) => room.fetched_at ?? null) }
    return guestBookingClient.save(record, { create })
  }

  async function finishPayment(expiryOnly = false) {
    return chayMotLuot(confirmingRef, async () => {
      if (saving) return
      const holdExpired = () => expiryOnly || !holdStartedAt || Date.now() >= holdStartedAt + THOI_GIAN_GIU_MS
      setSaving(true)
      setBookingError('')
      try {
        if (paymentMethod === 'bank' || uploadedReceiptRef.current?.patchStarted) {
          const saved = await guiBienNhanMotLan(uploadedReceiptRef, {
            code: bookingCode,
            file: receipt,
            hetHan: () => paymentMethod !== 'bank' || holdExpired(),
            taoDuongDan: createReceiptPath,
            taiLen: guestBookingClient.uploadReceipt,
            luu: (receiptPath, receiptUploadId) => saveBookingToDatabase('cho_duyet_coc', { receiptPath, receiptUploadId }),
            docLai: (code, path, uploadId) => guestBookingClient.findSubmittedReceipt(code, path, uploadId, guest.phone),
          })
          if (saved) {
            setHoldStartedAt(null)
            if (saved.status === 'cho_duyet_coc') navigate('pending')
            else if (saved.status === 'da_dat' || saved.status === 'da_tra_phong') navigate('success')
            else {
              setBookingError('Biên nhận đã được tiếp nhận, nhưng đơn đã kết thúc.')
              navigate('failed')
            }
            return
          }
        }
        navigate('expired')
      } catch (err) {
        setBookingError(err.message)
      } finally {
        setSaving(false)
      }
    })
  }

  function expirePayment() {
    if (confirmingRef.current) return false
    void finishPayment(true)
    return true
  }

  const reviewRoute = parseReviewRoute()
  if (reviewRoute.isReview) return <ReviewPage key={`${reviewRoute.bookingCode}:${reviewRoute.token}:${reviewRoute.demoPreview}`} bookingCode={reviewRoute.bookingCode} token={reviewRoute.token} demoPreview={reviewRoute.demoPreview} />

  if (['#manager-login', '#manager-portal', '#manager-preview'].includes(managerRoute)) {
    if (managerRoute === '#manager-preview') {
      return <ManagerPortal preview user={{ email: 'Xem thử' }} onLogout={() => { window.location.hash = '#manager-login' }} />
    }
    if (managerRoute === '#manager-login' || !managerUser) {
      return <ManagerLoginPage
        onAuthenticated={({ user }) => { setManagerUser(user); window.location.hash = '#manager-portal' }}
        onPreviewManager={() => { window.location.hash = '#manager-preview' }}
      />
    }
    return <ManagerPortal user={managerUser} onLogout={() => {
      clearManagerSession()
      setManagerUser(null)
      window.location.hash = '#manager-login'
    }} />
  }

  if (['#staff-login', '#staff-portal', '#staff-preview'].includes(staffRoute)) {
    if (staffRoute === '#staff-preview') {
      return <StaffPortal preview user={{ email: 'Xem thử' }} onLogout={() => { window.location.hash = '#staff-login' }} />
    }
    if (staffRoute === '#staff-login' || !staffUser || !storedStaffUser()) {
      return <StaffLoginPage
        onAuthenticated={({ user }) => { setStaffUser(user); window.location.hash = '#staff-portal' }}
        onPreviewStaff={() => { window.location.hash = '#staff-preview' }}
      />
    }
    return <StaffPortal user={staffUser} onLogout={() => {
      localStorage.removeItem('knock_staff_session')
      sessionStorage.removeItem('knock_staff_session')
      setStaffUser(null)
      window.location.hash = '#staff-login'
    }} />
  }

  if (staffRoute === BOOKING_LOOKUP_HASH) {
    return <BookingLookupPage initialCredentials={lookupCredentials} />
  }

  if (screen === 'cancellation') {
    return (
      <CancellationPage
        key={cancellationCode}
        bookingCode={cancellationCode}
        onBackToHome={() => navigate('home')}
        onContactClick={() => navigate('contact')}
      />
    )
  }

  return (
    <div className="page-shell" id="home">
      {screen === 'home'
        ? <LandingHeader onFindRooms={() => navigate('search')} />
        : <SiteHeader activeItem={screen === 'policy' ? 'policy' : screen === 'contact' ? 'contact' : 'rooms'} onHomeClick={() => navigate('home')} onRoomsClick={() => navigate('search')} onPolicyClick={openPolicy} onContactClick={() => navigate('contact')} />}
      <div className={`page-content ${screen === 'home' ? 'landing-frame' : 'flow-page'}`} key={screen}>
        {bookingError && <p className="search-error" role="alert">{bookingError}</p>}
        {saving && <p role="status">Đang lưu đơn đặt phòng…</p>}
        {showProgress && <Progress step={screen === 'booking' ? 2 : screen === 'payment' || screen === 'redirect' ? 3 : 4} />}

        {screen === 'home' && <LandingPage onFindRooms={() => navigate('search')} />}

        {screen === 'policy' && <PolicyPage onBackToSearch={() => backTo('search')} onContact={() => navigate('contact')} />}

        {screen === 'contact' && <ContactPage onBackToSearch={() => backTo('search')} onOpenPolicy={openPolicy} />}

        {screen === 'results' && !canShowResults && search?.checkIn && (
          <p className="search-error" role="status">Khoảng ngày tìm trước đó không còn hợp lệ. Vui lòng tìm phòng lại.</p>
        )}
        {(screen === 'search' || (screen === 'results' && !canShowResults)) && (
          <SearchPage initialValues={search} onSearch={(criteria) => {
            setSearch(criteria)
            setSelectedRooms([])
            navigate('results')
          }} onPreviewEmpty={() => navigate('empty')} />
        )}

        {canShowResults && (
          <RoomResultsPage search={search} onSearch={(criteria) => setSearch(criteria)} onBook={startBooking} focusBookingAction={focusRoomBookingAction} onFocusRestored={setFocusRoomBookingAction} />
        )}

        {screen === 'empty' && <SearchPage initialValues={search} showNoRooms onSearch={(criteria) => { setSearch(criteria); navigate('results') }} />}

        {screen === 'booking' && <BookingPage key={bookingFormVersion} rooms={selectedRooms} onCancelHold={cancelHeldBooking} canRecoverPendingHold={pendingCodeRef.current !== null} saving={saving} search={search} initialGuest={bookingDraft} holdExpiresAt={holdStartedAt ? holdStartedAt + THOI_GIAN_GIU_MS : null} freshnessHoldExpiresAt={holdStartedAt !== null && matchesHeldRoomsAndDates() ? holdStartedAt + THOI_GIAN_GIU_MS : null} heldPhone={confirmedGuestRef.current.phone} onDraftChange={handleBookingDraftChange} onBack={() => { setFocusRoomBookingAction(true); backTo('results') }} onContinue={confirmBooking} />}

        {(screen === 'payment' || screen === 'redirect') && (
          <PaymentPage rooms={selectedRooms} search={search} guest={guest} bookingCode={bookingCode} method={paymentMethod} heldTotal={heldTotal} depositPercent={depositPercent} onDepositPercentChange={(percent) => { setDepositPercent(percent); if (percent === 30) setBenefit(null) }} benefit={benefit} onBenefitChange={setBenefit} holdExpiresAt={holdStartedAt + THOI_GIAN_GIU_MS} saving={saving} receipt={receipt} onReceiptChange={setReceipt} onBack={() => backTo('booking')} onOpenPolicy={openPolicy} onFinish={finishPayment} onExpire={expirePayment} />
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
                <p>{screen === 'pending' ? `Biên nhận ${uploadedReceiptRef.current?.file?.name ?? ''} đã được tiếp nhận. Đơn chưa được xác nhận nhận phòng.` : screen === 'success' ? 'Hệ thống chưa hỗ trợ gửi xác nhận qua Email/SMS.' : screen === 'failed' ? 'Chưa có giao dịch thanh toán được xác nhận.' : 'Phòng không còn được giữ. Tình trạng phòng có thể thay đổi khi bạn tìm lại.'}</p>
                <strong>Mã đơn: {bookingCode}</strong>
                {screen === 'success' && (
                  <>
                    <div className="checkin-code"><img className="success-qr" src={decorativeCode} alt="Mã QR minh họa" /><div><strong>Mã nhận phòng minh họa: DEMO-2410</strong><p>Xuất trình mã nhận phòng khi đến homestay.</p></div></div>
                    {bookingCode && (
                      <button type="button" className="secondary-button" onClick={() => {
                        setCancellationCode(bookingCode)
                        window.location.hash = `/dat-phong/${encodeURIComponent(bookingCode)}/huy`
                        navigate('cancellation')
                      }}>
                        Hủy phòng &amp; Hoàn cọc
                      </button>
                    )}
                  </>
                )}
                {screen === 'failed' && <button className="primary-button wide-button" onClick={() => backTo('payment')}>Thử lại thanh toán qua VNPAY ↗</button>}
                {(screen === 'pending' || screen === 'success') && <button className="secondary-button wide-button" onClick={() => {
                  if (screen === 'success') {
                    navigate('search')
                  } else {
                    pendingLookup.current = { code: bookingCode, phone: guest.phone }
                    window.location.hash = BOOKING_LOOKUP_HASH
                  }
                }}>{screen === 'success' ? 'Về trang chủ' : 'Xem thông tin đơn'}</button>}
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
