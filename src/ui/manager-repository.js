import { readPortalRooms } from './room-replica-client.js'
import { signedReceiptUrl } from './booking-receipts.js'

const URL = ((import.meta.env || {}).VITE_SUPABASE_URL || '').replace(/\/$/, '')
const KEY = (import.meta.env || {}).VITE_SUPABASE_ANON_KEY || ''
const SESSION_KEY = 'knock_manager_session'
let refreshInFlight = null

export function managerRole(user) {
  return user?.app_metadata?.role === 'manager' ? 'manager' : null
}

function savedSession() {
  for (const storage of [localStorage, sessionStorage]) {
    const raw = storage.getItem(SESSION_KEY)
    if (!raw) continue
    try { return { session: JSON.parse(raw), storage } } catch { storage.removeItem(SESSION_KEY) }
  }
  return null
}

export function clearManagerSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
}

function expireSession() {
  clearManagerSession()
  window.dispatchEvent(new Event('manager-auth-expired'))
  throw new Error('Phiên quản lý đã hết hạn. Vui lòng đăng nhập lại.')
}

export async function managerAccessToken() {
  if (!URL || !KEY) throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY.')
  const saved = savedSession()
  if (!saved?.session?.access_token || !managerRole(saved.session.user)) expireSession()
  let { session } = saved
  if (!Number.isFinite(Number(session.expires_at)) || Number(session.expires_at) <= Date.now() + 30_000) {
    if (!session.refresh_token) expireSession()
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        const response = await fetch(`${URL}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: session.refresh_token }),
        })
        if (!response.ok) expireSession()
        const updated = await response.json()
        if (!managerRole(updated.user)) expireSession()
        const next = { ...session, ...updated, expires_at: Date.now() + Number(updated.expires_in || 3600) * 1000 }
        saved.storage.setItem(SESSION_KEY, JSON.stringify(next))
        return next
      })().finally(() => { refreshInFlight = null })
    }
    session = await refreshInFlight
  }
  const response = await fetch(`${URL}/auth/v1/user`, {
    headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` },
  })
  if (!response.ok || !managerRole(await response.json())) expireSession()
  return session.access_token
}

async function request(path, options = {}) {
  const token = await managerAccessToken()
  const response = await fetch(`${URL}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, ...options.headers },
  })
  if (response.status === 401) expireSession()
  if (!response.ok) {
    const body = await response.text()
    let message = body
    try { const parsed = JSON.parse(body); message = parsed.message || parsed.error || body } catch { /* Giữ lỗi gốc. */ }
    throw new Error(message || `Supabase trả về lỗi ${response.status}`)
  }
  return response.status === 204 ? null : response.json()
}

export async function readManagerData() {
  const [{ rooms, roomsError }, bookings] = await Promise.all([
    readPortalRooms(),
    request('bookings?select=*&order=created_at.desc'),
  ])
  return { rooms, roomsError, bookings }
}

export async function signedManagerReceiptUrl(path) {
  return signedReceiptUrl(URL, KEY, await managerAccessToken(), path)
}

export async function readManagerBooking(id) {
  const rows = await request(`bookings?select=*&id=eq.${encodeURIComponent(id)}&limit=1`)
  if (rows.length !== 1) throw new Error('Không tìm thấy đơn đặt phòng.')
  return rows[0]
}

export function oneUpdatedRow(rows, entity) {
  if (!Array.isArray(rows) || rows.length !== 1) {
    throw new Error(`${entity} đã thay đổi hoặc không được phép cập nhật. Hãy tải lại danh sách.`)
  }
  return rows[0]
}

export async function updateManagerBooking(id, expectedStatus, patch) {
  const rows = await request(`bookings?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(expectedStatus)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  })
  return oneUpdatedRow(rows, 'Đơn')
}

export async function issueBookingOverride(phone, reason) {
  return request('rpc/issue_booking_override', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_guest_phone: phone, p_reason: reason }),
  })
}

function undoRpc(name, payload) {
  return request(`rpc/${name}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  })
}

export async function readUndoWindow() {
  const rows = await request('booking_undo_settings?select=window_days')
  return oneUpdatedRow(rows, 'Cấu hình hoàn tác').window_days
}

export function setUndoWindow(days) {
  return undoRpc('set_booking_undo_window', { p_window_days: days })
}

export function undoCompletedBooking(id, reason) {
  return undoRpc('undo_completed_booking', { p_booking_id: id, p_reason: reason })
}

export function confirmUndoRefund(id, code, deduction, reason) {
  return undoRpc('confirm_booking_undo_refund', {
    p_booking_id: id, p_transaction_code: code, p_deduction: deduction, p_deduction_reason: reason,
  })
}

export function confirmCancelRefund(id, code) {
  return undoRpc('confirm_booking_cancel_refund', { p_booking_id: id, p_transaction_code: code })
}

export async function signInManager(email, password, remember) {
  if (!URL || !KEY) throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY.')
  const response = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || 'Đăng nhập chưa thành công.')
  if (!managerRole(result.user)) throw new Error('Tài khoản này không có quyền quản lý.')
  const session = { ...result, expires_at: Date.now() + Number(result.expires_in || 3600) * 1000 }
  clearManagerSession()
  ;(remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

export async function recoverManagerPassword(email) {
  if (!URL || !KEY) throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY.')
  const response = await fetch(`${URL}/auth/v1/recover?redirect_to=${encodeURIComponent(window.location.origin + '/#manager-login')}`, {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  if (!response.ok) throw new Error('Không gửi được email khôi phục.')
}
