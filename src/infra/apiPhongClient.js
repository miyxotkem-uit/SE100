// TD-07 (ADR-0003): bộ chuyển API phòng thật. API_PHONG_URL trỏ tới hệ thống ngoài hoặc bản giả apiPhongGia.js.
const { boGioiHanChung } = require('./boGioiHanGoi')

const LOI_GIOI_HAN = 'API_PHONG_GIOI_HAN'
const LOI_NGUNG = 'API_PHONG_NGUNG'
const LOI_DU_LIEU = 'API_PHONG_DU_LIEU'

function loi(code, message) {
  return Object.assign(new Error(message), { code })
}

// Number(null), Number('') và Number('  ') đều ra 0, nên giá trị rỗng phải bị loại trước khi ép số.
const soNguyen = (v) => (v == null || String(v).trim() === '' ? NaN : Number(v))

// Dữ liệu từ hệ thống ngoài là ranh giới tin cậy: thiếu id, tên hay giá thì không nhận.
// Giá theo cùng điều kiện calculateBookingPrice (guest-pricing.js) chấp nhận; sức chứa có gửi thì phải là số nguyên dương.
function chuanHoaPhong(r) {
  const khongHopLe = () => loi(LOI_DU_LIEU, `API phòng trả bản ghi không hợp lệ: ${JSON.stringify(r)?.slice(0, 120)}`)
  // id rỗng sẽ thành khóa '' trong bản sao và làm RPC đánh ngừng mọi phòng thật vắng mặt trong ảnh chụp.
  if (!r || typeof r !== 'object' || !String(r.id ?? '').trim() || !String(r.name ?? '').trim()) throw khongHopLe()
  const price = soNguyen(r.price)
  if (!Number.isSafeInteger(price) || price < 0) throw khongHopLe()
  const [standard_guests, max_guests] = [r.standard_guests ?? 2, r.max_guests ?? 2].map(soNguyen)
  if (![standard_guests, max_guests].every((n) => Number.isSafeInteger(n) && n > 0)) throw khongHopLe()
  return { ...r, id: String(r.id), price, standard_guests, max_guests, is_active: r.is_active !== false }
}

function taoApiPhongClient({
  baseUrl = process.env.API_PHONG_URL || '',
  // Mặc định dùng chung một bộ đếm: tạo client mới không được mở thêm 60 lệnh/phút.
  boGioiHan = boGioiHanChung,
  fetchImpl = (...args) => fetch(...args),
  timeoutMs = 10_000,
} = {}) {
  async function goi(path) {
    if (!baseUrl) throw loi(LOI_NGUNG, 'Thiếu API_PHONG_URL')
    if (!boGioiHan.xinLuot()) throw loi(LOI_GIOI_HAN, 'N02 đã dùng hết 60 lệnh gọi API phòng trong phút này')
    let response
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}${path}`, { signal: AbortSignal.timeout(timeoutMs) })
    } catch (error) {
      throw loi(LOI_NGUNG, `Không gọi được API phòng: ${error.message}`)
    }
    if (response.status === 429) throw loi(LOI_GIOI_HAN, 'API phòng báo vượt giới hạn lệnh gọi')
    if (response.status === 404) return null
    if (!response.ok) throw loi(LOI_NGUNG, `API phòng trả lỗi ${response.status}`)
    return response.json()
  }

  return {
    async layDanhSachPhong() {
      const data = await goi('/rooms')
      if (!Array.isArray(data)) throw loi(LOI_DU_LIEU, 'API phòng không trả danh sách')
      return data.map(chuanHoaPhong)
    },
    async layPhong(id) {
      const data = await goi(`/rooms/${encodeURIComponent(String(id))}`)
      return data && chuanHoaPhong(data)
    },
  }
}

module.exports = { taoApiPhongClient, LOI_GIOI_HAN, LOI_NGUNG, LOI_DU_LIEU }
