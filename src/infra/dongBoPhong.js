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
  const dong = phong.map((p) => Object.fromEntries(COT_PHONG.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])))
  // Một RPC, một giao dịch: lỗi ở bất kỳ bước nào thì bản sao và fetched_at cũ giữ nguyên.
  const { data: daXoa, error } = await db.rpc('sync_rooms_snapshot', { p_rooms: dong, p_fetched_at: fetched_at })
  if (error) throw new Error(`Không ghi được bản sao phòng: ${error.message}`)
  const phongDaXoa = daXoa || []
  return { soPhong: phong.length, phongDaXoa, fetched_at, ...(await docDonAnhHuong(db, phongDaXoa)) }
}

// Nhóm chốt (review PR 142): phòng bị xóa ở nguồn vẫn đánh ngừng, nhưng báo các đơn còn hiệu lực để người vận hành xử lý.
// Bản sao đã ghi xong; đọc đơn lỗi thì chỉ báo kèm, không coi lượt đồng bộ là thất bại.
async function docDonAnhHuong(db, phongDaXoa) {
  if (!phongDaXoa.length) return { donAnhHuong: [] }
  const { data, error } = await db.from('bookings')
    .select('id,booking_code,room_id,room_ids,status,check_in,check_out')
    .in('status', ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong'])
  if (error) return { donAnhHuong: null, loiDocDon: error.message }
  const xoa = new Set(phongDaXoa)
  const donAnhHuong = (data || []).filter((d) => [...(d.room_ids || []), d.room_id].some((id) => xoa.has(id)))
  return { donAnhHuong }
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
