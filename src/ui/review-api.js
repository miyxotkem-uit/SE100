/**
 * UI contract to be implemented by ph3. No endpoint is assumed to exist yet.
 * Paths can be changed in Vite configuration without changing the page.
 *
 * GET context?booking=... (+ X-Review-Token): { booking, review: null | Review }
 * GET reviews?rating=&sort=&page=&pageSize=: { items: Review[], total, summary }
 * POST reviews (+ X-Review-Token): { review: Review }
 * POST photos (multipart, + X-Review-Token): { photos: [{ id, url }] }
 * POST reviews/:id/helpful: { helpful: number }
 * POST invitations (+ staff Bearer token): { token: string }
 *
 * Review: { id, rating, title, comment, authorName, createdAt, roomName,
 *   nights, photos: [{ id, url }], helpful, reply? }
 * Summary: { count, average, distribution: {1: n, ..., 5: n},
 *   categoryAverages: { cleanliness, amenities, hospitality, location } }
 * booking: { bookingCode, status, guestName, roomName, roomImage?,
 *   checkIn, checkOut, nights }. ph3 must check ownership/token and completion.
 * Public Review.authorName must be a display name, never booking contact details.
 * Invitation creation requires a verified staff session and a completed booking.
 * ph3 owns duplicate submission, token validation, photo ownership, and vote rules;
 * UI state/localStorage is never evidence of authorization.
 */
const env = import.meta.env || {}
const ERROR_MESSAGES = {
  API_NOT_CONFIGURED: 'Hệ thống đánh giá chưa sẵn sàng. Vui lòng thử lại sau.',
  INVALID_INVITATION: 'Lời mời đánh giá không hợp lệ hoặc đã hết hiệu lực.',
  BOOKING_NOT_COMPLETED: 'Bạn có thể đánh giá sau khi nhân viên xác nhận trả phòng.',
  REVIEW_ALREADY_SUBMITTED: 'Kỳ lưu trú này đã có đánh giá. Bạn hãy tải lại trang để xem.',
  VALIDATION_ERROR: 'Thông tin đánh giá chưa hợp lệ. Bạn hãy kiểm tra lại.',
  UNAUTHORIZED: 'Phiên đăng nhập hoặc lời mời không còn hợp lệ.',
}

export class ReviewApiError extends Error {
  constructor(code, status = 0) {
    super(ERROR_MESSAGES[code] || 'Không kết nối được hệ thống đánh giá. Vui lòng thử lại.')
    this.name = 'ReviewApiError'
    this.code = code
    this.status = status
  }
}

function invalidResponse() { throw new ReviewApiError('INVALID_RESPONSE') }
function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) invalidResponse()
  return value
}

function reviewFromApi(value) {
  if (!value || !value.id || !Number.isInteger(value.rating) || value.rating < 1 || value.rating > 5
    || typeof value.title !== 'string' || typeof value.comment !== 'string'
    || (value.photos !== undefined && !Array.isArray(value.photos))) invalidResponse()
  const name = typeof value.authorName === 'string' ? value.authorName : 'Khách Knock'
  return {
    id: String(value.id), rating: value.rating, title: value.title, text: value.comment,
    name, initials: name.trim().slice(0, 1) || 'K', createdAt: value.createdAt,
    roomName: value.roomName || '', nights: value.nights,
    photos: (value.photos || []).map((photo) => photo.url).filter(Boolean),
    helpful: count(value.helpful ?? 0), reply: value.reply || '',
  }
}

function summaryFromApi(value) {
  if (!value || typeof value.distribution !== 'object' || value.distribution === null) invalidResponse()
  const total = count(value.count)
  if (total > 0 && (!Number.isFinite(value.average) || value.average < 1 || value.average > 5)) invalidResponse()
  const distribution = Object.fromEntries([1, 2, 3, 4, 5].map((star) => [star, count(value.distribution[star] ?? 0)]))
  return { count: total, average: total ? value.average : null, distribution, categoryAverages: value.categoryAverages || {} }
}

