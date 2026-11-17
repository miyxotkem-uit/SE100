// TD-07 (ADR-0003): bộ chuyển đọc bản sao phòng phía trình duyệt. Trình duyệt chỉ đọc bản sao, không gọi API phòng ngoài
// và không ghi phòng; tuổi dữ liệu tính từ cột fetched_at (select '*' đã gồm cột này).
const env = import.meta.env || {}

export async function readRoomReplica({
  select = '*',
  baseUrl = env.VITE_SUPABASE_URL || '',
  publicKey = env.VITE_SUPABASE_ANON_KEY || '',
  fetchImpl = (...args) => fetch(...args),
} = {}) {
  if (!baseUrl || !publicKey) throw new Error('Thiếu cấu hình Supabase để đọc dữ liệu phòng.')
  const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/rest/v1/rooms?select=${select}&order=id`, {
    headers: { apikey: publicKey, Authorization: `Bearer ${publicKey}` },
  })
  if (!response.ok) throw new Error(`Không tải được dữ liệu phòng (HTTP ${response.status}).`)
  const rows = await response.json()
  // Bản sao trống nghĩa là chưa đồng bộ được lần nào; không coi là "không có phòng".
  if (!Array.isArray(rows) || !rows.length) throw new Error('Không tải được dữ liệu phòng: bản sao phòng trống.')
  return rows
}
