import { RECEIPT_BUCKET, receiptExtension, encodeStoragePath } from './booking-receipts.js'
import { danhGiaTuoiDuLieuPhong } from '../domain/luat-tuoi-du-lieu-phong.ts'

const env = import.meta.env || {}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isOverrideCodeValid(value) {
  const code = String(value ?? '').trim()
  return !code || UUID.test(code)
}

// TD-07: kiểm cả ở adapter vì giao diện không được là nơi duy nhất chặn dữ liệu phòng cũ.
export function kiemTuoiDuLieuPhong(roomsFetchedAt, now = new Date()) {
  if (!Array.isArray(roomsFetchedAt) || !roomsFetchedAt.length || roomsFetchedAt.some((value) => !value)) {
    throw new Error('Không tải được dữ liệu phòng. Vui lòng tải lại danh sách phòng.')
  }
  for (const value of roomsFetchedAt) {
    if (!danhGiaTuoiDuLieuPhong(new Date(value), now).conDungDuoc) {
      throw new Error('Dữ liệu phòng đã cũ hơn 1 giờ, chưa thể xác nhận đơn. Vui lòng tải lại danh sách phòng.')
    }
  }
}

export function createReceiptPath(code, file) {
  const extension = receiptExtension(file)
  if (!code || code.includes('/')) throw new Error('Mã đơn không hợp lệ.')
  return `${code}/${crypto.randomUUID()}.${extension}`
}

