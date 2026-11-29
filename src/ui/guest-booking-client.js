import { RECEIPT_BUCKET, receiptExtension, encodeStoragePath } from './booking-receipts.js'
import { danhGiaTuoiDuLieuPhong, LOI_DU_LIEU_PHONG_CU } from '../domain/luat-tuoi-du-lieu-phong.ts'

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
      throw new Error(LOI_DU_LIEU_PHONG_CU)
    }
  }
}

export function createReceiptPath(code, file) {
  receiptExtension(file)
  if (!code || code.includes('/') || ['.', '..'].includes(code)) throw new Error('Mã đơn không hợp lệ.')
  return `${code}/receipt`
}

export function createGuestBookingClient({
  baseUrl = env.VITE_SUPABASE_URL || '',
  publicKey = env.VITE_SUPABASE_ANON_KEY || '',
  fetchImpl = (...args) => fetch(...args),
} = {}) {
  const authHeaders = { apikey: publicKey, Authorization: `Bearer ${publicKey}` }

  async function rpc(name, params, signal) {
    if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
    const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
      method: 'POST', signal,
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    const body = await response.json().catch(() => null)
    if (!response.ok) {
      const message = [body?.code, body?.message, body?.details, body?.hint].filter(Boolean).join(' ')
      if (/\bTD02_BAD_PHONE\b/i.test(message)) throw new Error('Số điện thoại phải có 10–11 chữ số và bắt đầu bằng số 0.')
      if (/\bTD02_INVALID_CODE\b/i.test(message)) throw new Error('Mã duyệt vượt hạn mức không hợp lệ, đã được sử dụng hoặc không dành cho số điện thoại này.')
      if (/\bTD02_LIMIT(?:_3)?\b/i.test(message)) throw new Error('Bạn đã có tối đa 3 đơn đặt phòng đang mở. Hãy hủy một đơn đang mở hoặc liên hệ quản lý nếu cần được duyệt thêm một đơn.')
      if (/TD02_CODE_NOT_ALLOWED/i.test(message)) throw new Error('Mã duyệt chỉ được dùng khi tạo đơn mới.')
      if (/BOOKING_ROOM_OVERLAP|bookings_no_room_overlap/.test(message)) throw new Error('Phòng vừa được khách khác đặt trong khoảng ngày này.')
      if (message.includes('BOOKING_HOLD_SCOPE_CHANGED')) throw new Error('Thông tin đặt phòng đã đổi. Hãy hủy lượt giữ chỗ cũ và đặt lại.')
      if (message.includes('BOOKING_CANCEL_NOT_ALLOWED')) throw new Error('Đơn không còn đủ điều kiện hủy trước 14:00 ngày nhận phòng.')
      if (name === 'submit_guest_refund_account' && body?.message) throw new Error(body.message)
      if (name === 'cancel_guest_booking') throw new Error('Không hủy được lượt giữ chỗ. Vui lòng thử lại.')
      if (name === 'get_rooms_availability') throw new Error('Không tải được dữ liệu phòng.')
      throw new Error('Không lưu được đơn. Vui lòng kiểm tra thông tin, lịch phòng và thử lại.')
    }
    return body
  }

  const credentials = (code, phone) => ({ p_booking_code: code, p_guest_phone: phone })
  const findPendingHold = (code, phone) => rpc('get_guest_booking_attempt', credentials(code, phone))
  const findSubmittedReceipt = (code, receiptPath, uploadId, phone) => rpc('get_guest_booking_attempt', {
    ...credentials(code, phone), p_receipt_url: receiptPath, p_receipt_upload_id: uploadId,
  })

  return {
    findSubmittedReceipt,
    findPendingHold,
    rpc,
    async uploadReceipt(code, file, path = createReceiptPath(code, file), uploadId = crypto.randomUUID()) {
      if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase cho giao diện khách.')
      if (path !== createReceiptPath(code, file) || !UUID.test(uploadId)) throw new Error('Đường dẫn hoặc mã lượt tải biên nhận không hợp lệ.')
      try {
        const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/storage/v1/object/${RECEIPT_BUCKET}/${encodeStoragePath(path)}`, {
          method: 'POST',
          headers: {
            ...authHeaders,
            'Content-Type': file.type,
            'x-upsert': 'true',
            'x-metadata': btoa(JSON.stringify({ receipt_upload_id: uploadId })),
          },
          body: file,
        })
        if (!response.ok) throw new Error('Upload thất bại')
      } catch {
        throw new Error('Không tải được biên nhận. Đơn vẫn đang chờ thanh toán, vui lòng thử lại.')
      }
      return path
    },
    async cancelHold(code, phone) {
      let error
      try {
        const row = await rpc('cancel_guest_booking', {
          ...credentials(code, phone), p_reason: 'Khách hủy lượt giữ chỗ để đặt lại', p_hold_only: true,
        })
        if (row?.booking_code === code && row.status === 'da_huy') return
      } catch (failure) {
        error = failure
      }
      const current = await findPendingHold(code, phone).catch(() => undefined)
      if (current?.status === 'da_huy') return
      if (current === undefined) throw new Error('Chưa xác minh được đã hủy lượt giữ chỗ. Vui lòng thử lại.')
      throw error ?? new Error('Đơn đã thay đổi. Vui lòng kiểm tra lại.')
    },
    async save(record, { create = false } = {}) {
      const params = credentials(record.booking_code, record.guest_phone)
      if (create) {
        kiemTuoiDuLieuPhong(record.rooms_fetched_at)
        if (!isOverrideCodeValid(record.admin_override_code)) throw new Error('Mã duyệt vượt hạn mức không đúng định dạng.')
        const rows = await rpc('create_booking_hold', {
          ...params, p_rooms: record.room_allocations, p_check_in: record.check_in, p_check_out: record.check_out,
          p_guest_name: record.guest_name, p_guest_email: record.guest_email, p_guest_note: record.guest_note,
          p_deposit_percent: record.deposit_percent, p_benefit: record.benefit,
          p_payment_method: 'bank', p_admin_override_code: String(record.admin_override_code ?? '').trim() || null,
        })
        if (Array.isArray(rows) && rows.length === 1) return rows[0]
      } else if (record.status === 'cho_duyet_coc') {
        const saved = await rpc('submit_guest_booking_receipt', {
          ...params, p_receipt_url: record.receipt_url, p_receipt_upload_id: record.receipt_upload_id,
          p_deposit_percent: record.deposit_percent, p_benefit: record.benefit,
        })
        if (saved?.booking_code === record.booking_code) return saved
        const received = await findSubmittedReceipt(record.booking_code, record.receipt_url, record.receipt_upload_id, record.guest_phone)
        if (received?.booking_code === record.booking_code && received.status) return received
      } else if (record.status === 'cho_thanh_toan') {
        const saved = await rpc('update_guest_booking_hold', {
          ...params, p_guest_name: record.guest_name, p_guest_email: record.guest_email,
          p_guest_note: record.guest_note, p_room_ids: record.room_ids, p_check_in: record.check_in,
          p_check_out: record.check_out, p_guests_count: record.guests_count,
        })
        if (saved?.booking_code === record.booking_code) return saved
      }
      throw new Error('Đơn đã thay đổi trạng thái hoặc hết hạn. Vui lòng tải lại.')
    },
  }
}

export const guestBookingClient = createGuestBookingClient()
