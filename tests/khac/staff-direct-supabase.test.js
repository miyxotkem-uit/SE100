const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

let vite
let operations
let envDir
const envNames = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_URL', 'SUPABASE_KEY', 'SUPABASE_ANON_KEY', 'NODE_ENV']
const savedEnv = Object.fromEntries(envNames.map((name) => [name, process.env[name]]))
const savedGlobals = {
  fetch: global.fetch,
  localStorage: global.localStorage,
  sessionStorage: global.sessionStorage,
  window: global.window,
}

before(async () => {
  // Vite không đọc src/ui/.env.local thật; mọi yêu cầu mạng ngoài mock đều bị chặn.
  envDir = fs.mkdtempSync(path.join(os.tmpdir(), 'se100-staff-env-'))
  process.env.VITE_SUPABASE_URL = 'https://staff-test.invalid'
  process.env.VITE_SUPABASE_ANON_KEY = 'staff-test-publishable-key'
  process.env.SUPABASE_URL = 'https://staff-test.invalid'
  process.env.SUPABASE_KEY = 'staff-test-publishable-key'
  process.env.SUPABASE_ANON_KEY = 'staff-test-publishable-key'
  global.fetch = async () => { throw new Error('Test không được gọi mạng thật') }
  const vitePath = path.resolve(__dirname, '../../src/ui/node_modules/vite/dist/node/index.js')
  const { createServer } = await import(pathToFileURL(vitePath).href)
  vite = await createServer({
    configFile: false,
    root: path.resolve(__dirname, '../../src/ui'),
    envDir,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true },
    appType: 'custom',
  })
  operations = await vite.ssrLoadModule('/staff-operations.js')
})

after(async () => {
  await vite?.close()
  if (envDir) fs.rmSync(envDir, { recursive: true, force: true })
  for (const name of envNames) {
    if (savedEnv[name] === undefined) delete process.env[name]
    else process.env[name] = savedEnv[name]
  }
  assert.equal(process.env.NODE_ENV, savedEnv.NODE_ENV, 'NODE_ENV phải được khôi phục sau khi đóng Vite')
  for (const [name, value] of Object.entries(savedGlobals)) {
    if (value === undefined) delete global[name]
    else global[name] = value
  }
})

function storage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

function fakeSession(role = 'staff') {
  global.localStorage = storage()
  global.sessionStorage = storage()
  global.window = { dispatchEvent() {} }
  localStorage.setItem('knock_staff_session', JSON.stringify({
    access_token: 'fake-test-token',
    expires_at: Date.now() + 3_600_000,
    user: { app_metadata: { role } },
  }))
}

test('duyệt chuyển khoản ghi đúng tiền cọc và chỉ cập nhật đơn còn chờ', async () => {
  fakeSession('manager')
  const booking = {
    id: 'booking-1', booking_code: 'BOOK-1', status: 'cho_duyet_coc',
    payment_method: 'bank', receipt_url: 'receipt.png', total_price: 1_000_000,
  }
  let patch = null
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'manager' } })
    if (options.method === 'PATCH') {
      patch = { url, body: JSON.parse(options.body) }
      return Response.json([{ ...booking, ...patch.body, deposit_percent: 30, benefit: null }])
    }
    return Response.json([booking])
  }
  const updated = await operations.approveTransfer(booking.id, 300_000)
  assert.equal(updated.status, 'da_dat')
  assert.equal(patch.body.deposit_paid, 300_000)
  assert.equal(updated.deposit_percent, 30)
  assert.equal('deposit_percent' in patch.body, false)
  assert.equal('benefit' in patch.body, false)
  assert.match(patch.url, /status=eq\.cho_duyet_coc/)
})

test('duyệt trả đủ cập nhật tỷ lệ thực nhận để không xử lý nhầm no-show cọc 30%', async () => {
  fakeSession('manager')
  const booking = { id: 'booking-full', status: 'cho_duyet_coc', payment_method: 'bank',
    receipt_url: 'receipt.pdf', total_price: 1_000_000, deposit_percent: 30 }
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'manager' } })
    return Response.json([options.method === 'PATCH' ? { ...booking, ...JSON.parse(options.body), deposit_percent: 100 } : booking])
  }
  const updated = await operations.approveTransfer(booking.id, 1_000_000)
  assert.equal(updated.deposit_paid, 1_000_000)
  assert.equal(updated.deposit_percent, 100)
})

