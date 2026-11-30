import './BookingInfoCard.css'

export default function BookingInfoCard({
  bookingCode,
  roomCode,
  roomName,
  roomImage,
  guests,
  nights,
  checkInDate,
  checkInTime,
  checkOutDate,
  checkOutTime,
  totalStay,
  depositPaid,
  additionalPaid = 0,
  isUndo = false,
  bookingStatusLabel,
}) {
  const money = (val) => val == null ? '—' : new Intl.NumberFormat('vi-VN').format(val) + ' đ'

  return (
    <aside className="cancellation-booking-card" aria-label="Thông tin phòng đã đặt">
      {roomImage && (
        <div className="card-image-wrap">
          <img src={roomImage} alt={roomName} className="card-room-photo" />
        </div>
      )}

      <div className="card-content">
        <div className="card-meta-header">
          <span className="booking-code">{bookingCode}</span>
          <span className="status-badge-cancelled">
            • {bookingStatusLabel}
          </span>
        </div>

        <h2 className="card-room-name">{roomName}</h2>
        <p className="card-room-sub">
          {[`Mã phòng ${roomCode}`, guests != null && `${guests} khách`, nights != null && `${nights} đêm`].filter(Boolean).join(' · ')}
        </p>

        <hr className="card-divider" />

        <div className="card-schedule-grid">
          <div className="schedule-item">
            <span className="schedule-label">Nhận phòng</span>
            <strong className="schedule-date">{checkInDate || '—'}</strong>
            <span className="schedule-time">{checkInTime}</span>
          </div>
          <div className="schedule-item">
            <span className="schedule-label">Trả phòng</span>
            <strong className="schedule-date">{checkOutDate || '—'}</strong>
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
            <span>{isUndo ? 'Tiền đã thanh toán khi đặt' : 'Tiền cọc đã thanh toán'}</span>
            <strong className="financial-value">{money(depositPaid)}</strong>
          </div>
          {isUndo && additionalPaid > 0 && (
            <div className="financial-row">
              <span>Tiền thu thêm lúc trả phòng</span>
              <strong className="financial-value">{money(additionalPaid)}</strong>
            </div>
          )}
        </div>

      </div>
    </aside>
  )
}
