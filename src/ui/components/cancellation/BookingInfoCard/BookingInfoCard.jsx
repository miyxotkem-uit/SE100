import roomNook1 from '../../../assets/room-nook1.png'
import './BookingInfoCard.css'

export default function BookingInfoCard({
  bookingCode = 'KN-261024-084',
  roomCode = 'NK-01',
  roomName = 'Nook 1',
  roomImage = roomNook1,
  guests = '2 người lớn',
  nights = 2,
  checkInDate = '24/10/2026',
  checkInTime = '14:00 · Thứ Bảy',
  checkOutDate = '26/10/2026',
  checkOutTime = '12:00 · Thứ Hai',
  totalStay = 2400000,
  depositPaid = 1200000,
  cancellationPending = false,
}) {
  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'

  return (
    <aside className="cancellation-booking-card" aria-label="Thông tin phòng đã đặt">
      <div className="card-image-wrap">
        <img src={roomImage} alt={roomName} className="card-room-photo" />
      </div>

      <div className="card-content">
        <div className="card-meta-header">
          <span className="booking-code">{bookingCode}</span>
          <span className="status-badge-cancelled">
            • {cancellationPending ? 'Chờ xác nhận' : 'Đã hủy'}
          </span>
        </div>

        <h2 className="card-room-name">{roomName}</h2>
        <p className="card-room-sub">
          Mã phòng {roomCode} · {guests} · {nights} đêm
        </p>

        <hr className="card-divider" />

        <div className="card-schedule-grid">
          <div className="schedule-item">
            <span className="schedule-label">Nhận phòng</span>
            <strong className="schedule-date">{checkInDate}</strong>
            <span className="schedule-time">{checkInTime}</span>
          </div>
          <div className="schedule-item">
            <span className="schedule-label">Trả phòng</span>
            <strong className="schedule-date">{checkOutDate}</strong>
            <span className="schedule-time">{checkOutTime}</span>
          </div>
        </div>

        <hr className="card-divider" />

        <div className="card-financials">
          <div className="financial-row">
            <span>Tổng tiền lưu trú</span>
            <strong className="financial-value">{money(totalStay)}</strong>
          </div>
          <div className="financial-row">
            <span>Tiền cọc đã thanh toán</span>
            <strong className="financial-value">{money(depositPaid)}</strong>
          </div>
        </div>

        <p className="card-footnote">Ảnh và thông tin đặt phòng minh họa.</p>
      </div>
    </aside>
  )
}