export function createReviewApi({
  baseUrl = env.VITE_REVIEW_API_URL || '',
  publicKey = env.VITE_REVIEW_API_PUBLIC_KEY || '',
  fetchImpl = (...args) => fetch(...args),
  paths = {},
} = {}) {
  const routes = {
    context: env.VITE_REVIEW_CONTEXT_PATH || 'context',
    reviews: env.VITE_REVIEW_LIST_PATH || 'reviews',
    submit: env.VITE_REVIEW_SUBMIT_PATH || 'reviews',
    photos: env.VITE_REVIEW_PHOTOS_PATH || 'photos',
    helpful: env.VITE_REVIEW_HELPFUL_PATH || 'reviews/{id}/helpful',
    invitations: env.VITE_REVIEW_INVITATIONS_PATH || 'invitations',
    ...paths,
  }

  async function request(path, { query, token, accessToken, signal, body, method = 'GET' } = {}) {
    if (!baseUrl) throw new ReviewApiError('API_NOT_CONFIGURED')
    let url
    try {
      url = new URL(`${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\//, '')}`)
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported API protocol')
    } catch { throw new ReviewApiError('API_NOT_CONFIGURED') }
    Object.entries(query || {}).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value)) })
    const headers = { Accept: 'application/json' }
    if (publicKey) headers.apikey = publicKey
    if (token) headers['X-Review-Token'] = token
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`
    const multipart = typeof FormData !== 'undefined' && body instanceof FormData
    if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json'
    let response
    try {
      response = await fetchImpl(url.toString(), {
        method, headers, signal, credentials: 'omit', cache: 'no-store',
        body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
      })
    } catch (error) {
      if (error.name === 'AbortError') throw error
      throw new ReviewApiError('NETWORK_ERROR')
    }
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw new ReviewApiError(payload?.error?.code || payload?.code || (response.status === 401 ? 'UNAUTHORIZED' : 'REQUEST_FAILED'), response.status)
    }
    if (!payload) invalidResponse()
    return payload
  }

  return {
    isConfigured: Boolean(baseUrl),
    async getContext({ bookingCode, token, signal }) {
      if (!token) throw new ReviewApiError('INVALID_INVITATION')
      const payload = await request(routes.context, { query: { booking: bookingCode }, token, signal })
      if (!payload.booking || payload.booking.bookingCode !== bookingCode) invalidResponse()
      if (payload.booking.status !== 'da_tra_phong') throw new ReviewApiError('BOOKING_NOT_COMPLETED')
      return { booking: payload.booking, review: payload.review ? reviewFromApi(payload.review) : null }
    },
    async list({ rating = 0, sort = 'newest', page = 1, pageSize = 3, signal } = {}) {
      const payload = await request(routes.reviews, { query: { rating: rating || undefined, sort, page, pageSize }, signal })
      if (!Array.isArray(payload.items)) invalidResponse()
      return { items: payload.items.map(reviewFromApi), total: count(payload.total), summary: summaryFromApi(payload.summary) }
    },
    async submit({ bookingCode, token, rating, title, comment, detailRatings, photoIds = [], consent }) {
      if (!token) throw new ReviewApiError('INVALID_INVITATION')
      const payload = await request(routes.submit, {
        method: 'POST', token,
        body: { bookingCode, rating, title, comment, detailRatings, photoIds, consent },
      })
      return reviewFromApi(payload.review)
    },
    async uploadPhotos({ bookingCode, token, files }) {
      if (!token) throw new ReviewApiError('INVALID_INVITATION')
      const body = new FormData()
      body.append('bookingCode', bookingCode)
      files.forEach((file) => body.append('photos', file))
      const payload = await request(routes.photos, { method: 'POST', token, body })
      if (!Array.isArray(payload.photos) || payload.photos.length !== files.length || payload.photos.some((photo) => !photo.id || !photo.url)) invalidResponse()
      return payload.photos
    },
    async helpful(id) {
      const payload = await request(routes.helpful.replace('{id}', encodeURIComponent(id)), { method: 'POST', body: {} })
      return count(payload.helpful)
    },
    async createInvitation({ bookingId, accessToken }) {
      if (!accessToken) throw new ReviewApiError('UNAUTHORIZED')
      const payload = await request(routes.invitations, { method: 'POST', accessToken, body: { bookingId } })
      if (typeof payload.token !== 'string' || !payload.token.trim()) invalidResponse()
      return { token: payload.token }
    },
  }
}

export const reviewApi = createReviewApi()
