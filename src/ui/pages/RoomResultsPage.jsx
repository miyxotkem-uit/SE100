import { useEffect, useMemo, useRef, useState } from 'react'
import RoomSearchForm from '../components/RoomSearchForm.jsx'
import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'
import gardenSide from '../assets/garden-side.png'
import porchSide from '../assets/porch-side.png'

const rooms = [
  { id: 'nook1', name: 'Nook1', type: 'Tiêu chuẩn 2 · Tối đa 3 khách', description: 'Một góc vườn yên bình', price: 1200000, image: roomNook1, photos: [roomNook1, gardenSide, porchSide], amenities: ['WiFi', 'Điều hòa', 'Bếp', 'Ban công'], area: '42 m²', bed: '1 giường đôi Queen' },
  { id: 'nook2', name: 'Nook2', type: 'Tiêu chuẩn 2 · Tối đa 3 khách', description: 'Đón nắng qua ô cửa', price: 1400000, image: roomNook2, photos: [roomNook2, porchSide, gardenSide], amenities: ['WiFi', 'Điều hòa', 'Bếp', 'Ban công'], area: '38 m²', bed: '1 giường đôi Queen' },
]

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'
const formatDate = (value) => value ? new Intl.DateTimeFormat('vi-VN').format(new Date(`${value}T00:00:00`)) : '24/10/2026'

function RoomCard({ room, selected, onToggle, onDetails }) {
  const [photoIndex, setPhotoIndex] = useState(0)
  return (
    <article className={`room-card${selected ? ' selected' : ''}`}>
      <div className="room-card-top">
        <div className="room-photo"><img src={room.photos[photoIndex]} alt={`${room.name} · ${photoIndex + 1}/3`} /></div>
        <div className="room-card-description">
          <button className="room-details-link" type="button" onClick={() => onDetails(room)}>⊞ Xem tiện ích <span>●</span></button>
          <h2>{room.name}</h2>
          <p>{room.type}</p>
          <p>{room.description}</p>
          <strong>{formatMoney(room.price)} / đêm</strong>
        </div>
      </div>
      <div className="room-card-controls">
        <div className="room-carousel-controls">
          <button type="button" aria-label={`Ảnh trước của ${room.name}`} onClick={() => setPhotoIndex((photoIndex + room.photos.length - 1) % room.photos.length)}>‹</button>
          <div className="room-photo-dots">{room.photos.map((_, index) => <button className={index === photoIndex ? 'active' : ''} type="button" key={index} aria-label={`Xem ảnh ${index + 1}`} onClick={() => setPhotoIndex(index)} />)}</div>
          <span>{photoIndex + 1}/3</span>
          <button type="button" aria-label={`Ảnh tiếp theo của ${room.name}`} onClick={() => setPhotoIndex((photoIndex + 1) % room.photos.length)}>›</button>
        </div>
        <p className="room-amenities">{room.amenities.join(' · ')}</p>
        <label className="room-select"><input type="checkbox" checked={selected} onChange={() => onToggle(room)} /> Chọn phòng · {selected ? 'Đã chọn' : 'Chưa chọn'}</label>
      </div>
    </article>
  )
}

