// TD-07 (ADR-0003): bản giả API phòng của hệ thống ngoài. Chỉ dùng để chạy thử và test, không gọi dịch vụ thật.
const http = require('node:http')
const PHONG_MAU = require('./apiPhongGia.rooms.json')

const PHUT = 60_000
const NGAY = 86_400_000
const THOI_GIAN_NGUNG = 10 * PHUT

// Tách hàm xử lý khỏi server để test chạy bản giả trong tiến trình, không mở cổng mạng.
function taoXuLyApiPhongGia({
  rooms = PHONG_MAU,
  now = () => Date.now(),
  doTreMs = () => 200 + Math.random() * 2800,
  // Mốc bắt đầu ngừng trong ngày (UTC); chọn ngẫu nhiên một lần nên phía gọi không biết trước.
  batDauNgungMs = Math.floor(Math.random() * (NGAY - THOI_GIAN_NGUNG)),
} = {}) {
  const cacLanGoi = []
  return (req, res) => {
    const t = now()
    while (cacLanGoi.length && cacLanGoi[0] <= t - PHUT) cacLanGoi.shift()
    cacLanGoi.push(t)
    const tra = (status, body) => setTimeout(() => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(body))
    }, doTreMs())

    if (cacLanGoi.length > 60) return tra(429, { error: 'RATE_LIMITED', message: 'Quá 60 lệnh gọi trong một phút' })
    const trongNgay = t % NGAY
    if (trongNgay >= batDauNgungMs && trongNgay < batDauNgungMs + THOI_GIAN_NGUNG) {
      return tra(503, { error: 'UNAVAILABLE', message: 'Hệ thống phòng tạm ngừng' })
    }
    if (req.method !== 'GET') return tra(405, { error: 'METHOD_NOT_ALLOWED' })
    const { pathname } = new URL(req.url, 'http://api-phong-gia')
    if (pathname === '/rooms') return tra(200, rooms)
    const id = pathname.match(/^\/rooms\/([^/]+)$/)?.[1]
    const phong = id && rooms.find((r) => r.id === decodeURIComponent(id))
    return phong ? tra(200, phong) : tra(404, { error: 'NOT_FOUND' })
  }
}

const taoApiPhongGia = (options) => http.createServer(taoXuLyApiPhongGia(options))

if (require.main === module) {
  const port = Number(process.env.API_PHONG_GIA_PORT) || 4010
  taoApiPhongGia().listen(port, () => console.log(`Bản giả API phòng: http://localhost:${port}/rooms`))
}

module.exports = { taoApiPhongGia, taoXuLyApiPhongGia }
