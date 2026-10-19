import { useEffect, useMemo, useRef, useState } from 'react'
import RoomSearchForm from '../components/RoomSearchForm.jsx'
import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'
import gardenSide from '../assets/garden-side.png'
import porchSide from '../assets/porch-side.png'

const DEFAULT_ROOMS = [
  {
    id: 'nook1',
    name: 'VIP Trung Tâm · The Center Signature',
    type: 'Tiêu chuẩn 2 · Tối đa 4 khách',
    description: 'Phòng độc bản với tầm nhìn 360°, hồ bơi mini/Jacuzzi, máy chiếu và dịch vụ Butler.',
    price: 2500000, price_min: 2500000, price_max: 3500000, standard_guests: 2,
    max_guests: 4,
    image: roomNook1,
    photos: [roomNook1, gardenSide, porchSide],
    amenities: ['WiFi', 'Điều hòa', 'Bếp', 'Ban công', 'Nước nóng'],
    area: '42 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook2',
    name: 'Khu Đông · Sunrise Studio 1',
    type: 'Tiêu chuẩn 2 · Tối đa 2 khách',
    description: 'Ban công rộng để ngắm bình minh, có máy pha cà phê và võng lưới.',
    price: 800000, price_min: 800000, price_max: 1200000, standard_guests: 2,
    max_guests: 2,
    image: roomNook2,
    photos: [roomNook2, porchSide, gardenSide],
    amenities: ['WiFi', 'Điều hòa', 'Bếp', 'Ban công', 'Bồn tắm'],
    area: '38 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook3',
    name: 'Khu Đông · Sunrise Studio 2',
    type: 'Tiêu chuẩn 2 · Tối đa 2 khách',
    description: 'Ban công rộng để ngắm bình minh, có máy pha cà phê và võng lưới.',
    price: 800000, price_min: 800000, price_max: 1200000, standard_guests: 2,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Ban công', 'Máy sấy', 'Nước nóng'],
    area: '32 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook4',
    name: 'Khu Tây · Sunset Loft 1',
    type: 'Tiêu chuẩn 2 · Tối đa 3 khách',
    description: 'Loft dành cho cặp đôi, ban công rộng ngắm hoàng hôn, máy pha cà phê và võng lưới.',
    price: 800000, price_min: 800000, price_max: 1200000, standard_guests: 2,
    max_guests: 3,
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bếp mini', 'Cửa sổ trời', 'Nước nóng'],
    area: '30 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook5',
    name: 'Khu Tây · Sunset Loft 2',
    type: 'Tiêu chuẩn 2 · Tối đa 3 khách',
    description: 'Loft dành cho cặp đôi, ban công rộng ngắm hoàng hôn, máy pha cà phê và võng lưới.',
    price: 800000, price_min: 800000, price_max: 1200000, standard_guests: 2,
    max_guests: 3,
    image: 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bếp đầy đủ', 'Ban công lớn', 'Sofa', 'Tủ lạnh'],
    area: '56 m²',
    bed: '2 giường đôi Queen'
  },
  {
    id: 'nook6',
    name: 'Khu Nam · Garden Family 1',
    type: 'Tiêu chuẩn 4 · Tối đa 6 khách',
    description: 'Phòng rộng với hai giường Queen, bếp nhỏ và sân vườn BBQ chung.',
    price: 1500000, price_min: 1500000, price_max: 2200000, standard_guests: 4,
    max_guests: 6,
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bàn làm việc', 'Ban công', 'Máy pha cà phê'],
    area: '36 m²',
    bed: '1 giường đôi King'
  },
  {
    id: 'nook7',
    name: 'Khu Nam · Garden Family 2',
    type: 'Tiêu chuẩn 4 · Tối đa 6 khách',
    description: 'Phòng rộng với hai giường Queen, bếp nhỏ và sân vườn BBQ chung.',
    price: 1500000, price_min: 1500000, price_max: 2200000, standard_guests: 4,
    max_guests: 6,
    image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Tủ lạnh mini', 'Nước nóng'],
    area: '30 m²',
    bed: '2 giường đơn 1m2'
  },
  {
    id: 'nook8',
    name: 'Khu Bắc · Cozy Attic 1',
    type: 'Tiêu chuẩn 2 · Tối đa 2 khách',
    description: 'Gác mái ấm cúng, riêng tư, hướng ra rừng thông yên tĩnh.',
    price: 700000, price_min: 700000, price_max: 1000000, standard_guests: 2,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Hiên thưởng trà', 'Bếp mini'],
    area: '40 m²',
    bed: '1 giường Queen + 1 sofa bed'
  },
  {
    id: 'nook9',
    name: 'Khu Bắc · Cozy Attic 2',
    type: 'Tiêu chuẩn 2 · Tối đa 2 khách',
    description: 'Gác mái ấm cúng, riêng tư, hướng ra rừng thông yên tĩnh.',
    price: 700000, price_min: 700000, price_max: 1000000, standard_guests: 2,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bồn tắm view núi', 'Bếp cao cấp', 'Ban công Panorama'],
    area: '68 m²',
    bed: '2 giường King lớn'
  }
]

