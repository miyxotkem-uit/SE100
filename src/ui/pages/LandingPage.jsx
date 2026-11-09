import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import RoomReviews from '../components/RoomReviews.jsx'
import { reviewApi } from '../review-api.js'
import { SUPABASE_URL, SUPABASE_KEY } from '../staff-client.js'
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
const amenities = [
  { image: amenityGarden, title: 'Góc xanh', copy: 'Một chỗ ngồi ngoài trời để nhâm nhi và trò chuyện.' },
  { image: amenityCommon, title: 'Không gian chung', copy: 'Ngồi lại bên nhau, không cần một lịch trình vội.' },
  { image: amenityPrivate, title: 'Góc nghỉ riêng', copy: 'Dành một khoảng lặng cho giấc ngủ và những trang sách.' },
  { image: amenityKitchen, title: 'Bếp & bàn ăn', copy: 'Một gợi ý cho những bữa ăn giản dị cùng nhau.' },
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
  const [activeRoom, setActiveRoom] = useState(null)
  const [activeRoomPhoto, setActiveRoomPhoto] = useState(0)
  const [roomPhotoIndexes, setRoomPhotoIndexes] = useState({})
  const [inquirySent, setInquirySent] = useState(false)
  const [supabaseRooms, setSupabaseRooms] = useState([])
  const [guestReviews, setGuestReviews] = useState([])
  const [guestReviewError, setGuestReviewError] = useState(false)
  const [guestReviewsLoading, setGuestReviewsLoading] = useState(true)
  const transitionTimer = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    reviewApi.list({ pageSize: 3, signal: controller.signal })
      .then(({ items }) => { if (!controller.signal.aborted) setGuestReviews(items) })
      .catch(() => { if (!controller.signal.aborted) setGuestReviewError(true) })
      .finally(() => { if (!controller.signal.aborted) setGuestReviewsLoading(false) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_KEY) return
    fetch(`${SUPABASE_URL}/rest/v1/rooms?select=id,name,type,description,price,max_guests,image,photos,amenities&order=id`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Supabase rooms returned ${response.status}`)
        return response.json()
      })
      .then((data) => {
        if (Array.isArray(data)) setSupabaseRooms(data)
      })
      .catch((error) => console.warn('Không tải được danh sách phòng cho trang chủ:', error))
  }, [])

  useEffect(() => {
    if (activeRoom || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timers = []
    const rooms = supabaseRooms.length ? supabaseRooms : [
      { id: 'fallback-nook1', image: heroVisible, photos: [heroVisible] },
      { id: 'fallback-nook2', image: roomPhotograph, photos: [roomPhotograph] }
    ]

    rooms.forEach((room, roomIndex) => {
      const photos = (Array.isArray(room.photos) && room.photos.length ? room.photos : [room.image]).filter(Boolean)
      if (photos.length < 2) return
      let timer
      const rotate = () => {
        setRoomPhotoIndexes((current) => {
          const previous = current[room.id] ?? 0
          const offset = 1 + Math.floor(Math.random() * (photos.length - 1))
          return { ...current, [room.id]: (previous + offset) % photos.length }
        })
        timer = window.setTimeout(rotate, 4800 + Math.random() * 2200)
        timers.push(timer)
      }
      timer = window.setTimeout(rotate, 1100 + roomIndex * 360 + Math.random() * 1200)
      timers.push(timer)
    })

    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [supabaseRooms, activeRoom])

  const roomCards = supabaseRooms.length ? supabaseRooms : [
    { id: 'fallback-nook1', name: 'Nook 1', image: heroVisible, photos: [heroVisible], price: null, type: null, max_guests: null },
    { id: 'fallback-nook2', name: 'Nook 2', image: roomPhotograph, photos: [roomPhotograph], price: null, type: null, max_guests: null }
  ]
  const galleryRooms = roomCards.map((room) => {
    const photos = (Array.isArray(room.photos) && room.photos.length ? room.photos : [room.image]).filter(Boolean)
    return {
      ...room,
      photos: photos.map((image, index) => ({
        image,
        fallback: room.image && room.image !== image ? room.image : null,
        alt: `${room.name} · ảnh ${index + 1}`
      }))
    }
  })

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

  useEffect(() => {
    if (!activeRoom) return undefined
    function closeOnEscape(event) {
      if (event.key === 'Escape') setActiveRoom(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [activeRoom])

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
          <div><h2>Chọn một khoảng nghỉ của bạn.</h2><p>{supabaseRooms.length ? `Khám phá ${supabaseRooms.length} phòng từ danh sách Supabase.` : 'Đang tải danh sách phòng.'}</p></div>
        </div>
        <div className="stay-tabs" role="tablist" aria-label="Thông tin chỗ ở">
          <button id="stay-tab-overview" role="tab" aria-selected={stayTab === 'overview'} aria-controls="stay-panel-overview" type="button" className={stayTab === 'overview' ? 'active' : ''} onClick={() => setStayTab('overview')}>Chỗ ở</button>
          <button id="stay-tab-gallery" role="tab" aria-selected={stayTab === 'gallery'} aria-controls="stay-panel-gallery" type="button" className={stayTab === 'gallery' ? 'active' : ''} onClick={() => setStayTab('gallery')}>Bộ ảnh</button>
        </div>
        <div className="landing-room-grid" id="stay-panel-overview" role="tabpanel" aria-labelledby="stay-tab-overview" hidden={stayTab !== 'overview'}>
          {roomCards.map((room) => {
            const image = room.image || room.photos?.[0] || heroVisible
            const photos = (Array.isArray(room.photos) && room.photos.length ? room.photos : [image]).filter(Boolean)
            const photoIndex = (roomPhotoIndexes[room.id] ?? 0) % photos.length
            const displayedImage = photos[photoIndex] || image
            return <article className="landing-room-card" key={room.id}>
              <button className="landing-room-photo-deck" type="button" aria-label={`Xem ảnh và thông tin ${room.name}`} onClick={() => { setActiveRoom(room); setActiveRoomPhoto(0) }}>
                <img key={`${room.id}-${photoIndex}`} className="room-deck-main" src={displayedImage} alt="" onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false }} />
                <span className="room-deck-unavailable" hidden>Ảnh phòng đang cập nhật</span>
                <span className="room-deck-count">{String(photoIndex + 1).padStart(2, '0')} <i>/</i> {String(photos.length).padStart(2, '0')}</span>
                <span className="room-deck-open">Khám phá <span aria-hidden="true">↗</span></span>
                <span className="room-deck-caption"><strong>{room.name}</strong><small>{room.type || (room.max_guests ? `Tối đa ${room.max_guests} khách` : 'Không gian nghỉ riêng tư')}</small></span>
              </button>
              <div className="landing-room-card-info">
                <h3>{room.name}</h3>
                <p>{room.type || (room.max_guests ? `Sức chứa tối đa ${room.max_guests} khách` : 'Sức chứa đang cập nhật')}</p>
                <div><strong>{room.price ? `${new Intl.NumberFormat('vi-VN').format(Number(room.price))}đ / đêm` : 'Giá đang cập nhật'}</strong><button type="button" onClick={() => { setActiveRoom(room); setActiveRoomPhoto(0) }}>Chi tiết ↗</button></div>
              </div>
            </article>
          })}
        </div>
        <div className="room-gallery-grid" id="stay-panel-gallery" role="tabpanel" aria-labelledby="stay-tab-gallery" hidden={stayTab !== 'gallery'}>
          {galleryRooms.map((room) => <article className="room-gallery-card" key={room.id}>
            <div className="room-gallery-heading"><h3>{room.name}</h3><span>{room.photos.length} ảnh</span></div>
            <div className={`room-gallery-photos photo-count-${Math.min(room.photos.length, 3)}`}>
              {room.photos.map((photo, index) => <figure key={`${room.id}-${index}`}>
                <img
                  src={photo.image}
                  alt={photo.alt}
                  onError={(event) => {
                    const image = event.currentTarget
                    if (image.dataset.fallback && image.dataset.fallbackTried !== 'true') {
                      image.dataset.fallbackTried = 'true'
                      image.src = image.dataset.fallback
                    } else {
                      image.hidden = true
                      image.nextElementSibling.hidden = false
                    }
                  }}
                  data-fallback={photo.fallback || undefined}
                />
                <span className="room-gallery-unavailable" hidden>Ảnh chưa tải được</span>
                <figcaption>Ảnh {String(index + 1).padStart(2, '0')}</figcaption>
              </figure>)}
            </div>
          </article>)}
        </div>
      </section>

      {activeRoom && (() => {
        const photos = (Array.isArray(activeRoom.photos) && activeRoom.photos.length ? activeRoom.photos : [activeRoom.image]).filter(Boolean)
        const photoIndex = activeRoomPhoto % Math.max(photos.length, 1)
        const formatPrice = (price) => price ? `${new Intl.NumberFormat('vi-VN').format(Number(price))}đ / đêm` : 'Giá đang cập nhật'
        return createPortal(<div className="landing-room-modal-backdrop" role="presentation" onClick={() => setActiveRoom(null)}>
          <section className="landing-room-modal" role="dialog" aria-modal="true" aria-labelledby="landing-room-modal-title" onClick={(event) => event.stopPropagation()}>
            <button className="landing-room-modal-close" type="button" aria-label="Đóng thông tin phòng" onClick={() => setActiveRoom(null)}>×</button>
            <div className="landing-room-modal-gallery">
              <img key={`${activeRoom.id}-${photoIndex}`} src={photos[photoIndex] || activeRoom.image} alt={`${activeRoom.name} · ảnh ${photoIndex + 1}`} data-fallback={activeRoom.image || undefined} onError={(event) => {
                const image = event.currentTarget
                if (image.dataset.fallback && image.dataset.fallbackTried !== 'true') {
                  image.dataset.fallbackTried = 'true'
                  image.src = image.dataset.fallback
                } else {
                  image.hidden = true
                  image.nextElementSibling.hidden = false
                }
              }} />
              <div className="room-modal-image-empty" hidden>Ảnh phòng đang cập nhật</div>
              {photos.length > 1 && <>
                <button className="room-modal-arrow previous" type="button" aria-label="Ảnh trước" onClick={() => setActiveRoomPhoto((current) => (current + photos.length - 1) % photos.length)}>‹</button>
                <button className="room-modal-arrow next" type="button" aria-label="Ảnh tiếp theo" onClick={() => setActiveRoomPhoto((current) => (current + 1) % photos.length)}>›</button>
                <span className="room-modal-photo-count">{photoIndex + 1} / {photos.length}</span>
              </>}
            </div>
            {photos.length > 1 && <div className="room-modal-thumbnails" aria-label="Ảnh phòng">
              {photos.map((photo, index) => <button className={photoIndex === index ? 'active' : ''} type="button" key={`${activeRoom.id}-photo-${index}`} aria-label={`Xem ảnh ${index + 1}`} aria-pressed={photoIndex === index} onClick={() => setActiveRoomPhoto(index)}><img src={photo} alt="" onError={(event) => { event.currentTarget.hidden = true }} /></button>)}
            </div>}
            <div className="landing-room-modal-info">
              <p className="landing-eyebrow">THÔNG TIN PHÒNG</p>
              <h2 id="landing-room-modal-title">{activeRoom.name}</h2>
              <RoomReviews roomId={activeRoom.id} />
              <p className="room-modal-type">{activeRoom.type || (activeRoom.max_guests ? `Tối đa ${activeRoom.max_guests} khách` : 'Hạng phòng đang cập nhật')}{activeRoom.max_guests && activeRoom.type && !/tối đa/i.test(activeRoom.type) ? ` · Tối đa ${activeRoom.max_guests} khách` : ''}</p>
              <p>{activeRoom.description || 'Thông tin chi tiết đang được cập nhật.'}</p>
              {activeRoom.amenities?.length > 0 && <div className="room-modal-amenities">{activeRoom.amenities.map((item) => <span key={item}>{item}</span>)}</div>}
              <div className="room-modal-footer"><strong>{formatPrice(activeRoom.price)}</strong><button className="landing-button" type="button" onClick={() => { setActiveRoom(null); onFindRooms?.() }}>Tìm phòng <img src={landingIcon} alt="" /></button></div>
            </div>
          </section>
        </div>, document.body)
      })()}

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
        <div className="reviews-inner"><h2>Mỗi lời chia sẻ đều đáng được lắng nghe.</h2><div className="review-grid">{guestReviewsLoading ? <p>Đang tải nhận xét…</p> : guestReviewError ? <p role="alert">Chưa tải được nhận xét.</p> : guestReviews.length ? guestReviews.map((review) => <article className="review-card" key={review.id}><div className="review-heading"><span className="review-avatar">{review.initials}</span><div><div className="review-stars" aria-label={`${review.rating} sao`}>{Array.from({ length: review.rating }, (_, index) => <img key={index} src={starIcon} alt="" />)}</div><strong>{review.name}</strong></div></div><p>{review.text}</p></article>) : <p>Chưa có nhận xét nào được gửi.</p>}</div></div>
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
            <label>Chỗ ở quan tâm<select name="room" defaultValue=""><option value="" disabled>Chọn phòng / Tư vấn</option>{supabaseRooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}<option value="consultation">Tư vấn</option></select></label>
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