test('lý do hủy thường do nhân viên nhập không bị nhận là từ chối chuyển khoản', async () => {
  fakeSession()
  const booking = { id: 'booking-cancel', status: 'cho_duyet_coc', deposit_paid: 0,
    check_in: '2999-01-01', check_out: '2999-01-02' }
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    return Response.json([options.method === 'PATCH' ? { ...booking, ...JSON.parse(options.body) } : booking])
  }
  const updated = await operations.cancelBooking(booking.id, 'Biên nhận không hợp lệ')
  assert.equal(updated.cancellation_reason, 'Nhân viên hủy đơn: Biên nhận không hợp lệ')
  assert.equal(updated.refund_amount, 0)
})

test('vai trò lưu trong trình duyệt không thay thế App Metadata từ Supabase Auth', async () => {
  fakeSession()
  let bookingRead = false
  global.fetch = async (url) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'customer' } })
    bookingRead = true
    return Response.json([])
  }
  await assert.rejects(operations.approveTransfer('booking-1', 300_000), /hết hạn/)
  assert.equal(bookingRead, false)
})

test('nhân viên hợp lệ vẫn không được duyệt chuyển khoản qua API', async () => {
  fakeSession('manager')
  let bookingAccessed = false
  global.fetch = async (url) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    bookingAccessed = true
    return Response.json([])
  }
  await assert.rejects(operations.approveTransfer('booking-1', 300_000), /Chỉ quản lý/)
  assert.equal(bookingAccessed, false)
})

test('không báo thành công khi trạng thái đơn đã đổi ở Supabase', async () => {
  fakeSession('manager')
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'manager' } })
    if (options.method === 'PATCH') return Response.json([])
    return Response.json([{
      id: 'booking-2', status: 'cho_duyet_coc', payment_method: 'bank',
      receipt_url: 'receipt.png', total_price: 1_000_000,
    }])
  }
  await assert.rejects(operations.approveTransfer('booking-2', 300_000), /đã thay đổi trạng thái/)
})

test('từ chối ảnh CCCD quá 10 MB trước khi tải lên', async () => {
  fakeSession()
  let storageCalled = false
  global.fetch = async (url) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    if (url.includes('/storage/v1/')) storageCalled = true
    return Response.json([{
      id: 'booking-3', status: 'da_dat', check_in: '2026-10-28', room_price: 1_000_000,
    }])
  }
  await assert.rejects(operations.checkIn('booking-3', {
    name: 'cccd.jpg', type: 'image/jpeg', size: 11 * 1024 * 1024,
  }, 30), /CCCD/)
  assert.equal(storageCalled, false)
})

test('không đổi trạng thái check-in nếu Storage từ chối ảnh', async () => {
  fakeSession()
  let bookingPatched = false
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    if (url.includes('/storage/v1/')) return Response.json({ message: 'new row violates row-level security policy' }, { status: 400 })
    if (options.method === 'PATCH') bookingPatched = true
    return Response.json([{
      id: 'booking-5', status: 'da_dat', check_in: '2020-01-01', room_price: 1_000_000,
    }])
  }
  const file = new File(['image-content'], 'cccd.jpg', { type: 'image/jpeg' })
  await assert.rejects(operations.checkIn('booking-5', file, 30), /20261028_staff_identity_storage\.sql/)
  assert.equal(bookingPatched, false)
})

test('check-out lưu phụ thu và tiền thu thêm sau khi đủ công nợ', async () => {
  fakeSession()
  const booking = {
    id: 'booking-6', status: 'da_nhan_phong', check_out: '2099-01-01',
    room_price: 1_000_000, total_price: 1_000_000, deposit_paid: 300_000,
    early_checkin_fee: 100_000, additional_paid: 200_000,
  }
  let patch = null
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    if (options.method === 'PATCH') {
      patch = JSON.parse(options.body)
      return Response.json([{ ...booking, ...patch }])
    }
    return Response.json([booking])
  }
  const updated = await operations.checkOut('booking-6', {
    lateRate: '', extraFee: 50_000, amountCollected: 650_000,
  })
  assert.equal(updated.status, 'da_tra_phong')
  assert.equal(patch.additional_fee, 50_000)
  assert.equal(patch.additional_paid, 850_000)
})

test('báo giá check-out trừ khoản đã thu thêm trước đó', () => {
  const quote = operations.checkoutQuote({
    status: 'da_nhan_phong', check_out: '2099-01-01', room_price: 1_000_000,
    total_price: 1_000_000, deposit_paid: 300_000,
    early_checkin_fee: 100_000, additional_paid: 200_000,
  }, { extraFee: 50_000 })
  assert.equal(quote.dueNow, 650_000)
})

test('tiền hoàn của đơn đã đặt tính trên cọc thực trả', () => {
  const quote = operations.cancellationQuote({
    id: 'booking-4', status: 'da_dat', check_in: '2099-01-01',
    check_out: '2099-01-02', deposit_paid: 300_000,
  })
  assert.equal(quote.tienHoan, 300_000)
})

