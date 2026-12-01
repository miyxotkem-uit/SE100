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
    root: uiRoot, configFile: false, envDir: false, plugins: [react()], logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'http://supabase.test', VITE_SUPABASE_ANON_KEY: 'khoa-thu' }) },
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

async function huyQuaTrang(booking, kiemSauHuy) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true })
  const patches = []
  const globals = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options = {}) => {
      if (new URL(url).pathname.endsWith('/cancel_guest_booking')) {
        patches.push({ url: new URL(url), body: JSON.parse(options.body) })
        const refund = booking.status === 'da_dat' ? booking.deposit_paid : 0
        return { ok: true, json: async () => ({ status: 'da_huy', refund_amount: refund, refund_deduction: 0 }) }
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
    await act(async () => root.render(createElement(CancellationPage, { bookingCode: booking.booking_code, guestPhone: '0901234567' })))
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
    kiemSauHuy?.(doc)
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

test('#193: tra cứu đơn bằng SĐT và đối chiếu khoản hoàn trên trang hủy', async () => {
  const pendingUndo = {
    booking_code: 'BK-UNDO', status: 'da_hoan_tac', deposit_paid: '1000000', deposit_percent: 100,
    total_price: '1000000', additional_paid: '200000', refund_amount: '1200000', refund_deduction: '0',
    refund_status: 'cho_cap_nhat_tai_khoan',
  }
  const cases = [
    [pendingUndo, /Số tiền được hoàn\s*1\.200\.000 đ/, /Khấu trừ\s*0 đ/],
    [{
      ...pendingUndo, booking_code: 'BK-CANCEL', status: 'da_huy', deposit_percent: 30,
      total_price: '3000000', deposit_paid: '900000', additional_paid: null, refund_amount: '900000',
      check_in: '2026-12-10', cancelled_at: '2026-12-06T05:00:00Z',
    }, /Số tiền được hoàn\s*900\.000 đ/, /Khấu trừ\s*0 đ/],
    [{
      ...pendingUndo, booking_code: 'BK-REFUNDED', refund_status: 'da_hoan_tien',
      refund_deduction: '50000', refund_deduction_reason: 'Điều chỉnh khoản thu',
    }, /Số tiền đã hoàn\s*1\.150\.000 đ/, /Khấu trừ\s*50\.000 đ/],
  ]
  await kiemTrangHuy(cases, (doc, [booking, refund, deduction]) => {
    const summary = doc.querySelector('.cancellation-summary-card')
    const bookingCard = doc.querySelector('.cancellation-booking-card')
    assert.match(summary.textContent, refund)
    assert.match(summary.textContent, deduction)
    if (booking.status === 'da_huy') {
      assert.match(summary.textContent, /Tiền cọc đã thanh toán\s*900\.000 đ/)
      assert.match(summary.querySelector('.summary-policy-note').textContent, /14:00/)
      assert.match(bookingCard.textContent, /Tiền cọc đã thanh toán\s*900\.000 đ/)
      assert.doesNotMatch(summary.textContent, /Tiền thu thêm lúc trả phòng/)
    } else {
      for (const card of [summary, bookingCard]) {
        assert.match(card.textContent, /Tiền đã thanh toán khi đặt\s*1\.000\.000 đ/)
        assert.match(card.textContent, /Tiền thu thêm lúc trả phòng\s*200\.000 đ/)
      }
      assert.equal(summary.querySelector('.summary-policy-note'), null)
    }
    if (booking.refund_status === 'da_hoan_tien') {
      assert.match(summary.querySelector('.summary-badge').textContent, /Đã hoàn tiền/)
      assert.match(summary.textContent, /Lý do khấu trừ\s*Điều chỉnh khoản thu/)
      assert.match(doc.querySelector('.refund-timeline-section').textContent, /1\.150\.000 đ · Đã hoàn tất/)
    }
  })
})

async function kiemTrangHuy(cases, kiemGiaoDien) {
  const dom = new JSDOM('<div id="root"></div>')
  const doc = dom.window.document
  const phone = '0901234567'
  const lookups = []
  const globals = {
    window: dom.window, document: doc, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options) => {
      assert.equal(new URL(url).pathname, '/rest/v1/rpc/get_booking_for_guest')
      const lookup = JSON.parse(options.body)
      lookups.push(lookup)
      const [booking] = cases.find(([row]) => row.booking_code === lookup.p_booking_code) || []
      return { ok: true, json: async () => booking && lookup.p_guest_phone === phone ? [booking] : [] }
    },
  }
  const saved = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  const { createRoot } = uiRequire('react-dom/client')
  const root = createRoot(doc.getElementById('root'))
  try {
    for (const testCase of cases) {
      const [booking] = testCase
      await act(async () => root.render(createElement(CancellationPage, { key: booking.booking_code, bookingCode: booking.booking_code })))
      const input = doc.querySelector('input[type="tel"]')
      const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set
      await act(async () => {
        setValue.call(input, phone)
        input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
      })
      await act(async () => input.form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })))
      assert.deepEqual(lookups.at(-1), { p_booking_code: booking.booking_code, p_guest_phone: phone })

      kiemGiaoDien(doc, testCase)
    }
    assert.equal(lookups.length, cases.length)
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
}