const formatMoney = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ'
const formatDate = (value) => value ? new Intl.DateTimeFormat('vi-VN').format(new Date(`${value}T00:00:00`)) : '24/10/2026'

function RoomCard({ room, selected, onToggle, onDetails }) {
  const [photoIndex, setPhotoIndex] = useState(0)
  const photos = room.photos?.length ? room.photos : [room.image]

  return (
    <article className={`room-card${selected ? ' selected' : ''}`}>
      <div className="room-card-top">
        <div className="room-photo">
          <img src={photos[photoIndex] || room.image} alt={`${room.name} · ${photoIndex + 1}/${photos.length}`} />
        </div>
        <div className="room-card-description">
          <button className="room-details-link" type="button" onClick={() => onDetails(room)}>⊞ Xem tiện ích <span>●</span></button>
          <h2>{room.name}</h2>
          <p>{room.type}</p>
          <p>{room.description}</p>
          <strong>{formatMoney(room.price_min ?? room.price)}{room.price_max > (room.price_min ?? room.price) ? `–${formatMoney(room.price_max)}` : ''} / đêm</strong>
        </div>
      </div>
      <div className="room-card-controls">
        <div className="room-carousel-controls">
          <button type="button" aria-label={`Ảnh trước của ${room.name}`} onClick={() => setPhotoIndex((photoIndex + photos.length - 1) % photos.length)}>‹</button>
          <div className="room-photo-dots">
            {photos.map((_, index) => (
              <button className={index === photoIndex ? 'active' : ''} type="button" key={index} aria-label={`Xem ảnh ${index + 1}`} onClick={() => setPhotoIndex(index)} />
            ))}
          </div>
          <span>{photoIndex + 1}/{photos.length}</span>
          <button type="button" aria-label={`Ảnh tiếp theo của ${room.name}`} onClick={() => setPhotoIndex((photoIndex + 1) % photos.length)}>›</button>
        </div>
        <p className="room-amenities">{room.amenities?.join(' · ') || 'WiFi · Điều hòa'}</p>
        <label className="room-select">
          <input type="checkbox" checked={selected} onChange={() => onToggle(room)} /> Chọn phòng · {selected ? 'Đã chọn' : 'Chưa chọn'}
        </label>
      </div>
    </article>
  )
}

