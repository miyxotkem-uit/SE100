// #131 (ADR-0003): bản giả API phòng ngoài chạy trên Edge Function để dong-bo-phong có URL công khai.
// Cùng luật với src/infra/apiPhongGia.js; deploy với --no-verify-jwt vì chỉ trả danh mục phòng mẫu.
// Bộ đếm và mốc ngừng nằm trong isolate, nên chỉ mô phỏng gần đúng khi Supabase khởi động isolate mới.
import PHONG_MAU from '../../../src/infra/apiPhongGia.rooms.json' with { type: 'json' }

const PHUT = 60_000
const NGAY = 86_400_000
const THOI_GIAN_NGUNG = 10 * PHUT
const batDauNgungMs = Math.floor(Math.random() * (NGAY - THOI_GIAN_NGUNG))
const cacLanGoi: number[] = []

Deno.serve(async (req) => {
  const t = Date.now()
  while (cacLanGoi.length && cacLanGoi[0] <= t - PHUT) cacLanGoi.shift()
  cacLanGoi.push(t)
  await new Promise((r) => setTimeout(r, 200 + Math.random() * 2800))
  const tra = (status: number, body: unknown) => Response.json(body, { status })

  if (cacLanGoi.length > 60) return tra(429, { error: 'RATE_LIMITED', message: 'Quá 60 lệnh gọi trong một phút' })
  const trongNgay = t % NGAY
  if (trongNgay >= batDauNgungMs && trongNgay < batDauNgungMs + THOI_GIAN_NGUNG) {
    return tra(503, { error: 'UNAVAILABLE', message: 'Hệ thống phòng tạm ngừng' })
  }
  if (req.method !== 'GET') return tra(405, { error: 'METHOD_NOT_ALLOWED' })
  // URL Edge Function có tiền tố /api-phong-gia; bỏ đi để khớp đường dẫn của bản Node.
  const pathname = new URL(req.url).pathname.replace(/^.*?\/api-phong-gia/, '') || '/'
  if (pathname === '/rooms') return tra(200, PHONG_MAU)
  const id = pathname.match(/^\/rooms\/([^/]+)$/)?.[1]
  const phong = id && PHONG_MAU.find((r: { id: string }) => r.id === decodeURIComponent(id))
  return phong ? tra(200, phong) : tra(404, { error: 'NOT_FOUND' })
})