export default function RoomResultsPage({ search, onSearch, onBack, onBook, focusBookingAction = false, onFocusRestored }) {
  const [selectedIds, setSelectedIds] = useState(['nook1', 'nook2'])
  const [detailRoom, setDetailRoom] = useState(null)
  const bookingActionRef = useRef(null)
  const chosen = useMemo(() => rooms.filter((room) => selectedIds.includes(room.id)), [selectedIds])
  const total = chosen.reduce((sum, room) => sum + room.price, 0) * Math.max(search?.nights ?? 1, 1)

  useEffect(() => {
    if (!focusBookingAction) return undefined
    const frame = window.requestAnimationFrame(() => {
      const button = bookingActionRef.current
      if (!button) return
      button.scrollIntoView({ behavior: 'smooth', block: 'center' })
      button.focus({ preventScroll: true })
      onFocusRestored?.(false)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [focusBookingAction, onFocusRestored])

  function toggle(room) {
    setSelectedIds((current) => current.includes(room.id) ? current.filter((id) => id !== room.id) : [...current, room.id])
  }

  return (
    <main className="results-page">
      <button className="text-button" type="button" onClick={onBack}>← Sửa thông tin tìm phòng</button>
      <section className="page-intro compact-intro" aria-labelledby="results-title">
        <p className="eyebrow">BƯỚC 1/4 · CHỌN PHÒNG</p>
        <h1 id="results-title">Chọn những góc nhỏ cho cả nhóm.</h1>
        <p className="intro-copy">{search?.adults ?? 4} người lớn, {chosen.length} căn phòng. Bạn có thể chọn nhiều phòng và xem tiện ích riêng của từng căn.</p>
      </section>
      <RoomSearchForm compact initialValues={search} onSearch={onSearch} />
      <div className="results-heading"><h2>{rooms.length} căn phòng phù hợp</h2><span>{formatDate(search?.checkIn)}–{formatDate(search?.checkOut)} · {search?.nights ?? 1} đêm</span></div>
      <div className="room-grid">
        {rooms.map((room) => <RoomCard key={room.id} room={room} selected={selectedIds.includes(room.id)} onToggle={toggle} onDetails={setDetailRoom} />)}
      </div>
      <aside className="info-banner surcharge-banner"><span className="info-icon">i</span><div><strong>Vượt số khách tiêu chuẩn: phụ thu X VNĐ/người</strong><p>X: [ĐIỀN SAU]. Mỗi phòng tiêu chuẩn 2, tối đa 3 khách. Nhóm của bạn: {search?.adults ?? 4} người lớn mỗi phòng, phụ thu 0đ minh họa.</p></div></aside>
      <div className="selection-summary">
        <div><strong>Đã chọn {chosen.length} phòng</strong><p>{chosen.map((room) => room.name).join(' + ') || 'Chưa chọn phòng'} · {search?.adults ?? 4} người lớn · {search?.nights ?? 1} đêm</p></div>
        <div className="selection-total"><strong>{formatMoney(total)}</strong><p>Tiền phòng · minh họa · Phụ thu 0đ</p></div>
        <button ref={bookingActionRef} className="primary-button" type="button" disabled={!chosen.length} onClick={() => onBook(chosen)}>Đặt phòng ↗</button>
      </div>

      {detailRoom && <div className="dialog-backdrop" role="presentation" onClick={() => setDetailRoom(null)}>
        <section className="room-detail-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={(event) => event.stopPropagation()}>
          <button className="dialog-close" type="button" aria-label="Đóng" onClick={() => setDetailRoom(null)}>×</button>
          <h2 id="detail-title">{detailRoom.name} · Một góc bình yên</h2>
          <p className="room-detail">Không gian riêng của bạn · Ảnh và thông tin minh họa</p>
          <img className="drawer-main-image" src={detailRoom.image} alt={detailRoom.name} />
          <div className="drawer-thumbnails">{detailRoom.photos.map((photo, i) => <img src={photo} alt={`${detailRoom.name} · ảnh ${i + 1}`} key={photo} />)}</div>
          <h3>Tiện ích riêng của {detailRoom.name}</h3>
          <div className="drawer-amenities">{detailRoom.amenities.map((item) => <span key={item}>♧ {item}</span>)}<span>♨ Bồn tắm</span></div>
          <div className="room-description-panel"><strong>{detailRoom.area} · {detailRoom.bed}</strong><p>Tiêu chuẩn 2 khách · Tối đa 3 khách</p><p>Bạn còn hưởng vườn, ban công riêng và phòng tắm trong căn. Khu vực riêng tư, không dùng chung với phòng khác.</p><small>Diện tích và loại giường minh họa.</small></div>
          <aside className="info-banner"><span className="info-icon">i</span><div><strong>Vượt số khách tiêu chuẩn: phụ thu X VNĐ/người</strong><p>X: [ĐIỀN SAU]. Phụ thu minh họa 0đ.</p></div></aside>
          <p className="drawer-price">{formatMoney(detailRoom.price)} / đêm</p>
          <label className="room-select"><input type="checkbox" checked={selectedIds.includes(detailRoom.id)} onChange={() => toggle(detailRoom)} /> Chọn phòng · {detailRoom.name} {selectedIds.includes(detailRoom.id) ? 'đã chọn' : 'chưa chọn'}</label>
          <p className="demo-note">{chosen.map((room) => room.name).join(' + ') || 'Chưa chọn phòng'} · Đã chọn {chosen.length} phòng · Tổng {formatMoney(total)}</p>
          <button className="primary-button wide-button" type="button" onClick={() => setDetailRoom(null)}>Giữ lựa chọn và đóng ↗</button>
          <button className="secondary-button wide-button" type="button" disabled={!chosen.length} onClick={() => { onBook(chosen); setDetailRoom(null) }}>Đặt phòng ↗</button>
        </section>
      </div>}
    </main>
  )
}
