const test = require('node:test')
const assert = require('node:assert/strict')
require('../support/supabase-memory.cjs')
const { supabase } = require('../../src/infra/supabaseClient')
const { DatPhongRepository } = require('../../src/infra/datPhongRepository')
const { HuyPhongRepository } = require('../../src/infra/huyPhongRepository')
const { NhanVienRepository } = require('../../src/infra/nhanVienRepository')
const { QuanLyRepository } = require('../../src/infra/quanLyRepository')

test('TD-02: repository đếm đúng bốn trạng thái mở cho số điện thoại đã chuẩn hóa', async () => {
  await supabase.from('bookings').delete()
  const states = ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong', 'da_huy', 'no_show', 'da_tra_phong']
  await supabase.from('bookings').insert(states.map((status, index) => ({
    booking_code: `TD02-${index}`, guest_phone: '0901234567', status,
  })))
  await supabase.from('bookings').insert([{ booking_code: 'OTHER', guest_phone: '0912345678', status: 'da_dat' }])
  const repo = new DatPhongRepository()
  assert.equal(await repo.demDonMoTheoSoDienThoai('090 123 4567'), 4)
  assert.equal(await repo.demDonMoTheoSoDienThoai('0912345678'), 1)
})

test('TD-02: không đếm đơn giữ chỗ quá 15 phút chưa có biên nhận', async () => {
  await supabase.from('bookings').delete()
  const ago = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString()
  const phone = '0901234567'
  await supabase.from('bookings').insert([
    { booking_code: 'QUA-HAN', guest_phone: phone, status: 'cho_thanh_toan', created_at: ago(15) },
    { booking_code: 'CON-HAN', guest_phone: phone, status: 'cho_thanh_toan', created_at: ago(14) },
    { booking_code: 'CO-BIEN-NHAN', guest_phone: phone, status: 'cho_thanh_toan', created_at: ago(60), receipt_url: 'bien-nhan.png' },
    { booking_code: 'DA-DAT-CU', guest_phone: phone, status: 'da_dat', created_at: ago(60) },
  ])
  assert.equal(await new DatPhongRepository().demDonMoTheoSoDienThoai(phone), 3)
})

test('TD-02: repository chuyển mã duyệt tới INSERT; không nhận thành công giả khi CSDL lỗi', async () => {
  await supabase.from('bookings').delete()
  const repo = new DatPhongRepository()
  const created = await repo.luuDonDatPhong({
    bookingCode: 'TD02-WRITE', roomId: 'nook1', guestName: 'Khách thử',
    guestPhone: '090 123 4567', guestEmail: 'test@example.invalid',
    checkIn: '2026-11-20', checkOut: '2026-11-22', adminOverrideCode: '123e4567-e89b-42d3-a456-426614174000',
  })
  assert.equal(created.guest_phone, '0901234567')
  assert.equal(created.admin_override_code, '123e4567-e89b-42d3-a456-426614174000')
  const original = supabase.from
  supabase.from = () => ({ insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { message: 'TD02_LIMIT_3' } }) }) }) })
  try {
    await assert.rejects(repo.luuDonDatPhong({ ...created, bookingCode: 'TD02-REJECT' }), /TD02_LIMIT_3/)
  } finally {
    supabase.from = original
  }
})

// Phiếu TD-02 liệt kê ba hàm tạo đơn mẫu là đường tạo đơn riêng.
const CODE = '123e4567-e89b-42d3-a456-426614174000'

async function voiFetchGia(fakeFetch, run) {
  const saved = { fetch: globalThis.fetch, url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY }
  globalThis.fetch = fakeFetch
  process.env.SUPABASE_URL = 'https://td02.invalid/'
  process.env.SUPABASE_KEY = 'khoa-anon'
  try {
    await run()
  } finally {
    globalThis.fetch = saved.fetch
    if (saved.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = saved.url
    if (saved.key === undefined) delete process.env.SUPABASE_KEY; else process.env.SUPABASE_KEY = saved.key
  }
}

test('TD-02: cấp mã duyệt gọi RPC bằng token quản lý và trả lượt duyệt', async () => {
  const calls = []
  const luot = { code: CODE, guest_phone: '0901234567', reason: 'Khách đoàn', approved_at: '2026-11-08T00:00:00Z' }
  await voiFetchGia(async (url, options) => {
    calls.push({ url, options })
    return new Response(JSON.stringify([luot]), { status: 200 })
  }, async () => {
    assert.deepEqual(await new QuanLyRepository().capMaDuyetVuotHanMuc('0901234567', 'Khách đoàn', 'jwt-quan-ly'), luot)
  })
  assert.equal(calls[0].url, 'https://td02.invalid/rest/v1/rpc/issue_booking_override')
  assert.equal(calls[0].options.headers.Authorization, 'Bearer jwt-quan-ly')
  assert.deepEqual(JSON.parse(calls[0].options.body), { p_guest_phone: '0901234567', p_reason: 'Khách đoàn' })
})

test('TD-02: cấp mã duyệt báo lỗi khi CSDL từ chối, không trả thành công giả', async () => {
  await voiFetchGia(
    async () => new Response(JSON.stringify({ message: 'TD02_MANAGER_ONLY: Chỉ quản lý được cấp mã duyệt' }), { status: 400 }),
    () => assert.rejects(new QuanLyRepository().capMaDuyetVuotHanMuc('0901234567', 'x', 'jwt-nhan-vien'), /TD02_MANAGER_ONLY/),
  )
})

test('TD-02: cấp mã duyệt không gọi CSDL khi thiếu token quản lý', async () => {
  await voiFetchGia(
    async () => assert.fail('không được gọi CSDL'),
    () => assert.rejects(new QuanLyRepository().capMaDuyetVuotHanMuc('0901234567', 'x'), /phiên đăng nhập của quản lý/),
  )
})
const sampleCreators = {
  'HuyPhongRepository.khoiTaoDonMauHuyPhong': (don) => new HuyPhongRepository().khoiTaoDonMauHuyPhong(don),
  'NhanVienRepository.khoiTaoDonMau': (don) => new NhanVienRepository().khoiTaoDonMau(don),
  'QuanLyRepository.khoiTaoDonMau': (don) => new QuanLyRepository().khoiTaoDonMau(don),
}

for (const [name, create] of Object.entries(sampleCreators)) {
  test(`TD-02: ${name} chuẩn hóa số, chuyển mã duyệt và không tự chiếm chung một số mặc định`, async () => {
    const created = await create({ guestPhone: '090 123 4567', adminOverrideCode: CODE })
    assert.equal(created.guest_phone, '0901234567')
    assert.equal(created.admin_override_code, CODE)
    const first = await create({})
    const second = await create({})
    assert.match(first.guest_phone, /^0\d{9}$/)
    assert.notEqual(first.guest_phone, second.guest_phone)
  })

  test(`TD-02: ${name} báo lỗi khi CSDL từ chối vì hạn mức`, async () => {
    const original = supabase.from
    supabase.from = () => ({ insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { message: 'TD02_LIMIT_3' } }) }) }) })
    try {
      await assert.rejects(create({ guestPhone: '0901234567' }), /TD02_LIMIT_3/)
    } finally {
      supabase.from = original
    }
  })
}
