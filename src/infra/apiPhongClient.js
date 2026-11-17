// TD-07 (ADR-0003): bộ chuyển API phòng thật. API_PHONG_URL trỏ tới hệ thống ngoài hoặc bản giả apiPhongGia.js.
const { boGioiHanChung } = require('./boGioiHanGoi')

const LOI_GIOI_HAN = 'API_PHONG_GIOI_HAN'
const LOI_NGUNG = 'API_PHONG_NGUNG'
const LOI_DU_LIEU = 'API_PHONG_DU_LIEU'

function loi(code, message) {
  return Object.assign(new Error(message), { code })
}

// Dữ liệu từ hệ thống ngoài là ranh giới tin cậy: thiếu id, tên hay giá thì không nhận.
function chuanHoaPhong(r) {
  const price = Number(r?.price)
  if (!r || typeof r !== 'object' || r.id == null || !String(r.name ?? '').trim() || !Number.isFinite(price)) {
    throw loi(LOI_DU_LIEU, `API phòng trả bản ghi không hợp lệ: ${JSON.stringify(r)?.slice(0, 120)}`)
  }
  return {
    ...r,
    id: String(r.id),
    price,
    standard_guests: Number(r.standard_guests ?? 2),
    max_guests: Number(r.max_guests ?? 2),
    is_active: r.is_active !== false,
  }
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
