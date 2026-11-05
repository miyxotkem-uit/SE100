const REVIEWS_KEY = 'knock_guest_reviews_v1'

export function getDemoReviewBooking() {
  return { bookingCode: 'DEMO-REVIEW', guestName: 'Bạn', roomName: 'Phòng Nook', checkIn: '2026-10-22', checkOut: '2026-10-24', nights: 2, status: 'da_tra_phong' }
}

export function readGuestReviews() {
  try {
    const value = JSON.parse(localStorage.getItem(REVIEWS_KEY) || '[]')
    return Array.isArray(value) ? value : []
  } catch { return [] }
}

export function saveGuestReview(review) {
  const reviews = readGuestReviews().filter((item) => String(item.bookingCode) !== String(review.bookingCode))
  localStorage.setItem(REVIEWS_KEY, JSON.stringify([review, ...reviews]))
}