export function createGuestBookingClient({
  baseUrl = env.VITE_SUPABASE_URL || '',
  publicKey = env.VITE_SUPABASE_ANON_KEY || '',
  fetchImpl = (...args) => fetch(...args),
} = {}) {
  const bookingsUrl = `${baseUrl.replace(/\/$/, '')}/rest/v1/bookings`
  const authHeaders = { apikey: publicKey, Authorization: `Bearer ${publicKey}` }

  async function findSubmittedReceipt(code, receiptPath) {
    if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
    const query = new URLSearchParams({
      booking_code: `eq.${code}`, status: 'in.(cho_duyet_coc,da_dat,da_huy,no_show,da_tra_phong)',
      receipt_url: `eq.${receiptPath}`, select: 'booking_code,status,receipt_url,deposit_paid',
    })
    const response = await fetchImpl(`${bookingsUrl}?${query}`, { headers: authHeaders })
    if (!response.ok) throw new Error('Không kiểm tra được biên nhận vừa gửi. Vui lòng thử lại.')
    const records = await response.json()
    if (!Array.isArray(records) || records.length > 1) throw new Error('Không xác định được kết quả gửi biên nhận.')
    return records[0] ?? null
  }

  return {
    findSubmittedReceipt,
    async uploadReceipt(code, file, path = createReceiptPath(code, file)) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      const extension = receiptExtension(file)
      const [folder, name, extra] = path.split('/')
      if (!code || folder !== code || extra !== undefined || !name?.endsWith(`.${extension}`)
        || !UUID.test(name.slice(0, -extension.length - 1))) throw new Error('Đường dẫn biên nhận không hợp lệ.')
      try {
        const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/storage/v1/object/${RECEIPT_BUCKET}/${encodeStoragePath(path)}`, {
          method: 'POST',
          headers: { ...authHeaders, 'Content-Type': file.type },
          body: file,
        })
        if (!response.ok) {
          const error = await response.json().catch(() => ({}))
          const alreadyExists = (response.status === 400 || response.status === 409)
            && (['ResourceAlreadyExists', 'KeyAlreadyExists', 'Duplicate'].includes(error?.code)
              || ['Duplicate', 'Asset Already Exists', 'The resource already exists'].includes(error?.error)
              || ['The resource already exists', 'Asset Already Exists'].includes(error?.message))
          if (!alreadyExists) throw new Error('Upload thất bại')
        }
      } catch {
        throw new Error('Không tải được biên nhận. Đơn vẫn đang chờ thanh toán, vui lòng thử lại.')
      }
      return path
    },
    async cancelHold(code) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      const query = new URLSearchParams({
        booking_code: 'eq.' + code,
        status: 'eq.cho_thanh_toan',
        deposit_paid: 'eq.0',
        receipt_url: 'is.null',
        select: 'booking_code,status',
      })
      const response = await fetchImpl(bookingsUrl + '?' + query, {
        method: 'PATCH',
        headers: { apikey: publicKey, Authorization: 'Bearer ' + publicKey, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({
          status: 'da_huy',
          cancelled_at: new Date().toISOString(),
          cancellation_reason: 'Khách hủy lượt giữ chỗ để đặt lại',
          refund_amount: 0,
          refund_deduction: 0,
          refund_status: 'khong_hoan',
        }),
      }).catch(() => null)
      if (response && !response.ok && response.status < 500) {
        throw new Error('Không hủy được lượt giữ chỗ. Vui lòng thử lại.')
      }
      const confirmsCancellation = (rows) => Array.isArray(rows) && rows.length === 1
        && rows[0]?.booking_code === code && rows[0]?.status === 'da_huy'
      if (response?.ok && confirmsCancellation(await response.json().catch(() => null))) return

      // PATCH có thể đã ghi trước khi mất phản hồi, hoặc trả rỗng khi thử lại.
      const lookup = new URLSearchParams({ booking_code: 'eq.' + code, select: 'booking_code,status' })
      const check = await fetchImpl(bookingsUrl + '?' + lookup, {
        headers: { apikey: publicKey, Authorization: 'Bearer ' + publicKey },
      }).catch(() => null)
      if (!check?.ok) throw new Error('Chưa xác minh được đã hủy lượt giữ chỗ. Vui lòng thử lại.')
      const rows = await check.json().catch(() => null)
      if (!confirmsCancellation(rows)) {
        throw new Error('Chưa xác nhận được lượt giữ chỗ đã hủy hoặc đơn đã thay đổi. Vui lòng kiểm tra lại.')
      }
    },
    // Dùng khi thử lại sau lần tạo đơn bị mất phản hồi.
    async findPendingHold(code) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/rest/v1/bookings?select=booking_code,guest_phone,status,created_at,room_id,room_ids,check_in,check_out&booking_code=eq.${encodeURIComponent(code)}`, {
        headers: { apikey: publicKey, Authorization: `Bearer ${publicKey}` },
      })
      if (!response.ok) throw new Error('Không kiểm tra được đơn vừa gửi. Vui lòng thử lại.')
      const rows = await response.json()
      if (!Array.isArray(rows) || rows.length > 1) throw new Error('Không đọc được đơn vừa gửi. Vui lòng thử lại.')
      return rows[0] ?? null
    },
    async save(record, { create = false } = {}) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      // The database consumes the grant at INSERT. Updating the hold must not submit it again.
      const { admin_override_code: overrideCode, rooms_fetched_at: roomsFetchedAt, ...recordFields } = record
      if (create) kiemTuoiDuLieuPhong(roomsFetchedAt)
      else delete recordFields.guest_phone
      const sendingReceipt = !create && record.status === 'cho_duyet_coc'
      const payload = sendingReceipt ? {
        status: record.status,
        receipt_url: record.receipt_url,
        payment_method: record.payment_method,
        deposit_paid: 0,
        deposit_percent: record.deposit_percent,
        benefit: record.benefit,
      } : recordFields
      if (create) {
        if (!isOverrideCodeValid(overrideCode)) throw new Error('Mã duyệt vượt hạn mức không đúng định dạng. Hãy sao chép đầy đủ mã do quản lý cấp.')
        payload.admin_override_code = String(overrideCode ?? '').trim() || null
      }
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
      let records = await response.json()
      // PATCH trước có thể đã thành công nhưng trình duyệt mất phản hồi.
      if (sendingReceipt && Array.isArray(records) && records.length === 0) {
        const received = await findSubmittedReceipt(record.booking_code, record.receipt_url)
        if (received) records = [received]
      }
      if (!Array.isArray(records) || records.length !== 1) throw new Error('Đơn đã thay đổi trạng thái hoặc hết hạn. Vui lòng tải lại.')
      return records[0]
    },
  }
}

export const guestBookingClient = createGuestBookingClient()
