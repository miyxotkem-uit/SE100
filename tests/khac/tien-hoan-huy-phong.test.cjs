const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')

const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
const { JSDOM } = uiRequire('jsdom')
const { act, createElement } = uiRequire('react')
let server, CancellationPage, tinhHoanKhiHuy

before(async () => {
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({
    root: uiRoot, configFile: false, plugins: [react()], logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    define: { 'import.meta.env.VITE_SUPABASE_URL': '"http://supabase.test"', 'import.meta.env.VITE_SUPABASE_ANON_KEY': '"khoa-thu"' },
  })
  ;({ default: CancellationPage } = await server.ssrLoadModule('/pages/CancellationPage/CancellationPage.jsx'))
  ;({ tinhHoanKhiHuy } = await server.ssrLoadModule('/refund-account.js'))
})
after(async () => server?.close())

const NGAY_NHAN = '2026-12-10'
const truoc14h = (gio) => new Date(Date.parse(`${NGAY_NHAN}T14:00:00+07:00`) - gio * 3600000)

test('mốc hoàn cọc trên 1.000.000 đồng đã trả theo 14:00 ngày nhận', () => {
  const don = { status: 'da_dat', deposit_paid: 1000000, check_in: NGAY_NHAN }
  assert.equal(tinhHoanKhiHuy(don, truoc14h(72.01)).refundAmount, 1000000)
  assert.equal(tinhHoanKhiHuy(don, truoc14h(72)).refundAmount, 500000)
  assert.equal(tinhHoanKhiHuy(don, truoc14h(24)).refundAmount, 500000)
  assert.equal(tinhHoanKhiHuy(don, truoc14h(23.99)).refundAmount, 300000)
  assert.equal(tinhHoanKhiHuy(don, truoc14h(0.01)).refundAmount, 300000)
})

test('đơn chưa trả tiền không phát sinh tiền hoàn dù total_price dương', () => {
  const kq = tinhHoanKhiHuy({ status: 'cho_thanh_toan', deposit_paid: 0, total_price: 2400000, check_in: NGAY_NHAN }, truoc14h(100))
  assert.equal(kq.refundAmount, 0)
  assert.equal(kq.depositPaid, 0)
})

async function huyQuaTrang(booking) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true })
  const patches = []
  const globals = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options = {}) => {
      if (options.method === 'PATCH') {
        patches.push({ url: new URL(url), body: JSON.parse(options.body) })
        return { ok: true, json: async () => [{ id: 'b1' }] }
      }
      return { ok: true, json: async () => [booking] }
    },
  }
  const saved = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  dom.window.scrollTo = () => {}
  dom.window.HTMLElement.prototype.scrollIntoView = () => {}
  const { createRoot } = uiRequire('react-dom/client')
  const root = createRoot(dom.window.document.getElementById('root'))
  const doc = dom.window.document
  const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
  try {
    await act(async () => root.render(createElement(CancellationPage, { bookingCode: booking.booking_code })))
    await flush()
    const checkbox = doc.querySelector('.checkbox-custom')
    assert.ok(checkbox, 'trang phải hiện form xác nhận hủy')
    await act(async () => checkbox.click())
    await act(async () => doc.querySelector('.confirm-cancel-form button[type="submit"]').click())
    const textarea = doc.querySelector('.cancel-reason-form textarea')
    const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set
    await act(async () => {
      setValue.call(textarea, 'Đổi kế hoạch')
      textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
    await act(async () => doc.querySelector('.cancel-dialog-submit-btn').click())
    // Trang hẹn 120 ms để focus ô tài khoản; chờ qua mốc đó trước khi gỡ jsdom.
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 200)) })
    return patches
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
}

// Ngày nhận cách hiện tại hơn 72 giờ để luôn ở mốc hoàn 100%.
const ngayXa = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)

test('hủy đơn da_dat trên 72 giờ ghi đúng tiền hoàn, lọc theo trạng thái đã đọc', async () => {
  const patches = await huyQuaTrang({ booking_code: 'BK-DD', status: 'da_dat', deposit_paid: 1000000, total_price: 3000000, refund_amount: 0, check_in: ngayXa, check_out: ngayXa, room_id: 'nook1' })
  assert.equal(patches.length, 1)
  assert.equal(patches[0].url.searchParams.get('status'), 'eq.da_dat')
  assert.equal(patches[0].body.status, 'da_huy')
  assert.equal(patches[0].body.refund_amount, 1000000)
  assert.equal(patches[0].body.refund_status, 'cho_cap_nhat_tai_khoan')
})

test('hủy được đơn cho_thanh_toan chưa trả tiền, không phát sinh hoàn', async () => {
  const patches = await huyQuaTrang({ booking_code: 'BK-CT', status: 'cho_thanh_toan', deposit_paid: 0, total_price: 3000000, refund_amount: 0, check_in: ngayXa, check_out: ngayXa, room_id: 'nook1' })
  assert.equal(patches.length, 1)
  assert.equal(patches[0].url.searchParams.get('status'), 'eq.cho_thanh_toan')
  assert.equal(patches[0].body.refund_amount, 0)
  assert.equal(patches[0].body.refund_status, 'khong_hoan')
})

test('hủy được đơn cho_duyet_coc', async () => {
  const patches = await huyQuaTrang({ booking_code: 'BK-CD', status: 'cho_duyet_coc', deposit_paid: 900000, total_price: 3000000, refund_amount: 0, check_in: ngayXa, check_out: ngayXa, room_id: 'nook1' })
  assert.equal(patches.length, 1)
  assert.equal(patches[0].url.searchParams.get('status'), 'eq.cho_duyet_coc')
  assert.equal(patches[0].body.status, 'da_huy')
})
