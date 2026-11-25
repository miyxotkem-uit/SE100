import { signedReceiptUrl } from './booking-receipts.js'

// Chỉ dùng publishable key trong trình duyệt. Quyền thật do RLS trên Supabase quyết định.
import { readPortalRooms } from './room-replica-client.js'

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''
export const IDENTITY_BUCKET = 'guest-identification'
const SESSION_KEY = 'knock_staff_session'
let refreshInFlight = null

export function staffRole(user) {
  const role = user?.app_metadata?.role
  return role === 'staff' || role === 'manager' ? role : null
}

function requireConfig() {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY.')
}

function currentSession() {
  for (const storage of [localStorage, sessionStorage]) {
    const raw = storage.getItem(SESSION_KEY)
    if (!raw) continue
    try { return { session: JSON.parse(raw), storage } } catch { storage.removeItem(SESSION_KEY) }
  }
  return null
}

// Chỉ dùng để chọn màn hình. Mỗi yêu cầu vẫn xác minh phiên qua Auth.
export function storedStaffUser() {
  try {
    const session = currentSession()?.session
    return session?.access_token && staffRole(session.user)
      && (Number(session.expires_at) > Date.now() || session.refresh_token) ? session.user : null
  } catch { return null }
}

function expireSession(status) {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('staff-auth-expired'))
  const error = new Error('Phiên nhân viên đã hết hạn. Vui lòng đăng nhập lại.')
  error.status = status
  throw error
}

async function accessToken(requireManager = false) {
  requireConfig()
  const saved = currentSession()
  if (!saved?.session?.access_token || !staffRole(saved.session.user)) expireSession()
  let { session } = saved
  if (!Number.isFinite(Number(session.expires_at)) || Number(session.expires_at) <= Date.now() + 30_000) {
    if (!session.refresh_token) expireSession()
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: session.refresh_token }),
        })
        if (!response.ok) expireSession()
        const refreshed = await response.json()
        if (!staffRole(refreshed.user)) expireSession()
        const updated = {
          ...session, ...refreshed,
          expires_at: Date.now() + Number(refreshed.expires_in || 3600) * 1000,
        }
        saved.storage.setItem(SESSION_KEY, JSON.stringify(updated))
        return updated
      })().finally(() => { refreshInFlight = null })
    }
    session = await refreshInFlight
  }
  // Không dùng vai trò lưu ở localStorage làm bằng chứng cho phiên đăng nhập.
  const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` },
  })
  if (!userResponse.ok) expireSession()
  const verifiedRole = staffRole(await userResponse.json())
  if (!verifiedRole) expireSession()
  if (requireManager && verifiedRole !== 'manager') throw new Error('Chỉ quản lý được duyệt chuyển khoản.')
  return session.access_token
}

async function request(path, options = {}) {
  const token = await accessToken()
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, ...options.headers },
  })
  if (response.status === 401) expireSession(response.status)
  if (!response.ok) {
    const body = await response.text()
    let message = body
    try { const parsed = JSON.parse(body); message = parsed.message || parsed.error || body } catch { /* Giữ nội dung lỗi gốc. */ }
    const error = new Error(message || `Supabase trả về lỗi ${response.status}`)
    error.status = response.status
    throw error
  }
  if (response.status === 204) return null
  return response.json()
}

export { accessToken as staffAccessToken }

export async function signedStaffReceiptUrl(path) {
  return signedReceiptUrl(SUPABASE_URL, SUPABASE_KEY, await accessToken(), path)
}

export async function readStaffData() {
  const [{ rooms, roomsError }, bookings] = await Promise.all([
    readPortalRooms(),
    request('/rest/v1/bookings?select=*&order=created_at.desc'),
  ])
  return { rooms, roomsError, bookings }
}

export async function readBooking(id) {
  const rows = await request(`/rest/v1/bookings?select=*&id=eq.${encodeURIComponent(id)}&limit=1`)
  if (!rows?.length) throw new Error('Không tìm thấy đơn đặt phòng.')
  return rows[0]
}

export async function conditionalBookingUpdate(id, expectedStatus, patch) {
  const rows = await request(`/rest/v1/bookings?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(expectedStatus)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  })
  if (rows?.length !== 1) throw new Error('Đơn đã thay đổi trạng thái. Hãy tải lại danh sách.')
  return rows[0]
}

function storagePath(path) {
  return path.split('/').map(encodeURIComponent).join('/')
}

export async function uploadIdentity(bookingId, file) {
  const extension = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.type]
  if (!extension) throw new Error('Ảnh CCCD phải là JPG, PNG hoặc WEBP.')
  const path = `${bookingId}/${crypto.randomUUID()}${extension}`
  const form = new FormData()
  form.append('cacheControl', '3600')
  form.append('', file)
  try {
    await request(`/storage/v1/object/${IDENTITY_BUCKET}/${storagePath(path)}`, {
      method: 'POST', body: form,
    })
  } catch (error) {
    if (/row.level security|security policy/i.test(error.message)) {
      throw new Error('Không tải được ảnh CCCD: bucket guest-identification chưa cho phép tài khoản nhân viên tải ảnh lên. Cần áp dụng policy Storage trong src/infra/migrations/20261028_staff_identity_storage.sql, rồi đăng nhập lại.')
    }
    throw new Error(`Không tải được ảnh CCCD: ${error.message}`)
  }
  return path
}

export async function removeIdentity(path) {
  await request(`/storage/v1/object/${IDENTITY_BUCKET}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [path] }),
  })
}

export async function signedIdentityUrl(path) {
  const data = await request(`/storage/v1/object/sign/${IDENTITY_BUCKET}/${storagePath(path)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 300 }),
  })
  const signed = data?.signedURL || data?.signedUrl
  return signed ? (signed.startsWith('http') ? signed : `${SUPABASE_URL}/storage/v1${signed}`) : null
}
