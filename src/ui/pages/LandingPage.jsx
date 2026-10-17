import { useEffect, useRef, useState } from 'react'
import './LandingPage.css'
import heroVisible from '../assets/landing-hero-visible.png'
import heroHidden from '../assets/landing-hero-hidden.png'
import storyLiving from '../assets/landing-story-living.png'
import storyBedroom from '../assets/landing-story-bedroom.png'
import roomPhotograph from '../assets/landing-room-photograph.png'
import amenityGarden from '../assets/landing-amenity-garden.png'
import amenityCommon from '../assets/landing-amenity-common.png'
import amenityPrivate from '../assets/landing-amenity-private.png'
import amenityKitchen from '../assets/landing-amenity-kitchen.png'
import ratesBackground from '../assets/landing-rates-bg.png'
import guestVoicesBackground from '../assets/landing-guest-voices-bg.png'
import arrowIcon from '../assets/landing-arrow-up-right.svg'
import landingIcon from '../assets/landing-icon.svg'
import chevronLeft from '../assets/landing-chevron-left.svg'
import chevronRight from '../assets/landing-chevron-right.svg'
import galleryIcon from '../assets/landing-gallery-icon.svg'
import starIcon from '../assets/landing-star.svg'

const heroSlides = [heroVisible, heroHidden, roomPhotograph]
const roomPhotos = [
  { image: heroVisible, room: 'Nook 1', alt: 'Nook 1 nhìn ra khoảng xanh' },
  { image: heroHidden, room: 'Nook 1', alt: 'Một góc nghỉ khác của Nook 1' },
  { image: roomPhotograph, room: 'Nook 2', alt: 'Nook 2 hướng ra biển' },
]

const amenities = [
  { image: amenityGarden, title: 'Góc xanh', copy: 'Một chỗ ngồi ngoài trời để nhâm nhi và trò chuyện.' },
  { image: amenityCommon, title: 'Không gian chung', copy: 'Ngồi lại bên nhau, không cần một lịch trình vội.' },
  { image: amenityPrivate, title: 'Góc nghỉ riêng', copy: 'Dành một khoảng lặng cho giấc ngủ và những trang sách.' },
  { image: amenityKitchen, title: 'Bếp & bàn ăn', copy: 'Một gợi ý cho những bữa ăn giản dị cùng nhau.' },
]

const reviews = [
  { initials: 'N.A', name: 'Nguyễn Anh', text: 'Tôi đã được chào đón rất nồng nhiệt. Phòng sạch sẽ, tiện nghi và rất yên tĩnh. Sẽ quay lại ạ.' },
  { initials: 'L.T', name: 'Lê Thu', text: 'Không gian ấm cúng, ánh sáng tự nhiên tốt. Vị trí thuận tiện cho việc di chuyển. Cảm ơn Knock Homestay!' },
  { initials: 'H.Đ', name: 'Huy Đạt', text: 'Dịch vụ chu đáo, phòng ốc sạch sẽ. Khách sạn gần trung tâm nên rất tiện cho việc đi lại. Rất hài lòng!' },
]

function TextLink({ href, children, gold = false }) {
  return (
    <a className={`landing-text-link${gold ? ' gold' : ''}`} href={href}>
      {children}<img src={arrowIcon} alt="" />
    </a>
  )
}

