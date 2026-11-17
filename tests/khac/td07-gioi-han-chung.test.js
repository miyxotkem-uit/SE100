// #135 review N02-B: nhiều client hoặc nhiều lượt đồng bộ trong cùng phút vẫn chỉ được 60 lệnh tới API phòng.
// Tệp riêng để bộ đếm chung của tiến trình bắt đầu từ 0; không mở mạng, không gọi Supabase.
const test = require('node:test')
const assert = require('node:assert/strict')
const { taoApiPhongClient, LOI_GIOI_HAN } = require('../../src/infra/apiPhongClient')
const { dongBoPhong } = require('../../src/infra/dongBoPhong')

let soLenhGui = 0
const fetchImpl = async () => { soLenhGui++; return { ok: true, status: 200, json: async () => [{ id: 'nook1', name: 'Nook 1', price: 1 }] } }
const db = { rpc: async () => ({ data: [], error: null }) }

test('TD07 giới hạn chung: 30 client mới + 30 lượt đồng bộ mới trong cùng phút chỉ gửi 60 lệnh, lệnh 61 bị chặn', async () => {
  for (let i = 0; i < 30; i++) await taoApiPhongClient({ baseUrl: 'http://api-phong.test', fetchImpl }).layDanhSachPhong()
  for (let i = 0; i < 30; i++) await dongBoPhong({ api: taoApiPhongClient({ baseUrl: 'http://api-phong.test', fetchImpl }), db })
  assert.equal(soLenhGui, 60)
  await assert.rejects(dongBoPhong({ api: taoApiPhongClient({ baseUrl: 'http://api-phong.test', fetchImpl }), db }), (e) => e.code === LOI_GIOI_HAN)
  await assert.rejects(taoApiPhongClient({ baseUrl: 'http://api-phong.test', fetchImpl }).layDanhSachPhong(), (e) => e.code === LOI_GIOI_HAN)
  assert.equal(soLenhGui, 60)
})
