import { useEffect, useState } from 'react'
import RoomSearchForm from '../components/RoomSearchForm.jsx'
import heroRoom from '../assets/hero-room.png'
import gardenSide from '../assets/garden-side.png'
import porchSide from '../assets/porch-side.png'

const slides = [heroRoom, gardenSide, porchSide]

export default function SearchPage({ initialValues, onSearch, onPreviewEmpty, showNoRooms = false }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [isSearching, setIsSearching] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length)
    }, 5000)

    return () => window.clearInterval(interval)
  }, [])

  function search(criteria) {
    setIsSearching(true)
    window.setTimeout(() => {
      setIsSearching(false)
      onSearch(criteria)
    }, 650)
  }

  return (
    <main className="search-page" id="rooms">
      <section className="welcome-hero">
        <div className="hero-copy">
          <p className="eyebrow">CHẠM VÀO MỘT KHOẢNG NGHỈ</p>
          <h1>Gõ cửa bình yên.<br />Ở lại cùng Knock.</h1>
          <p className="intro-copy">Bốn căn phòng riêng tư, một khu vườn thật xanh. Chọn một góc nhỏ cho chuyến đi cùng người thương.</p>
          <div className="hero-highlights"><span>♧ <b>Không gian riêng</b></span><span>◇ <b>Đặt phòng trực tiếp</b></span></div>
        </div>
        <div className="hero-gallery">
          <div className="hero-photo-stack">
            <img key={`left-${activeSlide}`} className="hero-photo-side left" src={slides[(activeSlide + 1) % slides.length]} alt="Góc vườn Knock" />
            <img key={`right-${activeSlide}`} className="hero-photo-side right" src={slides[(activeSlide + 2) % slides.length]} alt="Hiên nhà Knock" />
            <img key={`main-${activeSlide}`} className="hero-photo-main" src={slides[activeSlide]} alt="Phòng nghỉ Knock nhìn ra khu vườn" />
          </div>
          <div className="hero-gallery-controls">
            <button type="button" aria-label="Ảnh trước" onClick={() => setActiveSlide((activeSlide + slides.length - 1) % slides.length)}>‹</button>
            <div className="hero-dots" aria-label={`Ảnh ${activeSlide + 1} trên ${slides.length}`}>
              {slides.map((_, i) => <button type="button" className={i === activeSlide ? 'selected' : ''} key={i} aria-label={`Xem ảnh ${i + 1}`} onClick={() => setActiveSlide(i)} />)}
            </div>
            <button type="button" aria-label="Ảnh tiếp theo" onClick={() => setActiveSlide((activeSlide + 1) % slides.length)}>›</button>
          </div>
        </div>
      </section>

      <RoomSearchForm initialValues={initialValues} onSearch={search} isSearching={isSearching} />
      {isSearching && <aside className="search-loading" role="status"><span className="loading-spinner" /><div><strong>Đang tìm phòng trống…</strong><p>Vui lòng chờ trong giây lát.</p></div></aside>}

      {showNoRooms && <section className="no-rooms-panel">
        <span className="no-rooms-icon">▣</span>
        <h2>Chưa có phòng trống cho ngày bạn chọn.</h2>
        <p>Hãy thử đổi ngày nhận hoặc trả phòng, hoặc điều chỉnh số khách ở bộ lọc phía trên. Knock mong được đón bạn vào một dịp khác.</p>
        <button className="secondary-button" type="button" onClick={() => document.querySelector('.availability-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Thay đổi ngày ↗</button>
        <aside className="info-banner"><span className="info-icon">i</span><div><strong>Giữ nguyên số khách khi đổi ngày</strong><p>Bạn có thể tìm lại cho {initialValues?.adults ?? 4} người lớn, {initialValues?.children ?? 0} trẻ em.</p></div></aside>
      </section>}

      <aside className="info-banner">
        <span className="info-icon">i</span>
        <div><strong>Khoảng nghỉ theo nhịp của bạn</strong><p>Nook1–4 · Chọn ngày và số khách để xem phòng trống. Bạn có thể chọn nhiều căn phòng ở bước tiếp theo. Hình ảnh và dữ liệu minh họa.</p></div>
      </aside>
      {!showNoRooms && <button className="demo-preview-link" type="button" onClick={onPreviewEmpty}>Xem thử tình huống “chưa có phòng trống”</button>}
    </main>
  )
}
