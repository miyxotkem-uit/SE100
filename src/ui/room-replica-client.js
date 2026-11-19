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

// Trang kết quả: chỉ bán phòng có trong bản sao. Lỗi đọc trả về rooms rỗng kèm thông báo, không thay bằng phòng mẫu.
export async function readResultRooms({ read = readRoomReplica } = {}) {
  try {
    const rows = await read()
    return {
      error: '',
      rooms: rows.map((r) => {
        const standardFromType = Number(String(r.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1])
        return {
          ...r,
          id: String(r.id),
          price: Number(r.price),
          price_min: Number(r.price_min ?? r.price),
          price_max: Number(r.price_max ?? r.price),
          standard_guests: Number(r.standard_guests ?? standardFromType ?? 2),
          max_guests: Number(r.max_guests ?? r.capacity ?? 2),
          photos: Array.isArray(r.photos) && r.photos.length > 0 ? r.photos : [r.image].filter(Boolean),
          amenities: Array.isArray(r.amenities) ? r.amenities : [],
        }
      }),
    }
  } catch (error) {
    return { rooms: [], error: error?.message || 'Không tải được dữ liệu phòng.' }
  }
}

// Cổng nhân viên/quản lý: bản sao lỗi không được chặn luôn danh sách đơn; trả rooms rỗng kèm roomsError để trang tự báo.
export function readPortalRooms({ read = readRoomReplica } = {}) {
  return read().then(
    (rooms) => ({ rooms, roomsError: '' }),
    (error) => ({ rooms: [], roomsError: error?.message || 'Không tải được dữ liệu phòng.' }),
  )
}
