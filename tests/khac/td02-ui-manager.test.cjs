const { before, after, beforeEach, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')
const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
let server, repository, createManagerOperations, BookingPage
const keys = ['fetch', 'localStorage', 'sessionStorage', 'window']
const saved = new Map(keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
const local = new Map()
const session = new Map()
const storage = (map) => ({ getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: (key) => map.delete(key) })
const response = (body) => ({ ok: true, status: 200, json: async () => body })

before(async () => {
  for (const [key, value] of Object.entries({ localStorage: storage(local), sessionStorage: storage(session), window: { dispatchEvent() {} } })) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({
    root: uiRoot, configFile: false, envDir: false, plugins: [react()], logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://td02.example.test', VITE_SUPABASE_ANON_KEY: 'public-test-key' }) },
  })
  repository = await server.ssrLoadModule('/manager-repository.js')
  ;({ createManagerOperations } = await server.ssrLoadModule('/manager-operations.js'))
  ;({ default: BookingPage } = await server.ssrLoadModule('/pages/BookingPage.jsx'))
})

beforeEach(() => {
  local.clear()
  session.clear()
  local.set('knock_manager_session', JSON.stringify({ access_token: 'mock-manager-token', expires_at: Date.now() + 3600000, user: { app_metadata: { role: 'manager' } } }))
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: () => assert.fail('fetch phải được giả lập trong test; không gọi CSDL thật') })
})

after(async () => {
  await server?.close()
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete globalThis[key]
  }
})

test('TD02 UI: cấp mã dùng đúng RPC p_guest_phone và p_reason của ph3', async () => {
  const calls = []
  globalThis.fetch = async (url, options) => {
    assert.ok(url.startsWith('https://td02.example.test/'))
    calls.push(url)
    if (url.endsWith('/auth/v1/user')) return response({ app_metadata: { role: 'manager' } })
    assert.equal(url, 'https://td02.example.test/rest/v1/rpc/issue_booking_override')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Authorization, 'Bearer mock-manager-token')
    assert.deepEqual(JSON.parse(options.body), { p_guest_phone: '0901234567', p_reason: 'Cần thêm phòng' })
    return response([{ code: '123e4567-e89b-42d3-a456-426614174000' }])
  }
  const result = await repository.issueBookingOverride('0901234567', 'Cần thêm phòng')
  assert.equal(calls.length, 2)
  assert.equal(result[0].code, '123e4567-e89b-42d3-a456-426614174000')
})

test('TD02 UI: tài khoản không có vai trò quản lý không gọi RPC', async () => {
  local.set('knock_manager_session', JSON.stringify({ access_token: 'mock-staff-token', expires_at: Date.now() + 3600000, user: { app_metadata: { role: 'staff' } } }))
  await assert.rejects(repository.issueBookingOverride('0901234567', 'Cần thêm phòng'), /Phiên quản lý đã hết hạn/)
})

test('TD02 UI: vai trò lưu cục bộ không thay xác minh vai trò phía API', async () => {
  globalThis.fetch = async (url) => {
    assert.equal(url, 'https://td02.example.test/auth/v1/user')
    return response({ app_metadata: { role: 'staff' } })
  }
  await assert.rejects(repository.issueBookingOverride('0901234567', 'Cần thêm phòng'), /Phiên quản lý đã hết hạn/)
})

test('TD02 UI: operations chuẩn hóa số điện thoại và lý do, không tự giới hạn 250 ký tự', async () => {
  const calls = []
  const operations = createManagerOperations({ async issueBookingOverride(...args) { calls.push(args); return [{ code: 'mock-code' }] } })
  await operations.issueOverride(' 090 123 4567 ', ' Cần thêm phòng ')
  assert.deepEqual(calls[0], ['0901234567', 'Cần thêm phòng'])
  const longReason = 'L'.repeat(251)
  await operations.issueOverride('01234567890', longReason)
  assert.deepEqual(calls[1], ['01234567890', longReason])
  for (const [phone, reason] of [['123', 'Lý do'], ['0901234567', ' ']]) {
    await assert.rejects(operations.issueOverride(phone, reason), RangeError)
  }
  assert.equal(calls.length, 2)
})

test('TD02 UI: không báo cấp mã thành công khi repository từ chối', async () => {
  const operations = createManagerOperations({ async issueBookingOverride() { throw new Error('RPC từ chối') } })
  await assert.rejects(operations.issueOverride('0901234567', 'Lý do'), /RPC từ chối/)
})

test('TD02 UI: form có số điện thoại tối đa 11 ký tự và mã duyệt tùy chọn', () => {
  const { createElement } = uiRequire('react')
  const { renderToStaticMarkup } = uiRequire('react-dom/server')
  const html = renderToStaticMarkup(createElement(BookingPage, { rooms: [{ id: 'test-room', name: 'Phòng mẫu', price: 1000000, max_guests: 2, standard_guests: 2 }], search: { adults: 1, children: 0, nights: 1 }, initialGuest: { phone: '01234567890' } }))
  assert.match(html, /type="tel"[^>]*maxLength="11"/i)
  assert.match(html, /Mã duyệt vượt hạn mức/)
  assert.match(html, /value="01234567890"/)
})
