// #135 (TD-07): bản giả API phòng, bộ chuyển thật, bộ giới hạn, đồng bộ bản sao và bộ chuyển đọc bản sao.
// Dùng bộ đôi supabase-memory; bản giả chạy trong tiến trình qua fetchImpl, không mở mạng, không gọi Supabase hay dịch vụ thật.
const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { supabase } = require('../../src/infra/supabaseClient')
const { taoXuLyApiPhongGia } = require('../../src/infra/apiPhongGia')
const { taoApiPhongClient, LOI_GIOI_HAN, LOI_NGUNG } = require('../../src/infra/apiPhongClient')
const { taoBoGioiHan } = require('../../src/infra/boGioiHanGoi')
const { dongBoPhong } = require('../../src/infra/dongBoPhong')
const { PhongRepository } = require('../../src/infra/phongRepository')

const GIO = 3_600_000
const NGAY = 86_400_000
const url = 'http://api-phong-gia.test'

// Nối bộ chuyển thật vào hàm xử lý của bản giả như một fetch; mặc định không trễ, không ngừng.
function moBanGia(options = {}) {
  const xuLy = taoXuLyApiPhongGia({ doTreMs: () => 0, batDauNgungMs: NGAY, ...options })
  return (duongDan) => new Promise((resolve) => {
    const res = {
      writeHead(status) { this.status = status },
      end(body) { resolve({ ok: this.status < 400, status: this.status, json: async () => JSON.parse(body) }) },
    }
    xuLy({ method: 'GET', url: new URL(duongDan).pathname }, res)
  })
}
// Đặt mốc ngừng đúng vào thời điểm hiện tại trong ngày.
const dangNgung = () => ({ batDauNgungMs: Math.max(0, (Date.now() % NGAY) - 60_000) })
const apiGia = (options) => taoApiPhongClient({ baseUrl: url, fetchImpl: moBanGia(options) })

test('TD07 bản giả: trả đủ trường, sau 0,2–3 giây', async () => {
  const goi = moBanGia({ doTreMs: undefined })
  const batDau = Date.now()
  const rooms = await (await goi(`${url}/rooms`)).json()
  const tre = Date.now() - batDau
  assert.ok(tre >= 200 && tre <= 3200, `độ trễ ${tre}ms`)
  for (const key of ['id', 'name', 'price', 'standard_guests', 'max_guests', 'is_active', 'type', 'description', 'image', 'photos', 'amenities']) {
    assert.ok(key in rooms[0], `thiếu ${key}`)
  }
})

test('TD07 bản giả: lệnh thứ 61 trong một phút trả 429, sang phút sau gọi lại được', async () => {
  let t = 0
  const goi = moBanGia({ now: () => t })
  for (let i = 0; i < 60; i++) assert.equal((await goi(`${url}/rooms`)).status, 200)
  assert.equal((await goi(`${url}/rooms`)).status, 429)
  t = 60_001
  assert.equal((await goi(`${url}/rooms`)).status, 200)
})

test('TD07 bộ giới hạn: N02 không tự gửi lệnh thứ 61 trong phút', async () => {
  let t = 0
  let soLanGoi = 0
  const api = taoApiPhongClient({
    baseUrl: 'http://api-phong.test',
    boGioiHan: taoBoGioiHan({ now: () => t }),
    fetchImpl: async () => { soLanGoi++; return { ok: true, status: 200, json: async () => [{ id: 'nook1', name: 'Nook 1', price: 1 }] } },
  })
  for (let i = 0; i < 60; i++) await api.layDanhSachPhong()
  await assert.rejects(api.layDanhSachPhong(), (e) => e.code === LOI_GIOI_HAN)
  assert.equal(soLanGoi, 60)
  t = 60_001
  await api.layDanhSachPhong()
  assert.equal(soLanGoi, 61)
})

