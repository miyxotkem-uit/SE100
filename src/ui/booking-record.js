import { calculateBookingPrice } from './guest-pricing.js'

export function createBookingRecord({ rooms, search, details, code, status, depositPercent, benefit, paymentMethod, receiptPath }) {
  const nights = Math.max(search?.nights ?? 1, 1)
  const adults = Number(details?.adultsCount ?? search?.adults) || 1
  const children = Number(details?.childrenCount ?? search?.children) || 0
  const { total } = calculateBookingPrice(rooms, details?.roomGuests, adults, children, nights)
  const primaryRoom = rooms[0]
  return {
    booking_code: code,
    room_id: primaryRoom?.id || null,
    room_ids: rooms.map((room) => room.id),
    guest_name: details?.name || '',
    guest_phone: details?.phone || '',
    guest_email: details?.email || '',
    admin_override_code: details?.adminOverrideCode?.trim() || null,
    guest_note: details?.note || '',
    check_in: search?.checkIn || new Date().toISOString().slice(0, 10),
    check_out: search?.checkOut || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    guests_count: adults + children,
    room_price: Number(primaryRoom?.price) || 0,
    nights,
    total_price: total,
    deposit_paid: ['cho_thanh_toan', 'cho_duyet_coc'].includes(status) ? 0 : Math.round(total * depositPercent / 100),
    deposit_percent: depositPercent,
    benefit: depositPercent === 100 ? benefit : null,
    payment_method: paymentMethod || 'vnpay',
    receipt_url: status === 'cho_duyet_coc' ? receiptPath : null,
    status,
  }
}
