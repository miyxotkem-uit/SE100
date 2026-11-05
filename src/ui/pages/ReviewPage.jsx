import { useEffect, useMemo, useRef, useState } from 'react'
import './ReviewPage.css'
import stayPhoto from '../assets/hero-room.png'
import gardenPhoto from '../assets/reviews/review-garden.png'
import roomPhoto from '../assets/reviews/review-room.png'
import badgeCheck from '../assets/reviews/badge-check.svg'
import privacyLock from '../assets/reviews/privacy-lock.svg'
import messageHeart from '../assets/reviews/message-heart.svg'
import thumbsUp from '../assets/reviews/thumbs-up.svg'
import uploadIcon from '../assets/reviews/upload.svg'
import mapPin from '../assets/reviews/map-pin.svg'
import { reviewApi } from '../review-api.js'
import { getDemoReviewBooking, readGuestReviews, saveGuestReview } from './review-prototype.js'

const categories = [
  { key: 'cleanliness', label: 'Sạch sẽ' },
  { key: 'amenities', label: 'Tiện nghi' },
  { key: 'hospitality', label: 'Sự đón tiếp' },
  { key: 'location', label: 'Vị trí' },
]
const starValues = [5, 4, 3, 2, 1]
const PAGE_SIZE = 3
const mainSiteUrl = (import.meta.env.VITE_MAIN_SITE_URL || '').trim().replace(/#.*$/, '')
const siteHref = (section) => `${mainSiteUrl}#${section}`
const seedReviews = [
  { id: 'sample-1', initials: 'M.', name: 'Mai', rating: 5, title: 'Một khoảng nghỉ thật dịu dàng', text: 'Phòng sáng, thơm và được chăm chút. Mình thích nhất là buổi sáng yên tĩnh bên khu vườn nhỏ. Chắc chắn sẽ quay lại Knock.', createdAt: '2026-10-24', nights: 2, roomName: 'Phòng Nook', photos: [roomPhoto, gardenPhoto], helpful: 12 },
  { id: 'sample-2', initials: 'A.', name: 'An', rating: 5, title: 'Ấm cúng như ở nhà', text: 'Bạn chủ đón tiếp rất chu đáo, mọi thứ đều sạch sẽ và dễ sử dụng. Vị trí thuận tiện nhưng không gian vẫn rất yên bình.', createdAt: '2026-09-15', nights: 1, roomName: 'Phòng Garden', photos: [], helpful: 8, reply: 'Cảm ơn An đã dành thời gian chia sẻ. Knock rất vui vì bạn đã có một kỳ nghỉ nhẹ nhàng!' },
  { id: 'sample-3', initials: 'L.', name: 'Linh', rating: 4, title: 'Không gian xanh và gần gũi', text: 'Phòng gọn gàng, nhiều ánh sáng tự nhiên. Khu vực chung xinh và có nhiều góc để đọc sách, trò chuyện.', createdAt: '2026-08-12', nights: 3, roomName: 'Phòng Nook', photos: [gardenPhoto], helpful: 5 },
]
const EMPTY_SUMMARY = { count: 0, average: null, distribution: {}, categoryAverages: {} }
const dateText = (value) => {
  if (!value) return '—'
  const text = String(value)
  const date = new Date(text.includes('T') ? text : `${text}T00:00:00`)
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString('vi-VN') : '—'
}
const scoreText = (value) => Number.isFinite(value) ? value.toFixed(1) : '—'

function demoSummary(reviews) {
  const distribution = Object.fromEntries(starValues.map((star) => [star, reviews.filter((review) => review.rating === star).length]))
  const categoryAverages = Object.fromEntries(categories.map(({ key }) => {
    const ratings = reviews.map((review) => review.detailRatings?.[key]).filter((value) => value >= 1 && value <= 5)
    return [key, ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null]
  }))
  return { count: reviews.length, average: reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : null, distribution, categoryAverages }
}

function Stars({ value = 0, onChange, label = 'Đánh giá' }) {
  return <div className={`review-stars ${onChange ? 'interactive' : ''}`} role={onChange ? 'radiogroup' : 'img'} aria-label={`${label}: ${value} trên 5 sao`}>
    {[1, 2, 3, 4, 5].map((star) => onChange
      ? <button key={star} type="button" role="radio" aria-checked={value === star} aria-label={`${star} sao`} onClick={() => onChange(star)} className={star <= value ? 'filled' : ''}>★</button>
      : <span key={star} className={star <= value ? 'filled' : ''}>★</span>)}
  </div>
}

function Header() {
  return <header className="review-header">
    <a href={siteHref('home')} className="review-brand"><strong>knock.</strong><span>HOMESTAY</span></a>
    <nav aria-label="Điều hướng chính"><a href={siteHref('home')}>Trang chủ</a><a href={siteHref('rooms')}>Phòng</a><a className="active" href={siteHref('reviews')}>Trải nghiệm</a><a href={siteHref('contact')}>Liên hệ</a></nav>
    <a href={siteHref('home')} className="review-header-link">Về Knock <span>↗</span></a>
  </header>
}

function Footer() {
  return <footer className="review-footer">
    <a href={siteHref('home')} className="review-brand"><strong>knock.</strong><span>HOMESTAY</span></a>
    <p>Một nơi nhỏ để mình thở chậm hơn.</p>
    <div><a href={siteHref('policy')}>Chính sách riêng tư</a><a href={siteHref('contact')}>Liên hệ</a><span>© 2026 Knock Homestay</span></div>
  </footer>
}

function ReviewStatus({ loading, error, onRetry }) {
  return <main className="review-blocked">
    <div className="review-lock-mark">✦</div>
    <p className="review-eyebrow">KNOCK · LỜI MỜI RIÊNG DÀNH CHO BẠN</p>
    <h1>{loading ? 'Một chút thôi, bạn nhé.' : 'Chưa mở được đánh giá.'}</h1>
    <p role={loading ? 'status' : 'alert'}>{loading ? 'Đang tải thông tin kỳ nghỉ của bạn…' : error || 'Hãy mở đường dẫn trong lời mời được gửi sau khi trả phòng.'}</p>
    {!loading && <div className="review-status-actions"><button className="review-primary" onClick={onRetry}>Thử lại</button><a href={siteHref('home')}>Quay về Knock</a></div>}
  </main>
}

function Summary({ invite }) {
  return <section className="review-stay-card">
    <img src={invite.roomImage || stayPhoto} alt={`Không gian ${invite.roomName || 'phòng nghỉ tại Knock'}`} />
    <div className="review-stay-info">
      <span className="review-eyebrow">KỲ LƯU TRÚ CỦA BẠN</span>
      <h2>{invite.roomName || 'Knock Homestay'}</h2>
      <p><img src={mapPin} alt="" /> Knock Homestay</p>
      <div className="review-stay-meta"><span>Nhận phòng <strong>{dateText(invite.checkIn)}</strong></span><span>Trả phòng <strong>{dateText(invite.checkOut)}</strong></span><span>Mã đặt phòng <strong>{invite.bookingCode}</strong></span></div>
      <span className="review-verified"><img src={badgeCheck} alt="" /> Kỳ nghỉ đã xác minh</span>
    </div>
  </section>
}

function ReviewCard({ review, onHelpful, helpfulBusy, voted }) {
  return <article className="review-card">
    <div className="review-person"><span className="review-avatar">{review.initials}</span><div><strong>{review.name}</strong><span>{dateText(review.createdAt)} · {review.nights || '—'} đêm · {review.roomName}</span></div><img className="review-person-verified" src={badgeCheck} alt="Đã xác minh kỳ lưu trú" /></div>
    <Stars value={review.rating} />
    <h3>{review.title}</h3><p className="review-card-copy">{review.text}</p>
    {review.photos?.length > 0 && <div className="review-photo-row">{review.photos.map((photo, index) => <img key={`${review.id}-${index}`} src={photo} alt="Ảnh trong đánh giá của khách" loading="lazy" />)}</div>}
    {review.reply && <div className="review-host-reply"><strong>Knock trả lời</strong><p>{review.reply}</p></div>}
    <button className="review-helpful" disabled={helpfulBusy || voted} aria-pressed={Boolean(voted)} onClick={() => onHelpful(review)}><img src={thumbsUp} alt="" /> {voted ? 'Đã thấy hữu ích' : 'Hữu ích'} <span>{review.helpful || 0}</span></button>
  </article>
}

export default function ReviewPage({ bookingCode, token = '', demoPreview = false }) {
  const demo = demoPreview && bookingCode === 'DEMO-REVIEW'
  const [invite, setInvite] = useState(() => demo ? getDemoReviewBooking() : null)
  const [contextLoading, setContextLoading] = useState(!demo)
  const [contextError, setContextError] = useState('')
  const [contextRetry, setContextRetry] = useState(0)
  const [rating, setRating] = useState(0)
  const [detailRatings, setDetailRatings] = useState({})
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [photos, setPhotos] = useState([])
  const objectUrls = useRef(new Set())
  const [consent, setConsent] = useState(false)
  const [submittedReview, setSubmittedReview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [filter, setFilter] = useState(0)
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [apiReviews, setApiReviews] = useState([])
  const [apiTotal, setApiTotal] = useState(0)
  const [apiSummary, setApiSummary] = useState(EMPTY_SUMMARY)
  const [listLoading, setListLoading] = useState(!demo)
  const [listError, setListError] = useState('')
  const [helpfulBusy, setHelpfulBusy] = useState(null)
  const [helpfulVotes, setHelpfulVotes] = useState({})
  const [helpfulError, setHelpfulError] = useState('')

  useEffect(() => {
    const urls = objectUrls.current
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  useEffect(() => {
    if (demo) return undefined
    const controller = new AbortController()
    setContextLoading(true)
    setContextError('')
    reviewApi.getContext({ bookingCode, token, signal: controller.signal })
      .then(({ booking, review }) => { if (!controller.signal.aborted) { setInvite(booking); setSubmittedReview(review) } })
      .catch((error) => { if (!controller.signal.aborted) { setInvite(null); setContextError(error.message) } })
      .finally(() => { if (!controller.signal.aborted) setContextLoading(false) })
    return () => controller.abort()
  }, [bookingCode, token, demo, contextRetry])

  useEffect(() => {
    if (demo || !invite) return undefined
    const controller = new AbortController()
    setListLoading(true)
    setListError('')
    setApiReviews([])
    reviewApi.list({ rating: filter, sort, page, pageSize: PAGE_SIZE, signal: controller.signal })
      .then(({ items, total, summary }) => { if (!controller.signal.aborted) { setApiReviews(items); setApiTotal(total); setApiSummary(summary) } })
      .catch((error) => { if (!controller.signal.aborted) { setListError(error.message); setApiSummary(EMPTY_SUMMARY); setApiTotal(0) } })
      .finally(() => { if (!controller.signal.aborted) setListLoading(false) })
    return () => controller.abort()
  }, [demo, invite, filter, sort, page, revision])

  const sampleReviews = useMemo(() => {
    if (!demo) return []
    const custom = readGuestReviews().map((review) => ({ ...review, id: `guest-${review.bookingCode}`, name: review.guestName || 'Khách Knock', initials: (review.guestName || 'K').slice(0, 1), photos: (review.photos || []).filter((photo) => !photo.startsWith('blob:')), helpful: 0 }))
    return [...custom, ...seedReviews].map((review) => ({ ...review, helpful: Number(localStorage.getItem(`knock_review_helpful_${review.id}`)) || review.helpful }))
  }, [demo, revision])
  const filteredSamples = useMemo(() => {
    const all = sampleReviews.filter((review) => !filter || review.rating === filter)
    if (sort === 'highest') all.sort((a, b) => b.rating - a.rating)
    else if (sort === 'lowest') all.sort((a, b) => a.rating - b.rating)
    else all.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    return all
  }, [sampleReviews, filter, sort])
  const reviews = demo ? filteredSamples.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : apiReviews
  const total = demo ? filteredSamples.length : apiTotal
  const summary = demo ? demoSummary(sampleReviews) : apiSummary
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function selectPhotos(event) {
    const selected = Array.from(event.target.files || [])
    event.target.value = ''
    if (selected.some((file) => !['image/jpeg', 'image/png'].includes(file.type))) return setFormError('Bạn hãy chọn ảnh JPG hoặc PNG.')
    if (selected.length + photos.length > 4) return setFormError('Bạn có thể chọn tối đa 4 ảnh.')
    setPhotos((current) => [...current, ...selected.map((file) => {
      const url = URL.createObjectURL(file)
      objectUrls.current.add(url)
      return { file, url }
    })])
    setFormError('')
  }

  function removePhoto(photo) {
    URL.revokeObjectURL(photo.url)
    objectUrls.current.delete(photo.url)
    setPhotos((all) => all.filter((item) => item !== photo))
  }

  async function submitReview(event) {
    event.preventDefault()
    if (saving) return
    if (!rating) return setFormError('Bạn hãy chọn số sao tổng thể trước nhé.')
    if (!title.trim() || !comment.trim()) return setFormError('Hãy thêm tiêu đề và chia sẻ đôi điều về kỳ nghỉ.')
    if (!consent) return setFormError('Vui lòng xác nhận đồng ý hiển thị đánh giá công khai.')
    setSaving(true)
    setFormError('')
    try {
      let review
      if (demo) {
        const imageData = await Promise.all(photos.map(({ file }) => new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = () => reject(new Error('Không đọc được ảnh. Bạn hãy chọn lại.'))
          reader.readAsDataURL(file)
        })))
        review = { bookingCode: invite.bookingCode, guestName: invite.guestName, roomName: invite.roomName, nights: invite.nights, rating, title: title.trim(), text: comment.trim(), photos: imageData, detailRatings, createdAt: new Date().toISOString() }
        saveGuestReview(review)
      } else {
        const pending = photos.filter((photo) => !photo.uploadedId)
        const uploaded = pending.length ? await reviewApi.uploadPhotos({ bookingCode, token, files: pending.map((photo) => photo.file) }) : []
        const uploadedPhotos = photos.map((photo) => photo.uploadedId ? photo : { ...photo, uploadedId: uploaded[pending.indexOf(photo)].id })
        setPhotos(uploadedPhotos)
        review = await reviewApi.submit({ bookingCode, token, rating, title: title.trim(), comment: comment.trim(), detailRatings, photoIds: uploadedPhotos.map((photo) => photo.uploadedId), consent })
      }
      setSubmittedReview(review)
      setPage(1)
      setFilter(0)
      setRevision((value) => value + 1)
    } catch (error) {
      setFormError(error.name === 'QuotaExceededError' ? 'Bộ nhớ bản xem mẫu đã đầy. Bạn hãy thử lại với ít ảnh hơn.' : error.message || 'Chưa gửi được đánh giá. Nội dung của bạn vẫn được giữ trên biểu mẫu.')
    } finally { setSaving(false) }
  }

  async function helpful(review) {
    if (helpfulBusy || helpfulVotes[review.id]) return
    setHelpfulBusy(review.id)
    setHelpfulError('')
    try {
      const next = demo ? (review.helpful || 0) + 1 : await reviewApi.helpful(review.id)
      if (demo) { localStorage.setItem(`knock_review_helpful_${review.id}`, String(next)); setRevision((value) => value + 1) }
      else setApiReviews((all) => all.map((item) => item.id === review.id ? { ...item, helpful: next } : item))
      setHelpfulVotes((all) => ({ ...all, [review.id]: true }))
    } catch (error) { setHelpfulError(error.message) }
    finally { setHelpfulBusy(null) }
  }

  function changeFilter(value) { setFilter(value); setPage(1) }
  const retry = () => setRevision((value) => value + 1)

  if (contextLoading || !invite) return <div className="review-page"><Header /><ReviewStatus loading={contextLoading} error={contextError} onRetry={() => setContextRetry((value) => value + 1)} /><Footer /></div>

  return <div className="review-page">
    <Header />
    {demo && <div className="review-demo-banner" role="status">Đang xem dữ liệu mẫu · Đánh giá chỉ được lưu trên trình duyệt này.</div>}
    <main className="review-content">
      <div className="review-breadcrumb"><a href={siteHref('home')}>Trang chủ</a><span>›</span><a href={siteHref('reviews')}>Trải nghiệm</a><span>›</span><span>Đánh giá kỳ nghỉ</span></div>
      <section className="review-intro"><div><p className="review-eyebrow">KNOCK · GÓC NHÌN CỦA BẠN</p><h1>Kể Knock nghe,<br /><em>bạn nhé.</em></h1><p className="review-intro-copy">Mỗi lời chia sẻ giúp Knock chăm chút hơn cho những ngày nghỉ tiếp theo. Cảm ơn bạn đã ghé chơi.</p></div><div className="review-time-note"><span>✳</span><p>Chỉ mất khoảng<strong>3 phút</strong></p></div></section>
      <Summary invite={invite} />

      {submittedReview ? <section className="review-success" role="status">
        <span>✓</span><p className="review-eyebrow">CẢM ƠN BẠN</p><h2>Lời chia sẻ của bạn đã được ghi nhận.</h2>
        <p>{demo ? 'Đánh giá mẫu được lưu trên trình duyệt này.' : 'Hệ thống đã xác nhận lưu đánh giá của bạn.'}</p>
        <button onClick={() => document.getElementById('guest-reviews')?.scrollIntoView({ behavior: 'smooth' })}>Xem các đánh giá</button>
        {demo && <button className="review-demo-reset" onClick={() => setSubmittedReview(null)}>Thử lại biểu mẫu</button>}
      </section> : <div className="review-form-layout">
        <form className="review-form" onSubmit={submitReview} aria-busy={saving}>
          <div className="review-section-heading"><span>01</span><div><h2>Chia sẻ trải nghiệm</h2><p>Hãy kể bằng chính cảm nhận của bạn.</p></div></div>
          <fieldset className="review-fields" disabled={saving}>
            <section className="review-form-block"><span className="review-label">Trải nghiệm tổng thể <span>*</span></span><p className="review-hint">Bạn hài lòng với kỳ nghỉ của mình đến mức nào?</p><Stars value={rating} onChange={setRating} label="Trải nghiệm tổng thể" /><div className="review-rating-labels"><span>Chưa hài lòng</span><span>Tuyệt vời</span></div></section>
            <section className="review-form-block"><span className="review-label">Đánh giá chi tiết</span><p className="review-hint">Điều gì làm nên một kỳ nghỉ đáng nhớ?</p><div className="review-detail-list">{categories.map(({ key, label }) => <div className="review-detail-row" key={key}><span>{label}</span><Stars value={detailRatings[key] || 0} onChange={(value) => setDetailRatings((old) => ({ ...old, [key]: value }))} label={label} /></div>)}</div></section>
            <section className="review-form-block"><label className="review-label" htmlFor="review-title">Đặt một tiêu đề <span>*</span></label><input id="review-title" className="review-input" maxLength={70} placeholder="Ví dụ: Một cuối tuần thật bình yên" value={title} onChange={(event) => setTitle(event.target.value)} /><span className="review-character-count">{title.length}/70</span></section>
            <section className="review-form-block"><label className="review-label" htmlFor="review-comment">Lời nhắn của bạn <span>*</span></label><textarea id="review-comment" className="review-input review-textarea" maxLength={1000} placeholder="Kể về những điều bạn yêu thích, hoặc điều Knock có thể làm tốt hơn…" value={comment} onChange={(event) => setComment(event.target.value)} /><span className="review-character-count">{comment.length}/1000</span></section>
            <section className="review-form-block"><span className="review-label">Một vài khoảnh khắc của bạn</span><p className="review-hint">Tải lên tối đa 4 ảnh · JPG, PNG</p><label className="review-upload"><img src={uploadIcon} alt="" /><span><strong>Chọn ảnh từ thiết bị</strong><small>Thêm ảnh về kỳ nghỉ của bạn</small></span><input type="file" accept="image/png,image/jpeg" multiple onChange={selectPhotos} /></label>{photos.length > 0 && <div className="review-upload-preview">{photos.map((photo, index) => <div key={photo.url}><img src={photo.url} alt={`Ảnh tải lên ${index + 1}`} /><button type="button" aria-label={`Xóa ảnh ${index + 1}`} onClick={() => removePhoto(photo)}>×</button></div>)}</div>}</section>
            <label className="review-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>Tôi đồng ý để Knock hiển thị đánh giá này công khai trên website.</span></label>
            <p className="review-privacy"><img src={privacyLock} alt="" /> Thông tin cá nhân của bạn chỉ được dùng để xác minh kỳ lưu trú.</p>
            {formError && <p className="review-form-error" role="alert">{formError}</p>}
            <button className="review-submit" type="submit">{saving ? 'Đang gửi đánh giá…' : 'Gửi đánh giá'} <span>↗</span></button>
            {demo && <p className="review-prototype-note">Bản xem mẫu · Nội dung được lưu trên thiết bị này.</p>}
          </fieldset>
        </form>
        <aside className="review-sidebar">
          <section className="review-rating-card" aria-busy={listLoading}>
            <span className="review-eyebrow">ĐIỂM ĐÁNH GIÁ TRUNG BÌNH</span>
            <div className="review-average"><strong>{scoreText(summary.average)}</strong>{summary.count > 0 && <Stars value={Math.round(summary.average)} />}</div>
            <p>{listLoading ? 'Đang tải điểm đánh giá…' : listError ? 'Chưa tải được điểm đánh giá.' : `Dựa trên ${summary.count} lượt đánh giá`}</p>
            <div className="review-distribution">{starValues.map((star) => <button type="button" key={star} disabled={listLoading || Boolean(listError)} className={filter === star ? 'selected' : ''} onClick={() => changeFilter(filter === star ? 0 : star)}><span>{star} <b>★</b></span><i><i style={{ width: `${summary.count ? (summary.distribution[star] || 0) / summary.count * 100 : 0}%` }} /></i><span>{summary.distribution[star] || 0}</span></button>)}</div>
            <div className="review-category-scores">{categories.map(({ key, label }) => <div key={key}><span>{label}</span><strong>{scoreText(summary.categoryAverages[key])}</strong></div>)}</div>
            <p className="review-rating-foot"><img src={badgeCheck} alt="" /> Đánh giá từ kỳ nghỉ đã xác minh</p>
          </section>
          <section className="review-help-card"><img src={messageHeart} alt="" /><span className="review-eyebrow">KNOCK LUÔN LẮNG NGHE</span><h3>Mỗi lời nhắn đều có ý nghĩa.</h3><p>Đội ngũ nhỏ của Knock đọc từng chia sẻ để chăm chút nơi này tốt hơn mỗi ngày.</p><a href={siteHref('contact')}>Trò chuyện với Knock ↗</a></section>
          <div className="review-help-small"><strong>Cần hỗ trợ?</strong><p>Gửi lời nhắn cho Knock nếu bạn cần giúp đỡ với đánh giá của mình.</p><a href={siteHref('contact')}>Liên hệ chúng mình ↗</a></div>
        </aside>
      </div>}

      <section className="review-list-section" id="guest-reviews">
        <div className="review-list-heading"><div><p className="review-eyebrow">NHỮNG CÂU CHUYỆN Ở KNOCK</p><h2>Lời khách kể.</h2><p>{listLoading ? 'Đang tải các chia sẻ…' : listError ? 'Chưa tải được các chia sẻ.' : `${total} chia sẻ${filter ? ` ở mức ${filter} sao` : ' từ những kỳ nghỉ đã qua'}`}</p></div><label>Sắp xếp <select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1) }}><option value="newest">Mới nhất</option><option value="highest">Điểm cao nhất</option><option value="lowest">Điểm thấp nhất</option></select></label></div>
        <div className="review-filter-row"><span>Lọc theo số sao</span><button className={!filter ? 'selected' : ''} onClick={() => changeFilter(0)}>Tất cả <small>{summary.count}</small></button>{starValues.map((star) => <button key={star} className={filter === star ? 'selected' : ''} onClick={() => changeFilter(filter === star ? 0 : star)}>{star} ★ <small>{summary.distribution[star] || 0}</small></button>)}</div>
        {helpfulError && <p className="review-form-error" role="alert">{helpfulError}</p>}
        {listLoading ? <p className="review-empty" role="status">Đang tải đánh giá…</p> : listError ? <div className="review-list-error" role="alert"><p>{listError}</p><button className="review-primary" onClick={retry}>Thử tải lại</button></div> : <div className="review-cards">{reviews.length ? reviews.map((review) => <ReviewCard key={review.id} review={review} onHelpful={helpful} helpfulBusy={helpfulBusy === review.id} voted={helpfulVotes[review.id]} />) : <div className="review-empty">{filter ? 'Chưa có đánh giá ở mức sao này.' : 'Chưa có chia sẻ nào. Hãy kể Knock nghe về kỳ nghỉ của bạn nhé.'}</div>}</div>}
        <div className="review-pagination"><span>Trang {page} / {pageCount}</span><div><button aria-label="Trang trước" disabled={listLoading || page <= 1} onClick={() => setPage((value) => value - 1)}>←</button><button className="current" aria-current="page">{page}</button><button aria-label="Trang sau" disabled={listLoading || page >= pageCount} onClick={() => setPage((value) => value + 1)}>→</button></div></div>
      </section>
    </main>
    <Footer />
  </div>
}