test('TD07 bộ chuyển thật: chạy với bản giả, ngừng thì báo lỗi ngừng', async () => {
  const api = apiGia()
  const rooms = await api.layDanhSachPhong()
  assert.equal(rooms.length, 9)
  assert.equal(typeof rooms[0].price, 'number')
  assert.equal((await api.layPhong('nook3')).id, 'nook3')
  assert.equal(await api.layPhong('khong-co'), null)
  await assert.rejects(apiGia(dangNgung()).layDanhSachPhong(), (e) => e.code === LOI_NGUNG)
})

test('TD07 bộ chuyển thật: bản ghi thiếu giá hoặc tên bị từ chối', async () => {
  const api = taoApiPhongClient({ baseUrl: 'http://api-phong.test', fetchImpl: async () => ({ ok: true, status: 200, json: async () => [{ id: 'x', name: '', price: 'abc' }] }) })
  await assert.rejects(api.layDanhSachPhong(), /không hợp lệ/)
})

// Ba ca theo việc số 7 trong bảng phân công: đang hoạt động, ngừng + cache dưới 1 giờ, ngừng + cache cũ hơn 1 giờ.
test('TD07 ca 1: bản giả hoạt động, đồng bộ xong repository trả dữ liệu mới kèm fetched_at', async () => {
  const now = new Date()
  const ketQua = await dongBoPhong({ api: apiGia(), db: supabase, now: () => now })
  assert.equal(ketQua.soPhong, 9)
  const rooms = await new PhongRepository().docDanhSachPhong()
  assert.equal(rooms.length, 9)
  assert.ok(rooms.every((r) => r.fetched_at === now.toISOString()))
})

for (const [ten, tuoi] of [['ca 2: ngừng, cache dưới 1 giờ', 30 * 60_000], ['ca 3: ngừng, cache cũ hơn 1 giờ', 2 * GIO]]) {
  test(`TD07 ${ten}: đồng bộ lỗi, bản sao giữ nguyên, repository trả cache kèm thời điểm tải`, async () => {
    const fetchedAt = new Date(Date.now() - tuoi).toISOString()
    await supabase.from('rooms').update({ fetched_at: fetchedAt })
    await assert.rejects(dongBoPhong({ api: apiGia(dangNgung()), db: supabase }), (e) => e.code === LOI_NGUNG)
    const rooms = await new PhongRepository().docDanhSachPhong()
    assert.ok(rooms.length > 0)
    assert.ok(rooms.every((r) => r.fetched_at === fetchedAt), 'giữ fetched_at cũ để tính tuổi dữ liệu')
    // Chặn đặt đơn khi cũ hơn 1 giờ là luật của #134/#133; ở đây chỉ kiểm thời điểm tải được trả ra.
    assert.equal(Date.now() - Date.parse(rooms[0].fetched_at) > GIO, tuoi > GIO)
  })
}

test('TD07: phòng bị hệ thống ngoài xóa thì đặt is_active = false, không xóa dòng', async () => {
  const conLai = require('../../src/infra/apiPhongGia.rooms.json').filter((r) => r.id !== 'nook9')
  const ketQua = await dongBoPhong({ api: apiGia({ rooms: conLai }), db: supabase })
  assert.deepEqual(ketQua.phongDaXoa, ['nook9'])
  const nook9 = await new PhongRepository().docPhongTheoId('nook9')
  assert.equal(nook9.is_active, false)
})

test('TD07: API trả danh sách rỗng thì không đụng bản sao', async () => {
  const api = { layDanhSachPhong: async () => [] }
  await assert.rejects(dongBoPhong({ api, db: supabase }), /rỗng/)
  assert.ok((await new PhongRepository().docDanhSachPhong()).length > 0)
})

test('TD07: bản giả ngừng và cache trống thì repository báo lỗi, không trả danh sách rỗng', async () => {
  await supabase.from('rooms').delete()
  await assert.rejects(new PhongRepository().docDanhSachPhong(), /Không tải được dữ liệu phòng/)
})