for (const [status, deposit, code] of [
  ['da_dat', 1000000, 'BK-DD'],
  ['cho_thanh_toan', 0, 'BK-CT'],
  ['cho_duyet_coc', 900000, 'BK-CD'],
]) {
  test(`hủy đơn ${status} qua RPC và để CSDL tính tiền hoàn`, async () => {
    const calls = await huyQuaTrang({ booking_code: code, status, deposit_paid: deposit, total_price: 3000000,
      refund_amount: 0, check_in: ngayXa, check_out: ngayXa, room_id: 'nook1' })
    assert.equal(calls.length, 1)
    assert.equal(calls[0].url.pathname, '/rest/v1/rpc/cancel_guest_booking')
    assert.deepEqual(calls[0].body, { p_booking_code: code, p_guest_phone: '0901234567', p_reason: 'Đổi kế hoạch' })
  })
}

function kiemThongBaoKhongHoan(doc, heading) {
  assert.equal(doc.querySelector('.cancellation-heading').textContent, heading)
  const message = /Không có khoản hoàn cần xử lý cho đơn này\./g
  assert.equal([...doc.body.textContent.matchAll(message)].length, 1)
  assert.doesNotMatch(doc.body.textContent, /Khoản hoàn chưa được chuyển tới tài khoản hiện tại|Vui lòng cung cấp lại tài khoản/)
  assert.equal(doc.querySelector('.alert-banner'), null)
  assert.equal(doc.querySelector('#refund-bank'), null)
}

test('#200: tra lại đơn hủy hoặc hoàn tác không có khoản hoàn', async () => {
  await kiemTrangHuy([
    [{ booking_code: 'BK-200-HUY', status: 'da_huy', deposit_paid: 0, refund_amount: 0 }, 'Đơn đã kết thúc.'],
    [{ booking_code: 'BK-200-UNDO', status: 'da_hoan_tac', deposit_paid: 0, refund_amount: 0 }, 'Đơn đã được hoàn tác.'],
  ], (doc, [booking, heading]) => {
    kiemThongBaoKhongHoan(doc, heading)
    const summary = doc.querySelector('.cancellation-summary-card')
    const badge = summary.querySelector('.summary-badge')
    if (booking.status === 'da_hoan_tac') {
      assert.equal(Boolean(badge), false, 'Đơn hoàn tác 0 đồng không hiện nhãn Không hoàn cọc')
    } else {
      assert.match(badge.textContent, /Không hoàn cọc/)
    }
  })
})

test('#200: RPC xác nhận hủy và trả khoản hoàn 0 đồng', async () => {
  const calls = await huyQuaTrang({
    booking_code: 'BK-200-CONFIRM', status: 'cho_thanh_toan', deposit_paid: 0, total_price: 3000000,
    check_in: ngayXa, check_out: ngayXa, room_id: 'nook1',
  }, (doc) => kiemThongBaoKhongHoan(doc, 'Đơn đã kết thúc.'))
  assert.equal(calls.length, 1)
})

test('#200: giữ banner và form đúng ở các trạng thái có khoản hoàn', async () => {
  const booking = { status: 'da_huy', deposit_paid: 900000, refund_amount: 900000 }
  await kiemTrangHuy([
    [{ ...booking, booking_code: 'BK-200-WAIT' }, 'Khoản hoàn chưa được chuyển tới tài khoản hiện tại.', true],
    [{ ...booking, booking_code: 'BK-200-ACCOUNT', refund_status: 'da_tiep_nhan_tai_khoan' }, 'Đã tiếp nhận thông tin tài khoản nhận hoàn mới.', false],
    [{ ...booking, booking_code: 'BK-200-PAID', refund_status: 'da_hoan_tien' }, 'Khoản hoàn cọc đã được chuyển thành công.', false],
  ], (doc, [, title, showForm]) => {
    assert.equal(doc.querySelector('.alert-title')?.textContent, title)
    assert.equal(Boolean(doc.querySelector('#refund-bank')), showForm)
  })
})
