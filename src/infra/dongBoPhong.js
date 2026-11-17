// TD-07 (T1, T2): nơi duy nhất gọi API phòng ngoài; ghi kết quả vào bảng rooms (bản sao chỉ đọc) kèm fetched_at.
// Điểm vào cho scheduler bên ngoài như xuLyDonQuaHan.js; lịch chạy và khóa chạy thuộc #131.
const { taoApiPhongClient } = require('./apiPhongClient')

const COT_PHONG = ['id', 'name', 'type', 'description', 'price', 'price_min', 'price_max', 'standard_guests',
  'max_guests', 'amenities', 'image', 'photos', 'area', 'bed', 'is_active']

async function dongBoPhong({ api = taoApiPhongClient(), db, now = () => new Date() } = {}) {
  if (!db) throw new Error('Cần kết nối CSDL có quyền ghi bản sao phòng')
  // API lỗi thì dừng ở đây: bản sao giữ nguyên, fetched_at cũ cho biết tuổi dữ liệu.
  const phong = await api.layDanhSachPhong()
  // Danh sách rỗng gần như chắc là lỗi phía ngoài; không đánh ngừng toàn bộ phòng vì một phản hồi.
  if (!phong.length) throw new Error('API phòng trả danh sách rỗng; giữ nguyên bản sao')

  const fetched_at = now().toISOString()
  const dong = phong.map((p) => Object.fromEntries([...COT_PHONG.filter((k) => p[k] !== undefined).map((k) => [k, p[k]]), ['fetched_at', fetched_at]]))
  const { error: loiGhi } = await db.from('rooms').upsert(dong, { onConflict: 'id' })
  if (loiGhi) throw new Error(`Không ghi được bản sao phòng: ${loiGhi.message}`)

  const { data: hienCo, error: loiDoc } = await db.from('rooms').select('id')
  if (loiDoc) throw new Error(`Không đọc được bản sao phòng: ${loiDoc.message}`)
  const conTrenApi = new Set(phong.map((p) => p.id))
  // Không xóa dòng: bookings.room_id, reviews.room_id vẫn tham chiếu tới phòng đã bị hệ thống ngoài xóa.
  const daXoa = (hienCo || []).map((r) => r.id).filter((id) => !conTrenApi.has(id))
  if (daXoa.length) {
    const { error } = await db.from('rooms').update({ is_active: false, fetched_at }).in('id', daXoa)
    if (error) throw new Error(`Không đánh dấu được phòng đã xóa: ${error.message}`)
  }
  return { soPhong: phong.length, phongDaXoa: daXoa, fetched_at }
}

if (require.main === module) {
  require('dotenv').config()
  const { createClient } = require('@supabase/supabase-js')
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  // Bản sao không còn policy ghi cho anon/authenticated; chỉ khóa service role ghi được.
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Cần SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY')
    process.exitCode = 1
  } else {
    dongBoPhong({ db: createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) })
      .then((ketQua) => console.log(JSON.stringify(ketQua, null, 2)))
      .catch((error) => { console.error(error.message); process.exitCode = 1 })
  }
}

module.exports = { dongBoPhong }