test('TD07 trình duyệt: bộ chuyển đọc bản sao báo lỗi khi HTTP lỗi hoặc bản sao trống', async () => {
  const { readRoomReplica } = await import('../../src/ui/room-replica-client.js')
  const opts = (body, status = 200) => ({ baseUrl: 'https://td07.example.test/', publicKey: 'public-test-key', fetchImpl: async (url) => {
    assert.equal(url, 'https://td07.example.test/rest/v1/rooms?select=id,name&order=id')
    return { ok: status < 400, status, json: async () => body }
  }, select: 'id,name' })
  assert.deepEqual(await readRoomReplica(opts([{ id: 'nook1', name: 'Nook 1' }])), [{ id: 'nook1', name: 'Nook 1' }])
  await assert.rejects(readRoomReplica(opts([])), /bản sao phòng trống/)
  await assert.rejects(readRoomReplica(opts({ message: 'x' }, 503)), /HTTP 503/)
  await assert.rejects(readRoomReplica({ baseUrl: '', publicKey: '' }), /Thiếu cấu hình/)
})

test('TD07 đồng bộ: RPC ghi bản sao lỗi thì báo lỗi, không ghi thẳng bảng, bản sao cũ không đổi', async () => {
  await dongBoPhong({ api: apiGia(), db: supabase }) // ca trước đã xóa bản sao
  const truoc = await new PhongRepository().docDanhSachPhong()
  let soLanGoiRpc = 0
  const db = {
    rpc: async (ten, args) => {
      soLanGoiRpc++
      assert.equal(ten, 'sync_rooms_snapshot')
      assert.ok(Array.isArray(args.p_rooms) && args.p_fetched_at)
      return { data: null, error: { message: 'giả lỗi ở bước đánh ngừng phòng' } }
    },
    from: () => { throw new Error('dongBoPhong không được ghi thẳng bảng rooms') },
  }
  await assert.rejects(dongBoPhong({ api: apiGia({ rooms: require('../../src/infra/apiPhongGia.rooms.json').slice(1) }), db }), /giả lỗi/)
  assert.equal(soLanGoiRpc, 1)
  assert.deepEqual(await new PhongRepository().docDanhSachPhong(), truoc)
})

test('TD07 trang kết quả: bản sao trống hoặc đọc lỗi thì không có phòng nào để đặt và có thông báo lỗi', async () => {
  const { readResultRooms, readRoomReplica } = await import('../../src/ui/room-replica-client.js')
  const banSaoTrong = () => readRoomReplica({ baseUrl: 'https://td07.example.test', publicKey: 'public-test-key', fetchImpl: async () => ({ ok: true, status: 200, json: async () => [] }) })
  assert.deepEqual(await readResultRooms({ read: banSaoTrong }), { rooms: [], error: 'Không tải được dữ liệu phòng: bản sao phòng trống.' })
  const loiMang = await readResultRooms({ read: async () => { throw new Error('Không tải được dữ liệu phòng (HTTP 503).') } })
  assert.deepEqual(loiMang.rooms, [])
  assert.match(loiMang.error, /HTTP 503/)
  const ok = await readResultRooms({ read: async () => [{ id: 'nook1', name: 'Nook 1', price: '1200000', type: 'Tiêu chuẩn 2 · Tối đa 3 khách', image: 'a.png', fetched_at: 't' }] })
  assert.equal(ok.error, '')
  assert.deepEqual(ok.rooms.map(({ id, price, price_min, standard_guests, photos, fetched_at }) => ({ id, price, price_min, standard_guests, photos, fetched_at })),
    [{ id: 'nook1', price: 1200000, price_min: 1200000, standard_guests: 2, photos: ['a.png'], fetched_at: 't' }])
})

