import { useEffect, useState } from 'react'
import StaffLoginPage from './pages/StaffLoginPage.jsx'
import StaffPortal from './pages/StaffPortal.jsx'

export default function App() {
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  const isPreview = hash === '#staff-preview'
  const [user, setUser] = useState(() => {
    if (isPreview) return { email: 'letan-demo@knockhomestay.vn' }
    try {
      const raw = localStorage.getItem('knock_staff_session') || sessionStorage.getItem('knock_staff_session')
      return raw ? JSON.parse(raw).user : null
    } catch { return null }
  })

  useEffect(() => {
    function handleHashChange() {
      if (window.location.hash === '#staff-preview') {
        setUser({ email: 'letan-demo@knockhomestay.vn' })
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  if (!user && !isPreview) {
    return (
      <StaffLoginPage
        onAuthenticated={(auth) => setUser(auth.user)}
        onPreviewStaff={() => setUser({ email: 'letan-demo@knockhomestay.vn' })}
      />
    )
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
                {screen === 'success' && (
                  <>
                    <div className="checkin-code"><img className="success-qr" src={decorativeCode} alt="Mã QR minh họa" /><div><strong>Mã nhận phòng minh họa: DEMO-2410</strong><p>Xuất trình mã nhận phòng khi đến homestay.</p></div></div>
                    <div style={{ marginTop: '16px', padding: '14px 16px', background: '#f5f2eb', border: '1px solid #e0ded5', textAlign: 'left', borderRadius: '2px' }}>
                      <strong style={{ display: 'block', fontSize: '13px', color: '#354c3e', marginBottom: '4px' }}>
                        ✉️ Mô phỏng đường dẫn gửi trong Email đặt phòng:
                      </strong>
                      <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#60685d' }}>
                        Khách có thể mở link này từ email để theo dõi hoặc thực hiện Hủy phòng &amp; Hoàn cọc.
                      </p>
                      <button
                        type="button"
                        className="secondary-button"
                        style={{ fontSize: '12px', padding: '6px 14px' }}
                        onClick={() => {
                          const code = bookingCode || 'KN-261024-084'
                          setCancellationInfo({ bookingCode: code, status: undefined })
                          window.location.hash = `/dat-phong/${code}/huy`
                          navigate('cancellation')
                        }}
                      >
                        Mở trang Hủy phòng &amp; Hoàn cọc (Figma) ↗
                      </button>
                    </div>
                  </>
                )}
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
