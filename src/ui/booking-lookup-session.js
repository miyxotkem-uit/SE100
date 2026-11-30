const SESSION_KEY = 'knock_booking_lookup'

export const BOOKING_LOOKUP_HASH = '#tra-cuu-don'

export function readBookingLookupOnReload() {
  try {
    if (window.location.hash !== BOOKING_LOOKUP_HASH
      || window.performance.getEntriesByType('navigation')[0]?.type !== 'reload') return null
    const stored = JSON.parse(window.sessionStorage.getItem(SESSION_KEY))
    return typeof stored?.code === 'string' && stored.code.trim()
      && typeof stored.phone === 'string' && stored.phone.trim()
      ? { code: stored.code, phone: stored.phone }
      : null
  } catch {
    return null
  }
}

export function saveBookingLookup(credentials) {
  try {
    if (credentials) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(credentials))
    else window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Tra cứu trong trang vẫn hoạt động khi trình duyệt chặn lưu phiên.
  }
}
