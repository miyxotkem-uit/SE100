const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

let vite, pricing, recordModule, guestClient, envDir
const rooms = [
  { id: 'A', name: 'A', price: 1_200_000, standard_guests: 2, max_guests: 4 },
  { id: 'B', name: 'B', price: 1_400_000, standard_guests: 2, max_guests: 4 },
]

before(async () => {
  envDir = fs.mkdtempSync(path.join(os.tmpdir(), 'se100-pricing-'))
  const { createServer } = await import(pathToFileURL(path.resolve(__dirname, '../../src/ui/node_modules/vite/dist/node/index.js')).href)
  vite = await createServer({ configFile: false, root: path.resolve(__dirname, '../../src/ui'), envDir,
    optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: 'custom' })
  pricing = await vite.ssrLoadModule('/guest-pricing.js')
  recordModule = await vite.ssrLoadModule('/booking-record.js')
  guestClient = await vite.ssrLoadModule('/guest-booking-client.js')
})

after(async () => { await vite?.close(); if (envDir) fs.rmSync(envDir, { recursive: true, force: true }) })

async function mockSave(roomList, roomGuests, adults, children, expected) {
  const record = recordModule.createBookingRecord({ rooms: roomList,
    search: { nights: 1, checkIn: '2026-12-01', checkOut: '2026-12-02', adults, children },
    details: { name: 'Khách thử', phone: '0900000000', adultsCount: adults, childrenCount: children, roomGuests },
    code: 'TEST-PRICE', status: 'cho_thanh_toan', depositPercent: 30, paymentMethod: 'bank' })
  let payload
  const client = guestClient.createGuestBookingClient({ baseUrl: 'https://example.invalid', publicKey: 'fake',
    fetchImpl: async (url, request) => {
      assert.match(url, /\/rpc\/create_booking_hold$/)
      payload = JSON.parse(request.body)
      return { ok: true, json: async () => [{ total_price: expected }] }
    } })
  const roomAllocations = roomGuests.map(({ roomId, adults, children }) => ({ roomId, soNguoiLon: adults, soTreEm: children }))
  const saved = await client.save({ ...record, room_allocations: roomAllocations,
    rooms_fetched_at: roomList.map(() => new Date().toISOString()) }, { create: true })
  assert.equal(record.total_price, expected)
  assert.equal(saved.total_price, expected)
  assert.deepEqual(payload.p_rooms, roomAllocations)
  assert.equal('p_total_price' in payload, false)
  return record
}

test('một phòng 3 người lớn: phụ thu 100.000đ và total_price ghi đúng', async () => {
  const price = pricing.calculateBookingPrice([rooms[0]], [{ roomId: 'A', adults: 3, children: 0 }], 3, 0, 1)
  assert.equal(price.surchargeTotal, 100_000)
  assert.equal(price.total, 1_300_000)
  await mockSave([rooms[0]], [{ roomId: 'A', adults: 3, children: 0 }], 3, 0, 1_300_000)
})

test('combo 3+1 người lớn: phụ thu theo từng phòng, không gộp tiêu chuẩn', async () => {
  const allocations = [{ roomId: 'A', adults: 3, children: 0 }, { roomId: 'B', adults: 1, children: 0 }]
  assert.equal(pricing.calculateBookingPrice(rooms, allocations, 4, 0, 1).surchargeTotal, 100_000)
  await mockSave(rooms, allocations, 4, 0, 2_700_000)
})

test('trẻ em tính vào sức chứa nhưng không có phụ thu', async () => {
  const allocations = [{ roomId: 'A', adults: 2, children: 1 }]
  assert.equal(pricing.calculateBookingPrice([rooms[0]], allocations, 2, 1, 1).surchargeTotal, 0)
  await mockSave([rooms[0]], allocations, 2, 1, 1_200_000)
})

test('từ chối phòng vượt sức chứa hoặc chưa phân bổ đủ khách', () => {
  assert.throws(() => pricing.calculateBookingPrice([rooms[0]], [{ roomId: 'A', adults: 4, children: 1 }], 4, 1, 1), /sức chứa/)
  assert.throws(() => pricing.calculateBookingPrice(rooms, [{ roomId: 'A', adults: 3, children: 0 }, { roomId: 'B', adults: 0, children: 1 }], 4, 1, 1), /phân bổ đủ/)
})


test('gợi ý phân bổ cho combo có khách ở mỗi phòng', () => {
  const proposed = pricing.suggestRoomGuests(rooms, 2, 0)
  assert.deepEqual(proposed, [{ roomId: 'A', adults: 1, children: 0 }, { roomId: 'B', adults: 1, children: 0 }])
  assert.equal(pricing.calculateBookingPrice(rooms, proposed, 2, 0, 1).total, 2_600_000)
})