for (const [depositPercent, benefit, checkInTime, checkOutTime, earlyFee, lateFee, paidOverride] of [
  [30, null, '13:00', '13:00', 300_000, 500_000],
  [30, null, '14:00', '12:00', 0, 0],
  [100, 'nhan_som', '13:00', '13:00', 0, 500_000],
  [100, 'tra_muon', '13:00', '13:00', 300_000, 0],
  [100, 'nhan_som', '12:59:59.999', '12:00:00.001', 300_000, 500_000],
  [100, 'tra_muon', '13:59:59.999', '13:00:00.001', 300_000, 500_000],
  [null, null, '13:00', '13:00', 300_000, 500_000],
  [100, 'nhan_som', '13:00', '13:00', 300_000, 500_000, 300_000],
  [100, 'tra_muon', '13:00', '13:00', 300_000, 500_000, 300_000],
  [30, 'nhan_som', '13:00', '13:00', 300_000, 500_000],
  [100, '', '13:00', '13:00', 300_000, 500_000],
  [50, 'tra_muon', '13:00', '13:00', 300_000, 500_000],
]) {
  const paid = paidOverride ?? (depositPercent === 100 ? 1_000_000 : 300_000)
  test('phụ thu nhận/trả giờ Việt Nam: ' + [depositPercent, benefit, paid, checkInTime, checkOutTime].join('/'), async (t) => {
    const checkInDate = '2026-11-20'
    const checkOutDate = '2026-11-21'
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse(checkInDate + 'T' + checkInTime + '+07:00') })
    fakeSession()
    let booking = {
      id: 'booking-124', status: 'da_dat',
      check_in: checkInDate, check_out: checkOutDate, room_price: 1_000_000,
      total_price: 1_000_000, deposit_paid: paid,
      deposit_percent: depositPercent, benefit,
    }
    let patch
    global.fetch = async (url, options = {}) => {
      if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
      if (url.includes('/storage/v1/')) return Response.json({})
      if (options.method === 'PATCH') {
        patch = JSON.parse(options.body)
        booking = { ...booking, ...patch }
      }
      return Response.json([booking])
    }

    await operations.checkIn(booking.id, new File(['image'], 'cccd.png', { type: 'image/png' }), 30)
    assert.equal(patch.early_checkin_fee, earlyFee)
    t.mock.timers.setTime(Date.parse(checkOutDate + 'T' + checkOutTime + '+07:00'))
    fakeSession()
    const quote = operations.checkoutQuote(booking, { lateRate: 50, extraFee: 0 })
    assert.equal(quote.lateFee, lateFee)
    assert.equal(quote.dueNow, 1_000_000 - booking.deposit_paid + earlyFee + lateFee)
    await operations.checkOut(booking.id, { lateRate: 50, extraFee: 0, amountCollected: quote.dueNow })
    assert.equal(patch.late_checkout_fee, lateFee)
    assert.equal(patch.additional_paid, quote.dueNow)
    assert.equal(booking.status, 'da_tra_phong')
  })
}

