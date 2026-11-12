import { useEffect, useMemo, useRef, useState } from 'react'
import RoomSearchForm from '../components/RoomSearchForm.jsx'
import RoomReviews from '../components/RoomReviews.jsx'
import { SUPABASE_URL, SUPABASE_KEY } from '../staff-client.js'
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

function RoomCard({ room, selected, recommended = false, onToggle, onDetails }) {
  const [photoIndex, setPhotoIndex] = useState(0)
  const photos = room.photos?.length ? room.photos : [room.image]

  return (
    <article className={`room-card${selected ? ' selected' : ''}${recommended ? ' recommended' : ''}`}>
      <div className="room-card-top">
        <div className="room-photo">
          <img src={photos[photoIndex] || room.image} alt={`${room.name} · ${photoIndex + 1}/${photos.length}`} />
        </div>
        <div className="room-card-description">
          <button className="room-details-link" type="button" onClick={() => onDetails(room)}>⊞ Xem tiện ích</button>
          {recommended && <span className="room-recommendation-tag">Đề xuất cho nhóm bạn</span>}
          <h2>{room.name}</h2>
          <RoomReviews roomId={room.id} compact />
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
    if (!SUPABASE_URL || !SUPABASE_KEY) return
    // 1. Lấy danh sách phòng
    fetch(`${SUPABASE_URL}/rest/v1/rooms?select=*&order=id`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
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
    fetch(`${SUPABASE_URL}/rest/v1/bookings?select=*`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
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

  const adults = Math.min(20, Math.max(1, Number(search?.adults) || 2))
  const children = Math.min(20, Math.max(0, Number(search?.children) || 0))
  const guestTotal = adults + children
  const requestedRoomCount = Math.min(9, Math.max(1, Number(search?.roomCount) || 1))
  const nights = Math.max(search?.nights ?? 1, 1)

  // Tìm phòng theo ngày và mức sức chứa tối đa cho từng căn.
  const availableRooms = useMemo(() => {
    const checkIn = search?.checkIn || '2026-10-24'
    const checkOut = search?.checkOut || '2026-10-25'

    return rooms.filter((room) => {
      if (room.is_active === false) return false
      const biTrungLich = existingBookings.some((don) => {
        const occupiedIds = [...(Array.isArray(don.room_ids) ? don.room_ids : []), don.room_id].filter(Boolean).map(String)
        const phongBiChiem = occupiedIds.includes(String(room.id))
        if (!phongBiChiem) return false

        // Chờ duyệt vẫn chiếm lịch; lượt chờ thanh toán chỉ chiếm trong 15 phút.
        const conHieuLuc = ['cho_duyet_coc', 'da_dat', 'da_nhan_phong'].includes(don.status)
          || (don.status === 'cho_thanh_toan' && Date.now() < Date.parse(don.created_at) + 15 * 60 * 1000)
        if (!conHieuLuc) return false

        // Ràng buộc BR-04: Hai khoảng ngày giao nhau khi checkIn < don.check_out && don.check_in < checkOut
        const giaoNgay = checkIn < don.check_out && don.check_in < checkOut
        return giaoNgay
      })

      return !biTrungLich
    })
  }, [rooms, search?.checkIn, search?.checkOut, existingBookings])

  const recommendation = useMemo(() => {
    const maxRooms = Math.min(9, availableRooms.length)
    const findCombination = (roomCount) => {
      let best = null
      const selected = []

      function visit(startIndex) {
        if (selected.length === roomCount) {
          const capacity = selected.reduce((sum, room) => sum + (Number(room.max_guests ?? room.capacity) || 0), 0)
          if (capacity < guestTotal) return
          const standard = selected.reduce((sum, room) => {
            const typeStandard = Number(String(room.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1])
            return sum + (Number(room.standard_guests) || typeStandard || 2)
          }, 0)
          const roomTotal = selected.reduce((sum, room) => sum + Number(room.price_min ?? room.price ?? 0), 0) * nights
          const surcharge = Math.max(0, adults - standard) * 100000 * nights
          const total = roomTotal + surcharge
          const excessCapacity = capacity - guestTotal
          if (!best || total < best.total || (total === best.total && excessCapacity < best.excessCapacity)) {
            best = { rooms: [...selected], capacity, standard, roomTotal, surcharge, total, excessCapacity, count: roomCount }
          }
          return
        }
        const remaining = roomCount - selected.length
        for (let index = startIndex; index <= availableRooms.length - remaining; index += 1) {
          selected.push(availableRooms[index])
          visit(index + 1)
          selected.pop()
        }
      }

      visit(0)
      return best
    }

    for (let count = requestedRoomCount; count <= maxRooms; count += 1) {
      const match = findCombination(count)
      if (match) return match
    }
    return null
  }, [availableRooms, adults, guestTotal, requestedRoomCount, nights])

  const chosen = useMemo(() => availableRooms.filter((room) => selectedIds.includes(room.id)), [availableRooms, selectedIds])
  const chosenCapacity = chosen.reduce((sum, room) => sum + Number(room.max_guests || 0), 0)
  const chosenStandard = chosen.reduce((sum, room) => {
    const typeStandard = Number(String(room.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1])
    return sum + (Number(room.standard_guests) || typeStandard || 2)
  }, 0)
  const roomSubtotal = chosen.reduce((sum, room) => sum + Number(room.price_min ?? room.price ?? 0), 0) * nights
  const total = roomSubtotal + Math.max(0, adults - chosenStandard) * 100000 * nights
  const recommendedIds = recommendation?.rooms.map((room) => room.id) || []

  useEffect(() => {
    setSelectedIds(recommendedIds)
  }, [recommendedIds.join('|')])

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
        <p className="intro-copy">Tìm phòng cho {adults} người lớn và {children} trẻ em, với ít nhất {requestedRoomCount} phòng. Knock sẽ gợi ý tổ hợp phòng phù hợp theo sức chứa và giá.</p>
      </section>
      <RoomSearchForm compact initialValues={search} onSearch={onSearch} />
      <div className="results-heading">
        <h2>{availableRooms.length} phòng đang trống</h2>
        <span>{formatDate(search?.checkIn)}–{formatDate(search?.checkOut)} · {search?.nights ?? 1} đêm</span>
      </div>
      {recommendation ? <aside className="room-recommendation">
        <div className="room-recommendation-copy">
          <span className="room-recommendation-eyebrow">GỢI Ý TỰ ĐỘNG</span>
          <strong>{recommendation.count} phòng cho {guestTotal} khách ({adults} người lớn, {children} trẻ em)</strong>
          <p>{recommendation.rooms.map((room) => room.name).join(' · ')} · sức chứa tối đa {recommendation.capacity} khách</p>
          {recommendation.count > requestedRoomCount && <small>Để đủ sức chứa, cần thêm {recommendation.count - requestedRoomCount} phòng so với số lượng bạn chọn.</small>}
        </div>
        <div className="room-recommendation-price"><strong>{formatMoney(recommendation.total)}</strong><span>ước tính {nights} đêm, chưa gồm phụ thu trẻ em theo độ tuổi</span></div>
        <button type="button" className="room-recommendation-action" onClick={() => setSelectedIds(recommendedIds)}>
          {recommendedIds.length === selectedIds.length && recommendedIds.every((id) => selectedIds.includes(id)) ? 'Đã chọn gợi ý' : 'Chọn combo này'}
        </button>
      </aside> : <aside className="room-recommendation unavailable" role="status">
        <div className="room-recommendation-copy"><span className="room-recommendation-eyebrow">CHƯA CÓ TỔ HỢP PHÙ HỢP</span><strong>Chưa tìm được {requestedRoomCount} phòng trở lên cho {guestTotal} khách</strong><p>Hãy thử tăng số phòng hoặc đổi ngày nhận phòng.</p></div>
      </aside>}
      {availableRooms.length > 0 ? (
        <div className="room-grid">
          {availableRooms.map((room) => (
            <RoomCard key={room.id} room={room} selected={selectedIds.includes(room.id)} recommended={recommendedIds.includes(room.id)} onToggle={toggle} onDetails={setDetailRoom} />
          ))}
        </div>
      ) : (
        <div className="empty-rooms-banner" role="status">
          <p className="empty-rooms-eyebrow">KHÔNG CÓ PHÒNG PHÙ HỢP</p>
          <h3>Chưa tìm thấy phòng đang trống</h3>
          <p>Không có phòng còn trống vào những ngày đã chọn. Hãy thử đổi ngày nhận hoặc trả phòng.</p>
        </div>
      )}
      <aside className="info-banner surcharge-banner">
        <span className="info-icon">i</span>
        <div>
          <strong>Thông tin khách nhập ở bước tiếp theo</strong>
          <p>Bạn tìm phòng cho {adults} người lớn và {children} trẻ em, yêu cầu từ {requestedRoomCount} phòng. Knock kiểm tra tổng sức chứa; ở bước tiếp theo chỉ cần nhập thông tin người đặt. Phụ thu trẻ em xác nhận theo độ tuổi.</p>
        </div>
      </aside>
      <div className="selection-summary">
        <div>
          <strong>Đã chọn {chosen.length} phòng · sức chứa tối đa {chosenCapacity} khách</strong>
          <p>{chosen.map((room) => room.name).join(' + ') || 'Chưa chọn phòng'} · {guestTotal} khách · {search?.nights ?? 1} đêm</p>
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
            <RoomReviews roomId={detailRoom.id} />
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
          <p>Bạn đang đặt cho <strong>{adults} người lớn và {children} trẻ em</strong>. {chosen.length} phòng đã chọn có sức chứa tối đa <strong>{chosenCapacity} khách</strong>. {guestTotal > chosenCapacity ? 'Sức chứa hiện chưa đủ; hãy quay lại chọn thêm phòng.' : 'Bạn chỉ cần nhập thông tin người đặt ở bước tiếp theo.'}</p>
          <button className="primary-button wide-button" type="button" disabled={guestTotal > chosenCapacity} onClick={() => { setShowCapacityConfirm(false); onBook(chosen) }}>Tiếp tục nhập thông tin ↗</button>
          <button className="secondary-button wide-button" type="button" onClick={() => setShowCapacityConfirm(false)}>Quay lại chọn thêm phòng</button>
        </section>
      </div>}
    </main>
  )
}
