const env = import.meta.env || {}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isOverrideCodeValid(value) {
  const code = String(value ?? '').trim()
  return !code || UUID.test(code)
}

export function createGuestBookingClient({
  baseUrl = env.VITE_SUPABASE_URL || '',
  publicKey = env.VITE_SUPABASE_ANON_KEY || '',
  fetchImpl = (...args) => fetch(...args),
} = {}) {
  return {
    // Dùng khi thử lại sau lần gửi lỗi: biết đơn đã được lưu chưa để không POST thêm.
    async exists(code) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/rest/v1/bookings?select=id&booking_code=eq.${encodeURIComponent(code)}`, {
        headers: { apikey: publicKey, Authorization: `Bearer ${publicKey}` },
      })
      if (!response.ok) throw new Error('Không kiểm tra được đơn vừa gửi. Vui lòng thử lại.')
      return (await response.json()).length > 0
    },
    async save(record, { create = false } = {}) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      // The database consumes the grant at INSERT. Updating the hold must not submit it again.
      const { admin_override_code: overrideCode, ...payload } = record
      if (create) {
        if (!isOverrideCodeValid(overrideCode)) throw new Error('Mã duyệt vượt hạn mức không đúng định dạng. Hãy sao chép đầy đủ mã do quản lý cấp.')
        payload.admin_override_code = String(overrideCode ?? '').trim() || null
      }
      const bookingsUrl = `${baseUrl.replace(/\/$/, '')}/rest/v1/bookings`
      const url = create ? bookingsUrl : `${bookingsUrl}?booking_code=eq.${encodeURIComponent(record.booking_code)}&status=eq.cho_thanh_toan`
      const response = await fetchImpl(url, {
        method: create ? 'POST' : 'PATCH',
        headers: { apikey: publicKey, Authorization: `Bearer ${publicKey}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}))
        const message = [errorBody.code, errorBody.message, errorBody.details, errorBody.hint].filter((value) => typeof value === 'string').join(' ')
        if (/\bTD02_BAD_PHONE\b/i.test(message)) throw new Error('Số điện thoại phải có 10–11 chữ số và bắt đầu bằng số 0.')
        if (/\bTD02_INVALID_CODE\b/i.test(message)) throw new Error('Mã duyệt vượt hạn mức không hợp lệ, đã được sử dụng hoặc không dành cho số điện thoại này.')
        if (/\bTD02_LIMIT(?:_3)?\b/i.test(message)) throw new Error('Bạn đã có tối đa 3 đơn đặt phòng đang mở. Hãy hủy một đơn đang mở hoặc liên hệ quản lý nếu cần được duyệt thêm một đơn.')
        if (/\bTD02_CODE_NOT_ALLOWED\b/i.test(message)) throw new Error('Mã duyệt chỉ được dùng khi tạo đơn mới. Hãy tải lại thông tin đơn trước khi tiếp tục thanh toán.')
        if (/\bbookings_no_room_overlap\b/.test(message)) throw new Error('Phòng vừa được khách khác đặt trong khoảng ngày này. Vui lòng chọn phòng hoặc ngày khác.')
        throw new Error('Không lưu được đơn. Vui lòng kiểm tra thông tin, lịch phòng và thử lại.')
      }
      const records = await response.json()
      if (!Array.isArray(records) || records.length !== 1) throw new Error('Đơn đã thay đổi trạng thái hoặc hết hạn. Vui lòng tải lại.')
      return records[0]
    },
  }
}

export const guestBookingClient = createGuestBookingClient()
