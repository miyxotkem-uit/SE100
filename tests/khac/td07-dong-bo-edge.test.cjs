// #131: bản Edge Function (supabase/functions/dong-bo-phong/dong-bo.ts) phải giữ đúng luật bản Node đang được test.
const test = require('node:test')
const assert = require('node:assert/strict')
const node = {
  ...require('../../src/infra/apiPhongClient'),
  ...require('../../src/infra/boGioiHanGoi'),
  ...require('../../src/infra/dongBoPhong'),
}
const edge = import('../../supabase/functions/dong-bo-phong/dong-bo.ts')

const PHONG = require('../../src/infra/apiPhongGia.rooms.json')
const DU_LIEU = [
  PHONG,
  [{ id: 7, name: 'A', price: '1000', standard_guests: '2', max_guests: 3, is_active: false, la: 'x' }],
  [{ id: ' ', name: 'A', price: 1 }],
  [{ id: 'a', name: 'A', price: null }],
  [{ id: 'a', name: 'A', price: 1.5 }],
  [{ id: 'a', name: 'A', price: 1, max_guests: 0 }],
  [],
  { rooms: [] },
]
const phanHoi = (status, body) => async () => ({ status, ok: status < 300, json: async () => body })

async function ketQua(api) {
  try { return { ok: await api.layDanhSachPhong() } } catch (error) { return { code: error.code, message: error.message } }
}

test('#131: chuẩn hóa phòng của bản Edge giống bản Node', async () => {
  const e = await edge
  for (const body of DU_LIEU) {
    const tao = (m) => m.taoApiPhongClient({ baseUrl: 'https://api.invalid', boGioiHan: m.taoBoGioiHan(), fetchImpl: phanHoi(200, body) })
    assert.deepEqual(await ketQua(tao(e)), await ketQua(tao(node)), JSON.stringify(body).slice(0, 80))
  }
  for (const status of [404, 429, 500, 503]) {
    const tao = (m) => m.taoApiPhongClient({ baseUrl: 'https://api.invalid', boGioiHan: m.taoBoGioiHan(), fetchImpl: phanHoi(status, {}) })
    assert.deepEqual(await ketQua(tao(e)), await ketQua(tao(node)), `HTTP ${status}`)
  }
  const thieuUrl = (m) => m.taoApiPhongClient({ baseUrl: '', boGioiHan: m.taoBoGioiHan() })
  assert.deepEqual(await ketQua(thieuUrl(e)), await ketQua(thieuUrl(node)))
})

test('#131: bộ giới hạn bản Edge chặn lệnh thứ 61 trong một phút như bản Node', async () => {
  const e = await edge
  for (const m of [e, node]) {
    let t = 0
    const bo = m.taoBoGioiHan({ now: () => t })
    assert.equal(Array.from({ length: 61 }, () => bo.xinLuot()).filter(Boolean).length, 60)
    t = 60_000
    assert.equal(bo.xinLuot(), true)
  }
})

test('#131: dongBoPhong bản Edge gửi cùng RPC và trả cùng kết quả như bản Node', async () => {
  const e = await edge
  const chay = async (m, rpcTra) => {
    const goi = []
    const db = {
      rpc: async (ten, args) => { goi.push([ten, args]); return rpcTra },
      from: () => ({ select: () => ({ in: async () => ({ data: [
        { booking_code: 'B1', room_id: 'nook1', room_ids: [], status: 'da_dat' },
        { booking_code: 'B2', room_id: 'x', room_ids: ['nook2'], status: 'da_dat' },
      ], error: null }) }) }),
    }
    const api = { layDanhSachPhong: async () => PHONG.slice(0, 2) }
    try {
      return { goi, kq: await m.dongBoPhong({ api, db, now: () => new Date('2026-11-24T00:00:00Z') }) }
    } catch (error) { return { goi, loi: error.message } }
  }
  for (const rpcTra of [{ data: [], error: null }, { data: ['nook2'], error: null }, { data: null, error: { message: 'x' } }]) {
    assert.deepEqual(await chay(e, rpcTra), await chay(node, rpcTra))
  }
  assert.deepEqual(await e.dongBoPhong({ api: { layDanhSachPhong: async () => [] }, db: {} }).catch((x) => x.message),
    await node.dongBoPhong({ api: { layDanhSachPhong: async () => [] }, db: {} }).catch((x) => x.message))
})