export default function LandingPage({ onFindRooms }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [previousSlide, setPreviousSlide] = useState(null)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [stayTab, setStayTab] = useState('overview')
  const [inquirySent, setInquirySent] = useState(false)
  const transitionTimer = useRef(null)

  function goToSlide(nextSlide) {
    if (nextSlide === activeSlide) return
    setPreviousSlide(activeSlide)
    setActiveSlide(nextSlide)
    setIsTransitioning(false)
    window.requestAnimationFrame(() => setIsTransitioning(true))
    window.clearTimeout(transitionTimer.current)
    transitionTimer.current = window.setTimeout(() => {
      setPreviousSlide(null)
      setIsTransitioning(false)
    }, 750)
  }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setTimeout(() => goToSlide((activeSlide + 1) % heroSlides.length), 8200)
    return () => window.clearTimeout(timer)
  }, [activeSlide])

  useEffect(() => () => window.clearTimeout(transitionTimer.current), [])

  function submitInquiry(event) {
    event.preventDefault()
    setInquirySent(true)
  }

  return (
    <main className="landing-page">
      <section className="landing-hero" aria-labelledby="landing-title">
        <img className="landing-hero-background" src={heroSlides[activeSlide]} alt="" />
        {previousSlide !== null && <img className={`landing-hero-background landing-hero-background-outgoing${isTransitioning ? ' is-transitioning' : ''}`} src={heroSlides[previousSlide]} alt="" />}
        <div className="landing-hero-shade" />
        <div className="landing-hero-copy">
          <p className="landing-eyebrow">KNOCK HOMESTAY</p>
          <h1 id="landing-title">Gõ cửa một<br />khoảng<br />bình yên.</h1>
          <p className="landing-hero-description">Tạm gác nhịp vội. Dành cho mình một khoảng nghỉ, một góc nhỏ và những ngày thật chậm cùng Knock.</p>
          <a className="landing-button" href="#stay">Khám phá chỗ ở <img src={landingIcon} alt="" /></a>
        </div>
        <div className="landing-hero-gallery" aria-label="Ảnh không gian Knock">
          <div className="landing-hero-images">
            {heroSlides.map((image, index) => {
              const relativePosition = (index - activeSlide + heroSlides.length) % heroSlides.length
              const position = relativePosition === 0 ? 'center' : relativePosition === 1 ? 'right' : 'left'
              return (
                <button
                  key={image}
                  className={`landing-carousel-card ${position}`}
                  type="button"
                  aria-label={`Hiện ảnh ${index + 1}`}
                  aria-pressed={index === activeSlide}
                  onClick={() => goToSlide(index)}
                >
                  <img src={image} alt={index === activeSlide ? 'Không gian nghỉ tại Knock' : ''} />
                </button>
              )
            })}
          </div>
          <div className="landing-carousel-controls">
            <button type="button" aria-label="Ảnh trước" onClick={() => goToSlide((activeSlide + heroSlides.length - 1) % heroSlides.length)}><img src={chevronLeft} alt="" /></button>
            <div className="landing-carousel-dots" aria-label={`Ảnh ${activeSlide + 1} trên ${heroSlides.length}`}>
              {heroSlides.map((_, index) => <button key={index} type="button" className={index === activeSlide ? 'active' : ''} aria-label={`Xem ảnh ${index + 1}`} aria-current={index === activeSlide ? 'true' : undefined} onClick={() => goToSlide(index)} />)}
            </div>
            <button type="button" aria-label="Ảnh tiếp theo" onClick={() => goToSlide((activeSlide + 1) % heroSlides.length)}><img src={chevronRight} alt="" /></button>
          </div>
        </div>
      </section>

      <section className="landing-story landing-section" id="about">
        <p className="landing-eyebrow">CHÀO BẠN, ĐÂY LÀ KNOCK</p>
        <div className="story-row first">
          <img src={storyLiving} alt="Phòng khách ấm cúng tại Knock" />
          <div className="story-copy">
            <h2>Không chỉ là nơi ở.<br />Là lúc bạn được thảnh thơi.</h2>
            <p>Có những chuyến đi không cần một lịch trình kín. Chỉ cần một nơi để ngủ ngon, đọc vài trang sách và ngồi bên nhau lâu hơn một chút.</p>
            <h3>Phòng khách ấm cúng — nơi những câu chuyện dài bắt đầu</h3>
            <p>Một không gian sống ấm áp, đủ rộng để cùng nhau trò chuyện, đủ yên tĩnh để bạn chìm vào một cuốn sách hay và đủ ấm áp để cảm nhận sự dễ chịu trong từng khoảnh khắc.</p>
          </div>
        </div>
        <div className="story-divider" />
        <div className="story-row second">
          <div className="story-copy">
            <p>Knock mở lời cho một kỳ nghỉ như thế: nhẹ nhàng, gần gũi và có đủ khoảng riêng để bạn tìm lại nhịp của mình.</p>
            <h3>Phòng ngủ ấm cúng — nơi giấc ngủ ngon nhất bắt đầu</h3>
            <p>Một không gian riêng tư ấm cúng, đủ yên tĩnh để bạn chìm vào giấc ngủ ngon và đủ ấm áp để bạn cảm nhận sự dễ chịu trong từng khoảnh khắc.</p>
          </div>
          <img src={storyBedroom} alt="Góc nghỉ riêng trong phòng ngủ Knock" />
        </div>
      </section>

      <section className="landing-stay landing-section" id="stay">
        <p className="landing-eyebrow">Ở LẠI CÙNG KNOCK</p>
        <div className="landing-section-heading">
          <div><h2>Chọn một khoảng nghỉ của bạn.</h2><p>Khám phá Nook 1 và Nook 2 trước khi lên kế hoạch cho chuyến đi.</p></div>
        </div>
        <div className="stay-tabs" role="tablist" aria-label="Thông tin chỗ ở">
          <button id="stay-tab-overview" role="tab" aria-selected={stayTab === 'overview'} aria-controls="stay-panel-overview" type="button" className={stayTab === 'overview' ? 'active' : ''} onClick={() => setStayTab('overview')}>Chỗ ở</button>
          <button id="stay-tab-gallery" role="tab" aria-selected={stayTab === 'gallery'} aria-controls="stay-panel-gallery" type="button" className={stayTab === 'gallery' ? 'active' : ''} onClick={() => setStayTab('gallery')}>Bộ ảnh</button>
        </div>
        <div className="landing-room-grid" id="stay-panel-overview" role="tabpanel" aria-labelledby="stay-tab-overview" hidden={stayTab !== 'overview'}>
          <article className="landing-room-card">
            <img src={heroVisible} alt="Nook 1, phòng nghỉ nhìn ra khu vườn" />
            <div><h3>Nook 1</h3><p>Sức chứa &amp; hạng phòng: cần xác nhận</p><p>Một góc nghỉ nhẹ nhàng, dành cho những ngày chậm.</p><strong>Giá cần xác nhận</strong><button type="button" onClick={() => setStayTab('gallery')}><img src={galleryIcon} alt="" /> Xem ảnh</button></div>
          </article>
          <article className="landing-room-card">
            <img src={roomPhotograph} alt="Nook 2, phòng nghỉ hướng ra biển" />
            <div><h3>Nook 2</h3><p>Sức chứa &amp; hạng phòng: cần xác nhận</p><p>Tìm một khoảng riêng để thảnh thơi cùng nhau.</p><strong>Giá cần xác nhận</strong><button type="button" onClick={() => setStayTab('gallery')}><img src={galleryIcon} alt="" /> Xem ảnh</button></div>
          </article>
        </div>
        <div className="room-gallery-grid" id="stay-panel-gallery" role="tabpanel" aria-labelledby="stay-tab-gallery" hidden={stayTab !== 'gallery'}>
          {roomPhotos.map((photo, index) => <figure key={`${photo.room}-${index}`}><img src={photo.image} alt={photo.alt} /><figcaption>{photo.room} · Góc ảnh {index + 1}</figcaption></figure>)}
        </div>
      </section>

      <section className="landing-amenities landing-section" id="amenities">
        <p className="landing-eyebrow">NHỮNG ĐIỀU NHỎ, VỪA ĐỦ</p>
        <h2>Một ngày ở Knock có thể thật giản đơn.</h2>
        <div className="amenity-grid">
          {amenities.map((item) => <article className="amenity-card" key={item.title}><img src={item.image} alt="" /><h3>{item.title}</h3><p>{item.copy}</p></article>)}
        </div>
        <p className="landing-caption">Ảnh cảm hứng minh họa. Danh sách tiện ích thực tế cần được Knock xác nhận theo từng phòng.</p>
      </section>

      <section className="landing-rates" id="rates" style={{ '--rates-background': `url(${ratesBackground})` }}>
        <div className="rates-inner">
          <div className="rates-title"><p className="landing-eyebrow">GIÁ PHÒNG &amp; KẾ HOẠCH</p><h2>Một kỳ nghỉ vừa vặn.<br />Một mức giá rõ ràng.</h2></div>
          <article className="rates-card"><p className="landing-eyebrow">NGÀY TRONG TUẦN</p><h3>Liên hệ để nhận giá</h3><p>Chọn ngày nhận và trả phòng để hỏi giá cho một khoảng nghỉ giữa tuần.</p><TextLink href="#plan">Hỏi giá cho ngày của bạn</TextLink></article>
          <div className="rates-notes"><p>Trước khi đặt: xác nhận giờ nhận / trả phòng, phụ thu và chính sách hủy.</p><p>Giá, tiền cọc và điều kiện đặt phòng chưa được xác minh. Yêu cầu tư vấn không phải xác nhận đặt phòng.</p></div>
        </div>
      </section>

      <section className="landing-gallery landing-section" id="gallery">
        <p className="landing-eyebrow">NHỮNG KHUNG HÌNH KNOCK</p>
        <div className="landing-section-heading"><div><h2>Để không gian kể câu chuyện.</h2><p>Ánh sáng, chất liệu và những góc nhỏ từ hình ảnh trong thư viện Knock.</p></div></div>
        <div className="editorial-grid">
          <figure><img src={heroVisible} alt="Ánh sáng và khoảng xanh trong phòng nghỉ" /><figcaption>01 / Ánh sáng và khoảng xanh</figcaption></figure>
          <div className="editorial-side"><figure><img src={roomPhotograph} alt="Một góc nghỉ riêng tại Knock" /><figcaption>02 / Một góc nghỉ riêng</figcaption></figure><div className="editorial-quote"><h3>Những điều giản dị,<br />đủ để muốn ở lại.</h3><p>Hình ảnh từ hệ thống thiết kế Knock. Hình ảnh và bố trí của phòng bạn chọn cần được xác nhận khi tư vấn.</p></div></div>
        </div>
      </section>

      <section className="landing-reviews" style={{ '--reviews-background': `url(${guestVoicesBackground})` }} id="reviews">
        <div className="reviews-inner"><h2>Mỗi lời chia sẻ đều đáng được lắng nghe.</h2><div className="review-grid">{reviews.map((review) => <article className="review-card" key={review.name}><div className="review-heading"><span className="review-avatar">{review.initials}</span><div><div className="review-stars" aria-label="5 sao">{Array.from({ length: 5 }, (_, index) => <img key={index} src={starIcon} alt="" />)}</div><strong>{review.name}</strong></div></div><p>{review.text}</p></article>)}</div></div>
      </section>

      <section className="landing-plan landing-section" id="plan">
        <div className="plan-intro"><p className="landing-eyebrow">HẸN MỘT KỲ NGHỈ</p><h2>Kể Knock nghe<br />kế hoạch của bạn.</h2><p>Để lại ngày dự kiến và cách liên hệ. Knock sẽ có thông tin để tư vấn chỗ ở phù hợp với chuyến đi của bạn.</p><div className="plan-divider" /><ol className="plan-steps"><li><span>01</span><p>Chia sẻ ngày ở &amp; số khách</p></li><li><span>02</span><p>Nhận tư vấn phòng &amp; báo giá</p></li><li><span>03</span><p>Xác nhận điều kiện trước khi đặt</p></li></ol><p className="landing-caption">Địa chỉ, hotline và email chính thức: cần xác nhận.</p></div>
        <form className="inquiry-form" onSubmit={submitInquiry}>
          <h3>Yêu cầu tư vấn lưu trú</h3>
          <div className="inquiry-grid">
            <label>Họ và tên *<input required name="name" placeholder="Tên của bạn" /></label>
            <label>Số điện thoại *<input required name="phone" type="tel" placeholder="Số điện thoại liên hệ" /></label>
            <label className="full">Email<input name="email" type="email" placeholder="Email để nhận thông tin" /></label>
            <label>Ngày nhận phòng<input name="checkIn" type="date" /></label>
            <label>Ngày trả phòng<input name="checkOut" type="date" /></label>
            <label>Số khách<input name="guests" type="number" min="1" placeholder="Số người dự kiến" /></label>
            <label>Chỗ ở quan tâm<select name="room" defaultValue=""><option value="" disabled>Nook 1 / Nook 2 / Tư vấn</option><option>Nook 1</option><option>Nook 2</option><option>Tư vấn</option></select></label>
            <label className="full">Lời nhắn<textarea name="note" placeholder="Bạn có mong muốn nào cho kỳ nghỉ?" rows="3" /></label>
          </div>
          <p className="inquiry-caption">Thông tin liên hệ chỉ phục vụ yêu cầu tư vấn lưu trú của bạn.</p>
          <button className="landing-button" type="submit">Gửi yêu cầu tư vấn <img src={landingIcon} alt="" /></button>
          <p className="inquiry-caption" role="status">{inquirySent ? 'Đây là bản minh họa, yêu cầu chưa được gửi hoặc lưu.' : 'Chưa giữ phòng hoặc phát sinh thanh toán. Tình trạng phòng và giá cần được xác nhận.'}</p>
          <div className="inquiry-search-option"><span>Hoặc tự lên kế hoạch cho kỳ nghỉ</span><button className="landing-button secondary" type="button" onClick={onFindRooms}>Tìm phòng <img src={landingIcon} alt="" /></button></div>
        </form>
      </section>
    </main>
  )
}
