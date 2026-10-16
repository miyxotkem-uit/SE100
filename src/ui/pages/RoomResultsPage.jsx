import { useEffect, useMemo, useRef, useState } from 'react'
import RoomSearchForm from '../components/RoomSearchForm.jsx'
import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'
import gardenSide from '../assets/garden-side.png'
import porchSide from '../assets/porch-side.png'

const DEFAULT_ROOMS = [
  {
    id: 'nook1',
    name: 'Nook 1 - Vườn Yên',
    type: 'Tiêu chuẩn 2 · Tối đa 3 khách',
    description: 'Một góc vườn yên bình, cửa kính lớn nhìn ra vườn hoa nhỏ',
    price: 1200000,
    max_guests: 3,
    image: roomNook1,
    photos: [roomNook1, gardenSide, porchSide],
    amenities: ['WiFi', 'Điều hòa', 'Bếp', 'Ban công', 'Nước nóng'],
    area: '42 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook2',
    name: 'Nook 2 - Nắng Mai',
    type: 'Tiêu chuẩn 2 · Tối đa 3 khách',
    description: 'Đón nắng qua ô cửa gỗ mộc, không gian ấm cúng và thoáng đãng',
    price: 1400000,
    max_guests: 3,
    image: roomNook2,
    photos: [roomNook2, porchSide, gardenSide],
    amenities: ['WiFi', 'Điều hòa', 'Bếp', 'Ban công', 'Bồn tắm'],
    area: '38 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook3',
    name: 'Nook 3 - Gió Chiều',
    type: 'Phòng Đôi Ban Công · Tối đa 2 khách',
    description: 'Ban công thoáng gió nhìn ra rặng thông, thích hợp cho cặp đôi',
    price: 1100000,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Ban công', 'Máy sấy', 'Nước nóng'],
    area: '32 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook4',
    name: 'Nook 4 - Áp Mái',
    type: 'Studio Áp Mái · Tối đa 2 khách',
    description: 'Phòng áp mái lãng mạn với cửa sổ trời ngắm sao đêm',
    price: 1300000,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bếp mini', 'Cửa sổ trời', 'Nước nóng'],
    area: '30 m²',
    bed: '1 giường đôi Queen'
  },
  {
    id: 'nook5',
    name: 'Nook 5 - Gia Đình',
    type: 'Phòng Gia Đình · Tối đa 4 khách',
    description: 'Không gian rộng rãi cho gia đình nhỏ hoặc nhóm bạn 4 người',
    price: 1900000,
    max_guests: 4,
    image: 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1540518614846-7ede433c4ef5?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bếp đầy đủ', 'Ban công lớn', 'Sofa', 'Tủ lạnh'],
    area: '56 m²',
    bed: '2 giường đôi Queen'
  },
  {
    id: 'nook6',
    name: 'Nook 6 - Mộc Trầm',
    type: 'Phòng Deluxe · Tối đa 2 khách',
    description: 'Thiết kế nội thất gỗ tự nhiên mộc mạc, yên tĩnh thư giãn',
    price: 1350000,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Bàn làm việc', 'Ban công', 'Máy pha cà phê'],
    area: '36 m²',
    bed: '1 giường đôi King'
  },
  {
    id: 'nook7',
    name: 'Nook 7 - Cỏ May',
    type: 'Phòng Twin 2 Giường · Tối đa 2 khách',
    description: 'Trang bị 2 giường đơn êm ái, phù hợp cho đôi bạn đi du lịch cùng nhau',
    price: 1050000,
    max_guests: 2,
    image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Tủ lạnh mini', 'Nước nóng'],
    area: '30 m²',
    bed: '2 giường đơn 1m2'
  },
  {
    id: 'nook8',
    name: 'Nook 8 - Vườn Trà',
    type: 'Phòng Tiêu Chuẩn · Tối đa 3 khách',
    description: 'Lối đi riêng hướng ra đồi xanh, hiên thưởng trà thoáng mát',
    price: 1250000,
    max_guests: 3,
    image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80',
    photos: ['https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80'],
    amenities: ['WiFi', 'Điều hòa', 'Hiên thưởng trà', 'Bếp mini'],
    area: '40 m²',
    bed: '1 giường Queen + 1 sofa bed'
  },
  {
    id: 'nook9',
    name: 'Nook 9 - Panorama Penthouse',
    type: 'Phòng Cao Cấp · Tối đa 4 khách',
    description: 'Tầm nhìn 360 độ toàn cảnh thung lũng, ban công rộng và bồn tắm thư giãn',
    price: 2200000,
    max_guests: 4,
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
          <strong>{formatMoney(room.price)} / đêm</strong>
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

export default function RoomResultsPage({ search, onSearch, onBack, onBook, focusBookingAction = false, onFocusRestored }) {
  const [rooms, setRooms] = useState(DEFAULT_ROOMS)
  const [existingBookings, setExistingBookings] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [detailRoom, setDetailRoom] = useState(null)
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
          const formatted = data.map((r) => ({
            ...r,
            price: Number(r.price),
            max_guests: Number(r.max_guests || 3),
            photos: Array.isArray(r.photos) && r.photos.length > 0 ? r.photos : [r.image],
            amenities: Array.isArray(r.amenities) ? r.amenities : []
          }))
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

  const totalGuests = (Number(search?.adults) || 2) + (Number(search?.children) || 0)

  // Quy tắc BR-03 (Sức chứa) & BR-04 (Chống trùng lịch):
  // 1. Sức chứa tối đa của phòng phải >= số khách
  // 2. Phòng không bị trùng lịch với bất kỳ đơn đặt phòng nào đang có hiệu lực
  const availableRooms = useMemo(() => {
    const checkIn = search?.checkIn || '2026-10-24'
    const checkOut = search?.checkOut || '2026-10-25'

    return rooms.filter((room) => {
      // 1. Kiểm tra sức chứa
      const maxGuests = Number(room.max_guests || 2)
      if (totalGuests > maxGuests) return false

      // 2. Kiểm tra trùng lịch với các đơn trong CSDL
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
  }, [rooms, totalGuests, search, existingBookings])

  const chosen = useMemo(() => availableRooms.filter((room) => selectedIds.includes(room.id)), [availableRooms, selectedIds])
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
      <button className="text-button" type="button" onClick={onBack}>← Sửa thông tin tìm phòng</button>
      <section className="page-intro compact-intro" aria-labelledby="results-title">
        <p className="eyebrow">BƯỚC 1/4 · CHỌN PHÒNG</p>
        <h1 id="results-title">Chọn những góc nhỏ cho cả nhóm.</h1>
        <p className="intro-copy">{search?.adults ?? 2} người lớn, {chosen.length} căn phòng đã chọn. Bạn có thể chọn nhiều phòng và xem tiện ích riêng của từng căn.</p>
      </section>
      <RoomSearchForm compact initialValues={search} onSearch={onSearch} />
      <div className="results-heading">
        <h2>{availableRooms.length} căn phòng phù hợp</h2>
        <span>{formatDate(search?.checkIn)}–{formatDate(search?.checkOut)} · {search?.nights ?? 1} đêm</span>
      </div>
      {availableRooms.length > 0 ? (
        <div className="room-grid">
          {availableRooms.map((room) => (
            <RoomCard key={room.id} room={room} selected={selectedIds.includes(room.id)} onToggle={toggle} onDetails={setDetailRoom} />
          ))}
        </div>
      ) : (
        <div className="empty-rooms-banner" style={{ textAlign: 'center', padding: '3rem 1.5rem', background: '#faf8f5', borderRadius: '12px', margin: '2rem 0', border: '1px dashed #d6cec4' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: '#333' }}>Không có phòng nào đủ sức chứa cho {totalGuests} khách</h3>
          <p style={{ color: '#777', maxWidth: '480px', margin: '0 auto 1.5rem' }}>
            Các căn phòng của homestay có sức chứa tối đa từ 2 đến 4 khách. Vui lòng giảm số lượng khách cho mỗi phòng hoặc chia đoàn để đặt nhiều phòng.
          </p>
          <button className="secondary-button" type="button" onClick={onBack}>← Đổi tiêu chí tìm kiếm</button>
        </div>
      )}
      <aside className="info-banner surcharge-banner">
        <span className="info-icon">i</span>
        <div>
          <strong>Vượt số khách tiêu chuẩn: phụ thu X VNĐ/người</strong>
          <p>Mỗi phòng có sức chứa từ 2 đến 4 khách. Nhóm của bạn: {search?.adults ?? 2} người lớn, phụ thu 0đ minh họa.</p>
        </div>
      </aside>
      <div className="selection-summary">
        <div>
          <strong>Đã chọn {chosen.length} phòng</strong>
          <p>{chosen.map((room) => room.name).join(' + ') || 'Chưa chọn phòng'} · {search?.adults ?? 2} người lớn · {search?.nights ?? 1} đêm</p>
        </div>
        <div className="selection-total">
          <strong>{formatMoney(total)}</strong>
          <p>Tiền phòng · Phụ thu 0đ</p>
        </div>
        <button ref={bookingActionRef} className="primary-button" type="button" disabled={!chosen.length} onClick={() => onBook(chosen)}>
          Đặt phòng ↗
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
              {detailRoom.amenities?.map((item) => (
                <span key={item}>♧ {item}</span>
              ))}
            </div>
            <div className="room-description-panel">
              <strong>{detailRoom.area} · {detailRoom.bed}</strong>
              <p>{detailRoom.type}</p>
              <p>{detailRoom.description}</p>
            </div>
            <p className="drawer-price">{formatMoney(detailRoom.price)} / đêm</p>
            <label className="room-select">
              <input type="checkbox" checked={selectedIds.includes(detailRoom.id)} onChange={() => toggle(detailRoom)} /> Chọn phòng · {detailRoom.name} {selectedIds.includes(detailRoom.id) ? 'đã chọn' : 'chưa chọn'}
            </label>
            <button className="primary-button wide-button" type="button" onClick={() => setDetailRoom(null)}>
              Giữ lựa chọn và đóng ↗
            </button>
          </section>
        </div>
      )}
    </main>
  )
}