test('#173: ảnh CCCD từ Node và cổng nhân viên dùng cùng quy ước, ảnh cũ vẫn đọc được', async () => {
  const staff = await vite.ssrLoadModule('/staff-client.js')
  fakeSession()
  const id = '12345678-1234-1234-1234-123456789abc'
  let staffPath
  let staffSigned
  global.fetch = async (url, options) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    const marker = '/guest-identification/'
    assert.equal(options.method, 'POST')
    if (url.includes('/object/sign/')) {
      staffSigned = url.split(marker)[1]
      return Response.json({ signedURL: '/object/sign/test' })
    }
    staffPath = url.split(marker)[1]
    return Response.json({})
  }
  const file = new File(['fixture'], 'image.png', { type: 'image/png' })
  const browserPath = await staff.uploadIdentity(id, file)
  const pattern = new RegExp('^' + id + '/[0-9a-f-]{36}[.]png$')
  assert.match(browserPath, pattern)
  assert.equal(staffPath, browserPath)

  const clientFile = require.resolve('../../src/infra/supabaseClient')
  const repoFile = require.resolve('../../src/infra/nhanVienRepository')
  require(clientFile)
  const savedClient = require.cache[clientFile].exports
  const savedRepo = require.cache[repoFile]
  let booking = { id, booking_code: 'IDENTITY-173', status: 'da_dat' }
  let nodePath, signed, uploadError, lostPatchResponse, rejectedPatch
  const removed = []
  const mockClient = {
    from(table) {
      assert.equal(table, 'bookings')
      return {
        select() { return this },
        eq() { return this },
        update(patch) { this.patch = patch; return this },
        async maybeSingle() {
          if (this.patch) {
            if (rejectedPatch) return { status: 403, error: { code: '42501', message: 'RLS từ chối PATCH' } }
            booking = { ...booking, ...this.patch }
            if (lostPatchResponse) return { error: { message: 'Mất phản hồi PATCH' } }
          }
          return { data: booking }
        },
      }
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'guest-identification')
        return {
          async upload(path, content, options) {
            nodePath = path
            assert.equal(content, file)
            assert.equal(options.upsert, false)
            return { error: uploadError }
          },
          async remove(paths) { removed.push(...paths) },
          async createSignedUrl(path) {
            signed = path
            return { data: { signedUrl: 'https://staff-test.invalid/signed-url' } }
          },
        }
      },
    },
  }

  try {
    require.cache[clientFile].exports = { supabase: mockClient }
    delete require.cache[repoFile]
    const { NhanVienRepository } = require(repoFile)
    const repo = new NhanVienRepository()
    await repo.layLienKetCCCD(booking.booking_code)
    assert.equal(signed, id + '/identity-card')

    booking.identity_path = browserPath
    await repo.layLienKetCCCD(booking.booking_code)
    assert.equal(signed, browserPath)

    uploadError = { message: 'fixture upload error' }
    await assert.rejects(repo.xacNhanCheckIn(booking.booking_code, { identityFile: file }), /fixture upload error/)
    assert.equal(booking.status, 'da_dat')
    assert.equal(booking.identity_path, browserPath)

    uploadError = null
    rejectedPatch = true
    await assert.rejects(repo.xacNhanCheckIn(booking.booking_code, { identityFile: file }), /RLS từ chối PATCH/)
    assert.deepEqual(removed, [nodePath])
    assert.equal(booking.status, 'da_dat')
    assert.equal(booking.identity_path, browserPath)

    rejectedPatch = false
    lostPatchResponse = true
    const saved = await repo.xacNhanCheckIn(booking.booking_code, { identityFile: file })
    assert.match(nodePath, pattern)
    assert.equal(saved.identity_path, nodePath)
    assert.equal(removed.length, 1)
    await staff.signedIdentityUrl(saved.identity_path)
    assert.equal(staffSigned, nodePath)
  } finally {
    require.cache[clientFile].exports = savedClient
    if (savedRepo) require.cache[repoFile] = savedRepo
    else delete require.cache[repoFile]
  }
})

test('#173: cổng nhân viên giữ ảnh CCCD nếu PATCH đã ghi và mất phản hồi', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-20T14:00:00+07:00') })
  fakeSession()
  let booking = {
    id: 'booking-staff-173', status: 'da_dat', check_in: '2026-11-20',
    room_price: 1_000_000, total_price: 1_000_000, deposit_paid: 300_000,
  }
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    if (options.method === 'DELETE') assert.fail('Ảnh đã gắn vào đơn không được xóa')
    if (url.includes('/storage/')) return Response.json({})
    if (options.method === 'PATCH') {
      booking = { ...booking, ...JSON.parse(options.body) }
      throw new TypeError('Mất phản hồi PATCH')
    }
    return Response.json([booking])
  }
  const saved = await operations.checkIn(booking.id, new File(['image'], 'cccd.png', { type: 'image/png' }))
  assert.equal(saved.status, 'da_nhan_phong')
  assert.match(saved.identity_path, /^booking-staff-173\/[a-f0-9-]{36}\.png$/)
})

test('#173: cổng nhân viên xóa ảnh vừa tải khi PATCH bị từ chối', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-20T14:00:00+07:00') })
  fakeSession()
  const booking = {
    id: 'booking-staff-rejection', status: 'da_dat', check_in: '2026-11-20',
    room_price: 1_000_000, total_price: 1_000_000, deposit_paid: 300_000,
  }
  let uploadedPath
  let bookingReads = 0
  let deletedPaths
  global.fetch = async (url, options = {}) => {
    if (url.includes('/auth/v1/user')) return Response.json({ app_metadata: { role: 'staff' } })
    if (options.method === 'PATCH') return Response.json({ message: 'RLS từ chối PATCH' }, { status: 403 })
    if (options.method === 'DELETE') {
      deletedPaths = JSON.parse(options.body).prefixes
      return Response.json([])
    }
    if (url.includes('/storage/')) {
      uploadedPath = url.split('/guest-identification/')[1]
      return Response.json({})
    }
    bookingReads++
    return Response.json([booking])
  }
  await assert.rejects(operations.checkIn(booking.id, new File(['image'], 'cccd.png', { type: 'image/png' })), /RLS từ chối PATCH/)
  assert.match(uploadedPath, /^booking-staff-rejection\/[a-f0-9-]{36}\.png$/)
  assert.deepEqual(deletedPaths, [uploadedPath])
  assert.equal(bookingReads, 1)
})