// Review PR 142 (lượt sửa sau): các ca dưới chạy sau ca "RPC lỗi" nên bản sao đang đủ 9 phòng hoạt động.
test('TD07 bộ chuyển thật: id rỗng, giá rỗng (null, chuỗi rỗng, khoảng trắng) hoặc sức chứa sai bị từ chối, bản sao giữ nguyên', async () => {
  const { LOI_DU_LIEU } = require('../../src/infra/apiPhongClient')
  const truoc = await new PhongRepository().docDanhSachPhong()
  for (const sai of [{ price: null }, { price: '' }, { price: '  ' }, { price: -1 }, { price: 1.5 }, { max_guests: 'abc' }, { standard_guests: 0 },
    { id: '' }, { id: '  ' }, { id: null }]) {
    const api = taoApiPhongClient({ baseUrl: 'http://api-phong.test', boGioiHan: taoBoGioiHan(),
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => [{ id: 'nook1', name: 'Nook 1', price: 1200000, ...sai }] }) })
    await assert.rejects(dongBoPhong({ api, db: supabase }), (e) => e.code === LOI_DU_LIEU, JSON.stringify(sai))
  }
  assert.deepEqual(await new PhongRepository().docDanhSachPhong(), truoc)
})

test('TD07: phòng bị xóa còn đơn hiệu lực thì vẫn ngừng và báo đơn ảnh hưởng; lượt sau không báo lại, giữ fetched_at cũ', async () => {
  await supabase.from('bookings').insert([
    { booking_code: 'KN-TD07-1', room_id: 'nook1', room_ids: ['nook1', 'nook9'], status: 'da_dat', check_in: '2099-01-01', check_out: '2099-01-02' },
    { booking_code: 'KN-TD07-2', room_id: 'nook9', room_ids: ['nook9'], status: 'da_huy', check_in: '2099-01-01', check_out: '2099-01-02' },
  ])
  const conLai = require('../../src/infra/apiPhongGia.rooms.json').filter((r) => r.id !== 'nook9')
  const lan1 = await dongBoPhong({ api: apiGia({ rooms: conLai }), db: supabase, now: () => new Date('2099-01-01T00:00:00Z') })
  assert.deepEqual(lan1.phongDaXoa, ['nook9'])
  assert.deepEqual(lan1.donAnhHuong.map((d) => d.booking_code), ['KN-TD07-1'])
  const lan2 = await dongBoPhong({ api: apiGia({ rooms: conLai }), db: supabase, now: () => new Date('2099-01-01T01:00:00Z') })
  assert.deepEqual(lan2.phongDaXoa, [])
  assert.deepEqual(lan2.donAnhHuong, [])
  assert.equal((await new PhongRepository().docPhongTheoId('nook9')).fetched_at, '2099-01-01T00:00:00.000Z')
})

test('TD07 cổng nhân viên/quản lý: bản sao lỗi trả rooms rỗng kèm roomsError, không làm hỏng lời đọc đơn', async () => {
  const { readPortalRooms } = await import('../../src/ui/room-replica-client.js')
  assert.deepEqual(await readPortalRooms({ read: async () => { throw new Error('Không tải được dữ liệu phòng: bản sao phòng trống.') } }),
    { rooms: [], roomsError: 'Không tải được dữ liệu phòng: bản sao phòng trống.' })
  assert.deepEqual(await readPortalRooms({ read: async () => [{ id: 'nook1' }] }), { rooms: [{ id: 'nook1' }], roomsError: '' })
})

test('TD07 use case: tìm phòng bỏ phòng is_active = false', async () => {
  const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service')
  const { DatPhongUseCase } = require('../../dist/app/dat-phong.service')
  const phongRepo = { docDanhSachPhong: async () => [{ id: 'p1', max_guests: 2, price: 1 }, { id: 'p2', max_guests: 2, price: 1, is_active: false }] }
  const datPhongRepo = { docDatPhongTheoPhong: async () => [] }
  const uc = new DatPhongUseCase(new LuatDatPhongService(), phongRepo, datPhongRepo)
  const ketQua = await uc.timKiemPhongTrong({ soKhach: 2, ngayNhan: '2099-01-01', ngayTra: '2099-01-02', homNay: '2098-12-01' })
  assert.deepEqual(ketQua.map((p) => p.id), ['p1'])
})
