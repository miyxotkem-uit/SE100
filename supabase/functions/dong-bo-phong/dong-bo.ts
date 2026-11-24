// #131 (C8, ADR-0003): bản ESM của src/infra/boGioiHanGoi.js, apiPhongClient.js và dongBoPhong.js cho Edge Function.
// Không dùng API riêng của Deno để Node test được; tests/khac/td07-dong-bo-edge.test.cjs so bản này với bản Node.
// Sửa luật ở bản Node thì sửa cả đây.

export const LOI_GIOI_HAN = 'API_PHONG_GIOI_HAN'
export const LOI_NGUNG = 'API_PHONG_NGUNG'
export const LOI_DU_LIEU = 'API_PHONG_DU_LIEU'

// C9: bộ đếm trong tiến trình; đủ vì chỉ pg_cron gọi, mỗi lượt một lệnh /rooms, lượt cách nhau 15 phút.
export function taoBoGioiHan({ toiDa = 60, cuaSoMs = 60_000, now = () => Date.now() } = {}) {
  const cacMoc: number[] = []
  return {
    xinLuot() {
      const t = now()
      while (cacMoc.length && cacMoc[0] <= t - cuaSoMs) cacMoc.shift()
      if (cacMoc.length >= toiDa) return false
      cacMoc.push(t)
      return true
    },
  }
}

const loi = (code: string, message: string) => Object.assign(new Error(message), { code })
const soNguyen = (v: any) => (v == null || String(v).trim() === '' ? NaN : Number(v))

function chuanHoaPhong(r: any) {
  const khongHopLe = () => loi(LOI_DU_LIEU, `API phòng trả bản ghi không hợp lệ: ${JSON.stringify(r)?.slice(0, 120)}`)
  if (!r || typeof r !== 'object' || !String(r.id ?? '').trim() || !String(r.name ?? '').trim()) throw khongHopLe()
  const price = soNguyen(r.price)
  if (!Number.isSafeInteger(price) || price < 0) throw khongHopLe()
  const [standard_guests, max_guests] = [r.standard_guests ?? 2, r.max_guests ?? 2].map(soNguyen)
  if (![standard_guests, max_guests].every((n) => Number.isSafeInteger(n) && n > 0)) throw khongHopLe()
  return { ...r, id: String(r.id), price, standard_guests, max_guests, is_active: r.is_active !== false }
}

export function taoApiPhongClient({ baseUrl = '', boGioiHan = taoBoGioiHan(),
  fetchImpl = (...args: [string, RequestInit]) => fetch(...args), timeoutMs = 10_000 } = {}) {
  async function goi(path: string) {
    if (!baseUrl) throw loi(LOI_NGUNG, 'Thiếu API_PHONG_URL')
    if (!boGioiHan.xinLuot()) throw loi(LOI_GIOI_HAN, 'N02 đã dùng hết 60 lệnh gọi API phòng trong phút này')
    let response
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}${path}`, { signal: AbortSignal.timeout(timeoutMs) })
    } catch (error) {
      throw loi(LOI_NGUNG, `Không gọi được API phòng: ${(error as Error).message}`)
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
  }
}

const COT_PHONG = ['id', 'name', 'type', 'description', 'price', 'price_min', 'price_max', 'standard_guests',
  'max_guests', 'amenities', 'image', 'photos', 'area', 'bed', 'is_active']

export async function dongBoPhong({ api, db, now = () => new Date() }: { api: any, db: any, now?: () => Date }) {
  if (!db) throw new Error('Cần kết nối CSDL có quyền ghi bản sao phòng')
  const phong = await api.layDanhSachPhong()
  if (!phong.length) throw new Error('API phòng trả danh sách rỗng; giữ nguyên bản sao')
  const fetched_at = now().toISOString()
  const dong = phong.map((p: any) => Object.fromEntries(COT_PHONG.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])))
  const { data: daXoa, error } = await db.rpc('sync_rooms_snapshot', { p_rooms: dong, p_fetched_at: fetched_at })
  if (error) throw new Error(`Không ghi được bản sao phòng: ${error.message}`)
  const phongDaXoa = daXoa || []
  return { soPhong: phong.length, phongDaXoa, fetched_at, ...(await docDonAnhHuong(db, phongDaXoa)) }
}

async function docDonAnhHuong(db: any, phongDaXoa: string[]) {
  if (!phongDaXoa.length) return { donAnhHuong: [] }
  const { data, error } = await db.from('bookings')
    .select('id,booking_code,room_id,room_ids,status,check_in,check_out')
    .in('status', ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong'])
  if (error) return { donAnhHuong: null, loiDocDon: error.message }
  const xoa = new Set(phongDaXoa)
  const donAnhHuong = (data || []).filter((d: any) => [...(d.room_ids || []), d.room_id].some((id) => xoa.has(id)))
  return { donAnhHuong }
}
