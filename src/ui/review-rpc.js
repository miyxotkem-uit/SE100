const messages = {
  API_NOT_CONFIGURED: 'Hệ thống đánh giá chưa sẵn sàng. Vui lòng thử lại sau.',
  INVALID_INVITATION: 'Lời mời đánh giá không hợp lệ hoặc đã hết hiệu lực.',
  BOOKING_NOT_COMPLETED: 'Bạn có thể đánh giá sau khi nhân viên xác nhận trả phòng.',
  REVIEW_ALREADY_SUBMITTED: 'Kỳ lưu trú này đã có đánh giá. Bạn hãy tải lại trang để xem.',
  VALIDATION_ERROR: 'Thông tin đánh giá chưa hợp lệ. Bạn hãy kiểm tra lại.',
  UNAUTHORIZED: 'Phiên đăng nhập nhân viên không hợp lệ.',
}

class ReviewRpcError extends Error {
  constructor(code, status = 0) {
    super(messages[code] || 'Không kết nối được hệ thống đánh giá. Vui lòng thử lại.')
    this.code = code
    this.status = status
  }
}

function reviewFromDb(row) {
  if (!row?.id || !Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5
    || typeof row.comment !== 'string') throw new ReviewRpcError('INVALID_RESPONSE')
  return {
    id: String(row.id), rating: row.rating, title: row.title || '', text: row.comment,
    name: 'Khách Knock', initials: 'K', createdAt: row.createdAt,
    roomName: row.roomName || '', nights: row.nights, photos: [], helpful: 0, reply: '',
  }
}

export function createReviewRpcApi({
  baseUrl = import.meta.env?.VITE_SUPABASE_URL || '',
  publicKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || '',
  fetchImpl = (...args) => fetch(...args),
} = {}) {
  const root = String(baseUrl).trim().replace(/\/+$/, '')
  const isConfigured = /^https?:\/\//.test(root) && Boolean(publicKey)

  async function rpc(name, parameters, { accessToken, signal } = {}) {
    if (!isConfigured) throw new ReviewRpcError('API_NOT_CONFIGURED')
    let response
    try {
      response = await fetchImpl(`${root}/rest/v1/rpc/${name}`, {
        method: 'POST', signal, cache: 'no-store', credentials: 'omit',
        headers: { apikey: publicKey, Authorization: `Bearer ${accessToken || publicKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(parameters),
      })
    } catch (error) {
      if (error?.name === 'AbortError') throw error
      throw new ReviewRpcError('NETWORK_ERROR')
    }
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      const code = payload?.message
      throw new ReviewRpcError(messages[code] ? code : response.status === 401 ? 'UNAUTHORIZED' : 'REQUEST_FAILED', response.status)
    }
    if (!payload || typeof payload !== 'object') throw new ReviewRpcError('INVALID_RESPONSE')
    return payload
  }

  return {
    isConfigured,
    async getContext({ bookingCode, token, signal }) {
      if (!token) throw new ReviewRpcError('INVALID_INVITATION')
      const data = await rpc('review_context', { p_booking_code: bookingCode, p_token: token }, { signal })
      if (data.booking?.bookingCode !== bookingCode) throw new ReviewRpcError('INVALID_RESPONSE')
      return { booking: data.booking, review: data.review ? reviewFromDb(data.review) : null }
    },
    async list({ roomId = null, rating = 0, sort = 'newest', page = 1, pageSize = 3, signal } = {}) {
      const data = await rpc('review_list', {
        p_room_id: roomId, p_rating: rating || null, p_sort: sort, p_page: page, p_page_size: pageSize,
      }, { signal })
      if (!Array.isArray(data.items) || !data.summary || !Number.isSafeInteger(data.total)
        || !Number.isSafeInteger(data.summary.count)
        || (data.summary.count > 0 && !Number.isFinite(data.summary.average))) {
        throw new ReviewRpcError('INVALID_RESPONSE')
      }
      return { items: data.items.map(reviewFromDb), total: data.total, summary: data.summary }
    },
    async submit({ bookingCode, token, rating, comment }) {
      if (!token) throw new ReviewRpcError('INVALID_INVITATION')
      const data = await rpc('review_submit', {
        p_booking_code: bookingCode, p_token: token, p_rating: rating, p_comment: comment,
      })
      if (!data.review) throw new ReviewRpcError('INVALID_RESPONSE')
      return reviewFromDb(data.review)
    },
    async createInvitation({ bookingId, accessToken }) {
      if (!accessToken) throw new ReviewRpcError('UNAUTHORIZED')
      const data = await rpc('review_create_invitation', { p_booking_id: bookingId }, { accessToken })
      if (typeof data.token !== 'string' || !data.token) throw new ReviewRpcError('INVALID_RESPONSE')
      return { token: data.token }
    },
  }
}