export default function RoomResultsPage({ search, onSearch, onBook, focusBookingAction = false, onFocusRestored }) {
  const [rooms, setRooms] = useState(DEFAULT_ROOMS)
  const [existingBookings, setExistingBookings] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [detailRoom, setDetailRoom] = useState(null)
  const [showCapacityConfirm, setShowCapacityConfirm] = useState(false)
  const bookingActionRef = useRef(null)

  useEffect(() => {
    // 1. Lấy danh sách phòng
    fetch('https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/rooms?select=*&order=id', {
      headers: {
        apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
        Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const formatted = data.map((r) => {
            const fallback = DEFAULT_ROOMS.find((room) => room.id === String(r.id))
            const standardFromType = Number(String(r.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1])
            return {
              ...fallback,
              ...r,
              price: Number(r.price ?? fallback?.price ?? 0),
              price_min: Number(r.price_min ?? r.price ?? fallback?.price ?? 0),
              price_max: Number(r.price_max ?? r.price ?? fallback?.price ?? 0),
              standard_guests: Number(r.standard_guests ?? standardFromType ?? fallback?.standard_guests ?? 2),
              max_guests: Number(r.max_guests ?? r.capacity ?? fallback?.max_guests ?? 2),
              photos: Array.isArray(r.photos) && r.photos.length > 0 ? r.photos : fallback?.photos ?? [r.image],
              image: r.image || fallback?.image,
              amenities: Array.isArray(r.amenities) ? r.amenities : fallback?.amenities ?? []
            }
          })
          setRooms(formatted)
        }
      })
      .catch((err) => console.warn('Không tải được danh sách phòng từ Supabase:', err))

    // 2. Lấy danh sách các đơn đã đặt để loại trừ phòng bị trùng lịch
    fetch('https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/bookings?select=*', {
      headers: {
        apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
        Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setExistingBookings(data)
        }
      })
      .catch((err) => console.warn('Không tải được danh sách đặt phòng từ Supabase:', err))
  }, [])

  const requiredCapacity = Math.min(4, Math.max(2, Number(search?.requiredCapacity ?? search?.roomCapacity) || 4))

  // Tìm phòng theo ngày và mức sức chứa tối đa cho từng căn.
  const availableRooms = useMemo(() => {
    const checkIn = search?.checkIn || '2026-10-24'
    const checkOut = search?.checkOut || '2026-10-25'

    return rooms.filter((room) => {
      const maxGuests = Number(room.max_guests ?? room.capacity) || 0
      if (maxGuests < requiredCapacity) return false

      const biTrungLich = existingBookings.some((don) => {
        const phongBiChiem = don.room_id === room.id || (Array.isArray(don.room_ids) && don.room_ids.includes(room.id))
        if (!phongBiChiem) return false

        // Đơn đã hủy không chiếm phòng
        const conHieuLuc = don.status !== 'da_huy' && don.status !== 'cancelled'
        if (!conHieuLuc) return false

        // Ràng buộc BR-04: Hai khoảng ngày giao nhau khi checkIn < don.check_out && don.check_in < checkOut
        const giaoNgay = checkIn < don.check_out && don.check_in < checkOut
        return giaoNgay
      })

      return !biTrungLich
    })
  }, [rooms, requiredCapacity, search, existingBookings])

  const chosen = useMemo(() => availableRooms.filter((room) => selectedIds.includes(room.id)), [availableRooms, selectedIds])
  const chosenCapacity = chosen.reduce((sum, room) => sum + Number(room.max_guests || 0), 0)
  const total = chosen.reduce((sum, room) => sum + room.price, 0) * Math.max(search?.nights ?? 1, 1)

  useEffect(() => {
    setSelectedIds((current) => {
      return current.filter((id) => availableRooms.some((r) => r.id === id))
    })
  }, [availableRooms])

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
      <section className="page-intro compact-intro" aria-labelledby="results-title">
        <p className="eyebrow">BƯỚC 1/4 · CHỌN PHÒNG</p>
        <h1 id="results-title">Chọn phòng phù hợp với chuyến đi.</h1>
        <p className="intro-copy">Đang tìm phòng có thể chứa ít nhất {requiredCapacity} khách mỗi căn. Thông tin khách sẽ được nhập ở bước tiếp theo.</p>
      </section>
      <RoomSearchForm compact initialValues={search} onSearch={onSearch} />
      <div className="results-heading">
        <h2>{availableRooms.length} phòng đang trống · đủ chỗ từ {requiredCapacity} khách / phòng</h2>
        <span>{formatDate(search?.checkIn)}–{formatDate(search?.checkOut)} · {search?.nights ?? 1} đêm</span>
      </div>
      {availableRooms.length > 0 ? (
        <div className="room-grid">
          {availableRooms.map((room) => (
            <RoomCard key={room.id} room={room} selected={selectedIds.includes(room.id)} onToggle={toggle} onDetails={setDetailRoom} />
          ))}
        </div>
      ) : (
        <div className="empty-rooms-banner" role="status">
          <p className="empty-rooms-eyebrow">KHÔNG CÓ PHÒNG PHÙ HỢP</p>
          <h3>Chưa tìm thấy phòng đang trống</h3>
          <p>Không có phòng còn trống đủ chỗ cho ít nhất {requiredCapacity} khách mỗi căn vào ngày đã chọn. Hãy đổi ngày hoặc số khách cần chứa.</p>
        </div>
      )}
      <aside className="info-banner surcharge-banner">
        <span className="info-icon">i</span>
        <div>
          <strong>Thông tin khách nhập ở bước tiếp theo</strong>
          <p>Sau khi chọn phòng, thêm lần lượt người lớn và trẻ em. Tổng số khách phải nằm trong sức chứa của phòng đã chọn. Phụ thu được tính theo tuổi trẻ em và số khách vượt tiêu chuẩn.</p>
        </div>
      </aside>
      <div className="selection-summary">
        <div>
          <strong>Đã chọn {chosen.length} phòng · sức chứa tối đa {chosenCapacity} khách</strong>
          <p>{chosen.map((room) => room.name).join(' + ') || 'Chưa chọn phòng'} · {search?.nights ?? 1} đêm</p>
        </div>
        <div className="selection-total">
          <strong>{formatMoney(total)}</strong>
          <p>Giá tạm tính từ mức thấp nhất · chưa gồm phụ thu theo độ tuổi</p>
        </div>
        <button ref={bookingActionRef} className="primary-button" type="button" disabled={!chosen.length} onClick={() => setShowCapacityConfirm(true)}>
          Tiếp tục nhập thông tin ↗
        </button>
      </div>

      {detailRoom && (
        <div className="dialog-backdrop" role="presentation" onClick={() => setDetailRoom(null)}>
          <section className="room-detail-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={(event) => event.stopPropagation()}>
            <button className="dialog-close" type="button" aria-label="Đóng" onClick={() => setDetailRoom(null)}>×</button>
            <h2 id="detail-title">{detailRoom.name}</h2>
            <p className="room-detail">Không gian riêng của bạn · Ảnh và thông tin chi tiết</p>
            <img className="drawer-main-image" src={detailRoom.image} alt={detailRoom.name} />
            <div className="drawer-thumbnails">
              {detailRoom.photos?.map((photo, i) => (
                <img src={photo} alt={`${detailRoom.name} · ảnh ${i + 1}`} key={i} />
              ))}
            </div>
            <h3>Tiện ích riêng của {detailRoom.name}</h3>
            <div className="drawer-amenities">
              {detailRoom.amenities?.length ? detailRoom.amenities.map((item) => (
                <span key={item}>♧ {item}</span>
              )) : <p className="amenities-empty">Tiện ích của phòng này sẽ được cập nhật sớm.</p>}
            </div>
            <div className="room-description-panel">
              <strong>{detailRoom.area} · {detailRoom.bed}</strong>
              <p>{detailRoom.type}</p>
              <p>{detailRoom.description}</p>
            </div>
            <p className="drawer-price">{formatMoney(detailRoom.price_min ?? detailRoom.price)}{detailRoom.price_max > (detailRoom.price_min ?? detailRoom.price) ? `–${formatMoney(detailRoom.price_max)}` : ''} / đêm</p>
            <div className="drawer-actions">
              <label className="room-select">
                <input type="checkbox" checked={selectedIds.includes(detailRoom.id)} onChange={() => toggle(detailRoom)} /> Chọn phòng · {detailRoom.name} {selectedIds.includes(detailRoom.id) ? 'đã chọn' : 'chưa chọn'}
              </label>
              <button className="primary-button wide-button" type="button" onClick={() => setDetailRoom(null)}>
                Giữ lựa chọn và đóng ↗
              </button>
            </div>
          </section>
        </div>
      )}

      {showCapacityConfirm && <div className="dialog-backdrop" role="presentation" onClick={() => setShowCapacityConfirm(false)}>
        <section className="small-dialog capacity-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="capacity-confirm-title" onClick={(event) => event.stopPropagation()}>
          <button className="dialog-close" type="button" aria-label="Đóng" onClick={() => setShowCapacityConfirm(false)}>×</button>
          <p className="eyebrow">XÁC NHẬN SỨC CHỨA</p>
          <h2 id="capacity-confirm-title">Bạn muốn tiếp tục với sức chứa này?</h2>
          <p>{chosen.length} phòng bạn chọn có sức chứa tối đa tổng cộng <strong>{chosenCapacity} khách</strong>. Ở bước tiếp theo, hãy khai báo đủ số người đi cùng. Tổng số khách không được vượt sức chứa phòng; nếu chưa đủ, bạn có thể quay lại chọn thêm phòng.</p>
          <button className="primary-button wide-button" type="button" onClick={() => { setShowCapacityConfirm(false); onBook(chosen) }}>Tiếp tục nhập thông tin ↗</button>
          <button className="secondary-button wide-button" type="button" onClick={() => setShowCapacityConfirm(false)}>Quay lại chọn thêm phòng</button>
        </section>
      </div>}
    </main>
  )
}
