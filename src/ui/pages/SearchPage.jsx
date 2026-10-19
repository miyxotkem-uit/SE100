import { useEffect, useState } from 'react'
import RoomSearchForm from '../components/RoomSearchForm.jsx'
import heroRoom from '../assets/hero-room.png'
import gardenSide from '../assets/garden-side.png'
import porchSide from '../assets/porch-side.png'

const slides = [heroRoom, gardenSide, porchSide]

export default function SearchPage({ initialValues, onSearch, onPreviewEmpty, showNoRooms = false }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [isSearching, setIsSearching] = useState(false)

  function goToSlide(nextSlide) {
    if (nextSlide === activeSlide) return
    setActiveSlide(nextSlide)
  }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const timer = window.setTimeout(() => {
      setActiveSlide((current) => (current + 1) % slides.length)
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [activeSlide])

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
          <p className="intro-copy">Chọn ngày và số khách để xem các phòng còn trống. Mỗi phòng có sức chứa riêng; bạn có thể ghép nhiều phòng cho nhóm đông.</p>
          <div className="hero-highlights"><span>♧ <b>Không gian riêng</b></span><span>◇ <b>Đặt phòng trực tiếp</b></span></div>
        </div>
        <div className="hero-gallery">
          <div className="hero-photo-stack" role="group" aria-label="Ảnh không gian Knock">
            {slides.map((image, index) => {
              const relativePosition = (index - activeSlide + slides.length) % slides.length
              const position = relativePosition === 0 ? 'center' : relativePosition === 1 ? 'right' : 'left'
              const isActive = index === activeSlide
              return (
                <button
                  key={image}
                  type="button"
                  className={`search-carousel-card ${position}`}
                  aria-label={`Hiện ảnh ${index + 1}`}
                  aria-pressed={isActive}
                  onClick={() => goToSlide(index)}
                >
                  <img src={image} alt={isActive ? 'Phòng nghỉ Knock' : ''} />
                </button>
              )
            })}
          </div>
          <div className="hero-gallery-controls">
            <button type="button" aria-label="Ảnh trước" onClick={() => goToSlide((activeSlide + slides.length - 1) % slides.length)}>‹</button>
            <div className="hero-dots" aria-label={`Ảnh ${activeSlide + 1} trên ${slides.length}`}>
              {slides.map((_, i) => <button type="button" className={i === activeSlide ? 'selected' : ''} key={i} aria-label={`Xem ảnh ${i + 1}`} aria-current={i === activeSlide ? 'true' : undefined} onClick={() => goToSlide(i)} />)}
            </div>
            <button type="button" aria-label="Ảnh tiếp theo" onClick={() => goToSlide((activeSlide + 1) % slides.length)}>›</button>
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
        <aside className="info-banner"><span className="info-icon">i</span><div><strong>Điều chỉnh ngày hoặc sức chứa phòng</strong><p>Đang tìm phòng chứa được ít nhất {initialValues?.requiredCapacity ?? initialValues?.roomCapacity ?? 4} khách mỗi phòng.</p></div></aside>
      </section>}

      <aside className="info-banner">
        <span className="info-icon">i</span>
        <div><strong>Tìm theo sức chứa từng phòng</strong><p>Chọn số khách cần chứa tối thiểu là 2, 3 hoặc 4. Phòng có sức chứa lớn hơn cũng phù hợp. Sau khi chọn phòng, nhập lần lượt thông tin người lớn, trẻ em và yêu cầu đặc biệt.</p></div>
      </aside>
      {!showNoRooms && <button className="demo-preview-link" type="button" onClick={onPreviewEmpty}>Xem thử tình huống “chưa có phòng trống”</button>}
    </main>
  )
}
