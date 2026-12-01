const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')
const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
const { JSDOM } = uiRequire('jsdom')
const { act, createElement } = uiRequire('react')
const NOW = Date.parse('2026-10-24T03:00:00Z')
const NativeDate = Date
const CODE = '123e4567-e89b-42d3-a456-426614174000'
const ROOM = { id: 'nook-test', name: 'Phòng kiểm thử', price: 1000000, standard_guests: 2, max_guests: 4, photos: [], amenities: [], is_active: true, fetched_at: new NativeDate(NOW - 10 * 60000).toISOString() }
let server, App, ManagerPortal, getRoomFreshness
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })
const savedBooking = (body = {}) => ({ ...body, id: 'booking-test', booking_code: 'DB-TD02-001', created_at: new NativeDate(NOW).toISOString(), admin_override_code: null })
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done }); return { promise, resolve } }

before(async () => {
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({ root: uiRoot, configFile: false, envDir: false, plugins: [react()], logLevel: 'error', server: { middlewareMode: true, hmr: false }, define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://td02.example.test', VITE_SUPABASE_ANON_KEY: 'public-test-key' }) } })
  ;({ default: App } = await server.ssrLoadModule('/App.jsx'))
  ;({ getRoomFreshness } = await server.ssrLoadModule('/components/RoomReplicaNotice.jsx'))
  ;({ default: ManagerPortal } = await server.ssrLoadModule('/pages/ManagerPortal.jsx'))
})
after(async () => server?.close())

async function withPage({ room = ROOM, roomRows = [room], controlClock = false, manager = false, role = 'manager', preview = false, hash = '', staffSession, now = NOW, readBookings = () => [], lookupBooking, write = () => assert.fail('unexpected write') } = {}, check) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' + hash, pretendToBeVisual: true })
  const { window } = dom
  const writes = []
  class PageDate extends NativeDate { constructor(...args) { super(...(args.length ? args : [now])) } static now() { return now } }
  const globals = { window, document: window.document, navigator: window.navigator, localStorage: window.localStorage, sessionStorage: window.sessionStorage, Date: PageDate, IS_REACT_ACT_ENVIRONMENT: true, IntersectionObserver: class { observe() {} disconnect() {} }, fetch: async (url, options = {}) => {
    const parsed = new URL(url)
    const method = options.method || 'GET'
    // Luồng đánh giá trên main đọc qua POST RPC; đây không phải ghi đơn/mã duyệt.
    if (parsed.pathname === '/rest/v1/rpc/review_list') {
      assert.equal(method, 'POST')
      return response({ items: [], total: 0, summary: { count: 0, average: 0 } })
    }
    if (parsed.pathname === '/rest/v1/rpc/review_context') {
      assert.equal(method, 'POST')
      const { p_booking_code, p_token } = JSON.parse(options.body)
      assert.equal(p_token, 'invitation-test')
      return response({ booking: { bookingCode: p_booking_code, status: 'da_hoan_tac', undoneAt: '2026-11-28T02:00:00Z' }, review: null })
    }
    if (parsed.pathname.startsWith('/storage/v1/object/') && method === 'POST') return response({})
    if (parsed.pathname === '/rest/v1/rpc/get_rooms_availability') return response(roomRows.map((room) => ({ ...room, busy_ranges: [] })))
    if (parsed.pathname.startsWith('/rest/v1/rpc/')) {
      assert.equal(method, 'POST')
      const rpc = parsed.pathname.split('/').at(-1)
      const raw = JSON.parse(options.body)
      const body = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.replace(/^p_/, ''), value]))
      if (rpc === 'get_booking_for_guest' || rpc === 'get_guest_booking_attempt') {
        assert.match(body.guest_phone, /^0[0-9]{9,10}$/)
        if (rpc === 'get_booking_for_guest' && lookupBooking) return lookupBooking(raw)
        const fixtureQuery = new URLSearchParams({ booking_code: 'eq.' + body.booking_code,
          select: writes.at(-1)?.rpc === 'cancel_guest_booking' ? 'booking_code,status' : '*' })
        const rows = readBookings({ searchParams: fixtureQuery })
        if (rpc === 'get_booking_for_guest') return response(rows)
        const row = rows.find((booking) => !booking.guest_phone || booking.guest_phone === body.guest_phone)
        if (!row) return response(null)
        const { guest_phone: _, ...safe } = row
        return response(safe)
      }
      const statuses = { create_booking_hold: 'cho_thanh_toan', update_guest_booking_hold: 'cho_thanh_toan',
        submit_guest_booking_receipt: 'cho_duyet_coc', cancel_guest_booking: 'da_huy' }
      if (statuses[rpc]) body.status = statuses[rpc]
      if (rpc === 'create_booking_hold') {
        body.room_ids = body.rooms.map((room) => room.roomId)
        body.room_id = body.room_ids[0]
      }
      const call = { url: parsed, method, rpc, body, raw }
      writes.push(call)
      const result = await write(call)
      if (rpc === 'issue_booking_override' || rpc === 'create_booking_hold') return result
      const rows = await result.json()
      return response(Array.isArray(rows) ? rows[0] ?? null : rows, result.status)
    }
    if (method !== 'GET') assert.fail('guest write outside RPC: ' + parsed.pathname)
    if (parsed.pathname === '/auth/v1/user') return response({ app_metadata: { role } })
    if (parsed.pathname === '/rest/v1/rooms') return response(roomRows)
    if (parsed.pathname === '/rest/v1/bookings') return response(readBookings(parsed))
    assert.fail(`unexpected mocked request: ${parsed.pathname}`)
  } }
  const saved = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  window.Date = PageDate
  window.scrollTo = () => {}
  window.HTMLElement.prototype.scrollIntoView = () => {}
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} })
  const delayedSearch = []
  const originalTimeout = window.setTimeout.bind(window)
  const clockTimers = new Map()
  const originalClearTimeout = window.clearTimeout.bind(window)
  let nextTimer = -2
  window.setTimeout = (callback, ms, ...args) => {
    if (ms === 650) return (delayedSearch.push(() => callback(...args)), -1)
    if (!controlClock) return originalTimeout(callback, ms, ...args)
    const id = nextTimer--
    clockTimers.set(id, { at: now + ms, run: () => callback(...args) })
    return id
  }
  window.clearTimeout = (id) => {
    if (!clockTimers.delete(id)) originalClearTimeout(id)
  }
  async function advance(ms) {
    now += ms
    await act(async () => {
      for (const [id, timer] of clockTimers) {
        if (timer.at <= now) { clockTimers.delete(id); timer.run() }
      }
    })
  }
  if (staffSession) window.localStorage.setItem('knock_staff_session', JSON.stringify(staffSession))
  if (manager) window.localStorage.setItem('knock_manager_session', JSON.stringify({ access_token: 'mock-session-token', expires_at: now + 3600000, user: { app_metadata: { role } } }))
  const { createRoot } = uiRequire('react-dom/client')
  const container = window.document.getElementById('root')
  let root = createRoot(container)
  const element = manager ? createElement(ManagerPortal, { user: { app_metadata: { role } }, preview }) : createElement(App)
  const click = async (node) => { assert.ok(node, 'expected clickable element'); await act(async () => node.click()) }
  const submit = async (form, times = 1) => { assert.ok(form); await act(async () => { for (let i = 0; i < times; i++) form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })) }) }
  const fill = async (node, value) => {
    assert.ok(node, 'expected editable element')
    const prototype = node.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
    await act(async () => {
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(node, value)
      node.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
  }
  const fillBatch = async (entries) => {
    await act(async () => {
      for (const [node, value] of entries) {
        assert.ok(node, 'expected autofill field')
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(node, value)
        node.dispatchEvent(new window.Event('input', { bubbles: true }))
      }
    })
  }
  const button = (text, scope = window.document) => [...scope.querySelectorAll('button')].find((node) => node.textContent.includes(text))
  const field = (text) => [...window.document.querySelectorAll('.checkout-page label')].find((node) => node.textContent.startsWith(text))?.querySelector('input')
  async function openResults() {
    await openSearch()
    await searchRooms()
    assert.ok(window.document.querySelector('.room-results-page') || window.document.querySelector('.selection-summary'))
  }
  async function openBooking(overrideCode = '') {
    await openResults()
    await click(window.document.querySelector('.selection-summary button'))
    await click(button('Tiếp tục nhập thông tin', window.document.querySelector('[role="dialog"]')))
    await fill(field('Họ và tên'), 'KH-UI-TD02')
    await fill(field('Số điện thoại'), '0901234567')
    await fill(field('Email'), 'guest@example.test')
    if (overrideCode) await fill(field('Mã duyệt'), overrideCode)
    await click(window.document.querySelector('.policy-check input'))
    return window.document.querySelector('.checkout-page form')
  }
  async function openSearch() {
    await click(button('Tìm phòng', window.document.querySelector('.landing-header')))
  }
  async function searchRooms() {
    await submit(window.document.querySelector('.search-page form'))
    await act(async () => delayedSearch.splice(0).forEach((callback) => callback()))
  }
  async function openOverride() {
    await click(button('Duyệt vượt hạn mức'))
    await fill(window.document.querySelector('.override-form input'), '0901234567')
    await fill(window.document.querySelector('.override-form textarea'), 'Cần thêm một phòng')
    return window.document.querySelector('.override-form')
  }
  try {
    await act(async () => root.render(element))
    await check({ document: window.document, window, writes, field, button, click, submit, fill, fillBatch, openSearch, searchRooms, openBooking, openResults, openOverride, advance, remount: async (navigationType) => {
      if (navigationType) {
        window.performance.getEntriesByType = (type) => type === 'navigation' ? [{ type: navigationType }] : []
      }
      await act(async () => root.unmount())
      root = createRoot(container)
      await act(async () => root.render(element))
    } })
  } finally {
    await act(async () => root.unmount())
    window.close()
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
}

test('#126: tìm ngay với ngày mặc định và giữ khoảng ngày hợp lệ khi đổi ngày nhận', async () => {
  const now = new NativeDate(2026, 11, 30, 12).getTime()
  const room = { ...ROOM, fetched_at: new NativeDate(now).toISOString() }
  await withPage({ now, room }, async ({ document, click, openSearch, searchRooms }) => {
    function expectRange(checkIn, checkOut, nights) {
      assert.equal(document.querySelector('#check-in').value, checkIn)
      assert.equal(document.querySelector('#check-out').value, checkOut)
      assert.match(document.querySelector('.search-summary').textContent, new RegExp(` · ${nights} đêm$`))
    }

    async function chooseDate(field, year, month, day) {
      await click(document.querySelector(`#${field}`))
      const label = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full' })
        .format(new Date(year, month, day))
      await click(document.querySelector(`[role="dialog"] button[aria-label="${label}"]`))
    }

    await openSearch()
    expectRange('30/12/2026', '31/12/2026', 1)
    await searchRooms()
    assert.ok(document.querySelector('.compact-search'))

    await chooseDate('check-in', 2026, 11, 31)
    expectRange('31/12/2026', '01/01/2027', 1)
    await chooseDate('check-out', 2027, 0, 4)
    await chooseDate('check-in', 2027, 0, 2)
    expectRange('02/01/2027', '04/01/2027', 2)
    await chooseDate('check-in', 2027, 0, 5)
    expectRange('05/01/2027', '06/01/2027', 1)
  })
})

test('#126: quay lại kết quả sau nửa đêm yêu cầu tìm lại với khoảng ngày hợp lệ', async () => {
  const now = new NativeDate(2026, 11, 30, 23, 50).getTime()
  const room = { ...ROOM, fetched_at: new NativeDate(now).toISOString() }
  await withPage({ now, room }, async ({ document, window, click, openSearch, searchRooms, advance }) => {
    await openSearch()
    await searchRooms()
    assert.ok(document.querySelector('.compact-search'))
    await click(document.querySelector('.main-nav a[href="#policy"]'))

    await advance(new NativeDate(2026, 11, 31, 0, 10).getTime() - now)
    await act(async () => {
      const restored = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
      window.history.back()
      await restored
    })

    assert.equal(document.querySelector('.compact-search'), null)
    assert.match(document.querySelector('.search-error').textContent, /Vui lòng tìm phòng lại/)
    assert.equal(document.querySelector('#check-in').value, '31/12/2026')
    assert.equal(document.querySelector('#check-out').value, '01/01/2027')
    await searchRooms()
    assert.ok(document.querySelector('.compact-search'))
    assert.equal(document.querySelector('.search-error'), null)
    assert.equal(document.querySelector('#check-in').value, '31/12/2026')
    assert.equal(document.querySelector('#check-out').value, '01/01/2027')
  })
})

test('#98: nhập liên tiếp tên, SĐT, email giữ đủ dữ liệu khi quay lại form và gửi đơn', async () => {
  await withPage({ write: ({ body }) => response([savedBooking(body)]) }, async ({ document, window, writes, field, fillBatch, button, click, openBooking, submit }) => {
    await openBooking()
    await fillBatch([[field('Họ và tên'), 'KH-AUTOFILL'], [field('Số điện thoại'), '0907654321'], [field('Email'), 'autofill@example.test']])
    const assertContact = () => {
      assert.equal(field('Họ và tên').value, 'KH-AUTOFILL')
      assert.equal(field('Số điện thoại').value, '0907654321')
      assert.equal(field('Email').value, 'autofill@example.test')
    }
    assertContact()
    await click(button('Trở lại chọn phòng'))
    await act(async () => {
      const navigated = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
      button('Trở lại chọn phòng', document.querySelector('[role="dialog"]')).click()
      await navigated
    })
    await click(document.querySelector('.selection-summary button'))
    await click(button('Tiếp tục nhập thông tin', document.querySelector('[role="dialog"]')))
    assertContact()
    await click(document.querySelector('.policy-check input'))
    await submit(document.querySelector('.checkout-page form'))
    assert.equal(writes.length, 1)
    assert.equal(writes[0].body.guest_name, 'KH-AUTOFILL')
    assert.equal(writes[0].body.guest_phone, '0907654321')
    assert.equal(writes[0].body.guest_email, 'autofill@example.test')
  })
})

test('#98 AC1: một POST, chờ DB xác nhận và hiển thị mã đơn DB trả về', async () => {
  const pending = deferred()
  await withPage({ write: () => pending.promise }, async ({ document, writes, openBooking, submit }) => {
    const form = await openBooking()
    await submit(form, 2)
    assert.equal(writes.length, 1)
    assert.equal(writes[0].method, 'POST')
    assert.equal(writes[0].body.admin_override_code, null)
    assert.ok(document.querySelector('.checkout-page'))
    assert.equal(document.querySelector('.payment-page'), null)
    await act(async () => pending.resolve(response([savedBooking(writes[0].body)])))
    assert.ok(document.querySelector('.payment-page'))
    assert.match(document.querySelector('.payment-page').textContent, /DB-TD02-001/)
  })
})

test('#98 AC2: lỗi 3 đơn giữ form, không chuyển màn thanh toán hoặc báo thành công', async () => {
  await withPage({ write: () => response({ message: 'TD02_LIMIT_3: Tối đa 3 đơn đang mở' }, 400) }, async ({ document, writes, field, openBooking, submit }) => {
    await submit(await openBooking())
    assert.equal(writes.length, 1)
    assert.ok(document.querySelector('.checkout-page'))
    assert.equal(document.querySelector('.payment-page'), null)
    assert.match(document.querySelector('[role="alert"]').textContent, /tối đa 3 đơn/)
    assert.equal(field('Họ và tên').value, 'KH-UI-TD02')
    assert.equal(field('Số điện thoại').value, '0901234567')
  })
})

test('#98 AC3: mã được trim và gửi cùng SĐT; chưa xác nhận thì chưa chuyển màn', async () => {
  const pending = deferred()
  await withPage({ write: () => pending.promise }, async ({ document, writes, openBooking, submit }) => {
    await submit(await openBooking(`  ${CODE}  `))
    assert.equal(writes[0].body.admin_override_code, CODE)
    assert.equal(writes[0].body.guest_phone, '0901234567')
    assert.equal(document.querySelector('.payment-page'), null)
    await act(async () => pending.resolve(response([savedBooking(writes[0].body)])))
    assert.ok(document.querySelector('.payment-page'))
  })
})

for (const reason of ['Mã sai', 'Mã đã dùng', 'Sai số điện thoại']) {
  test(`#98 AC4: ${reason} giữ nguyên thông tin và mã trên form`, async () => {
    await withPage({ write: () => response({ message: `TD02_INVALID_CODE: ${reason}` }, 400) }, async ({ document, writes, field, openBooking, submit }) => {
      await submit(await openBooking(` ${CODE} `))
      assert.equal(writes.length, 1)
      assert.ok(document.querySelector('.checkout-page'))
      assert.equal(document.querySelector('.payment-page'), null)
      assert.match(document.querySelector('[role="alert"]').textContent, /Mã duyệt vượt hạn mức/)
      assert.equal(field('Họ và tên').value, 'KH-UI-TD02')
      assert.equal(field('Email').value, 'guest@example.test')
      assert.equal(field('Mã duyệt').value, ` ${CODE} `)
    })
  })
}

test('#98: mã UUID sai định dạng được báo trên form mà không POST', async () => {
  await withPage({}, async ({ document, writes, openBooking, submit }) => {
    await submit(await openBooking('ma-sai'))
    assert.equal(writes.length, 0)
    assert.match(document.querySelector('.checkout-page').textContent, /Mã duyệt không đúng định dạng/)
  })
})

test('#98: phản hồi thiếu thông tin đơn không chuyển sang thanh toán', async () => {
  await withPage({ write: () => response([{ id: 'booking-test' }]) }, async ({ document, openBooking, submit }) => {
    await submit(await openBooking())
    assert.ok(document.querySelector('.checkout-page'))
    assert.equal(document.querySelector('.payment-page'), null)
    assert.match(document.querySelector('[role="alert"]').textContent, /chưa đầy đủ/)
  })
})

test('#98 AC5: quản lý chỉ cấp một mã; remount không hiện lại mã cũ', async () => {
  const pending = deferred()
  await withPage({ manager: true, write: () => pending.promise }, async ({ document, writes, openOverride, submit, remount, click, button }) => {
    await submit(await openOverride(), 2)
    assert.equal(writes.length, 1)
    assert.equal(writes[0].url.pathname, '/rest/v1/rpc/issue_booking_override')
    assert.deepEqual(writes[0].raw, { p_guest_phone: '0901234567', p_reason: 'Cần thêm một phòng' })
    await act(async () => pending.resolve(response([{ code: CODE }])))
    assert.equal(document.querySelectorAll('.override-result strong').length, 1)
    assert.equal(document.querySelector('.override-result strong').textContent, CODE)
    await remount()
    await click(button('Duyệt vượt hạn mức'))
    assert.equal(document.querySelector('.override-result'), null)
    assert.equal(writes.length, 1)
  })
})

test('#98: RPC không trả trường code thì UI báo lỗi, không hiển thị mã thay thế', async () => {
  await withPage({ manager: true, write: () => response([{ override_code: CODE }]) }, async ({ document, openOverride, submit }) => {
    await submit(await openOverride())
    assert.match(document.querySelector('[role="alert"]').textContent, /không trả về trường mã duyệt/)
    assert.equal(document.querySelector('.override-result'), null)
  })
})

for (const options of [{ manager: true, preview: true }, { manager: true, role: 'staff' }]) {
  test(`#98 AC6: ${options.preview ? 'manager-preview' : 'không phải manager'} không ghi và báo không có quyền`, async () => {
    await withPage(options, async ({ document, writes, openOverride, submit }) => {
      await submit(await openOverride())
      assert.equal(writes.length, 0)
      assert.match(document.querySelector('[role="alert"]').textContent, /không có quyền/i)
    })
  })
}

test('#133: phòng tải quá 1 giờ thì App không gửi POST đơn và báo dữ liệu cũ', async () => {
  const room = { ...ROOM, fetched_at: new NativeDate(NOW - 61 * 60000).toISOString() }
  await withPage({ room }, async ({ document, writes, openBooking, submit }) => {
    await submit(await openBooking())
    assert.equal(writes.length, 0)
    assert.match(document.body.textContent, /đã cũ hơn 1 giờ/)
    assert.ok(document.querySelector('.checkout-page form'))
  })
})


test('#130: giữ chỗ khóa số điện thoại và chuyển về cọc 30% xóa quyền lợi', async () => {
  await withPage({ write: ({ body }) => response([savedBooking(body)]) }, async ({ document, window, writes, button, click, openBooking, submit }) => {
    await submit(await openBooking())
    assert.equal(writes[0].method, 'POST')
    await click(button('100%'))
    const options = () => [...document.querySelectorAll('input[name="booking-benefit"]')]
    assert.equal(options().length, 2)
    await click(options()[0])
    assert.equal(options()[0].checked, true)
    await click(options()[1])
    assert.equal(options()[0].checked, false)
    assert.equal(options()[1].checked, true)
    await click(button('30%'))
    assert.equal(options().length, 0)
    await click(button('100%'))
    assert.equal(options().some((option) => option.checked), false)
    const back = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
    await click(button('Trở lại thông tin'))
    await act(async () => back)
    const phone = document.querySelector('.checkout-page input[type="tel"]')
    assert.equal(phone.readOnly, true)
    assert.equal(phone.value, writes[0].body.guest_phone)
    await click(document.querySelector('.policy-check input'))
    await submit(document.querySelector('.checkout-page form'))
    assert.equal(writes[1].method, 'POST')
    assert.equal(writes[1].raw.p_guest_phone, writes[0].body.guest_phone)
    assert.equal(Object.hasOwn(writes[1].body, 'admin_override_code'), false)
  })
})

for (const lostResponse of [false, true]) {
  test(`#189: giữ nguyên phân bổ combo đã tính giá (mất phản hồi: ${lostResponse})`, async () => {
    const secondRoom = { ...ROOM, id: 'room-b', name: 'Phòng B' }
    const heldAllocation = lostResponse ? [3, 1] : [2, 2]
    const editedAllocation = lostResponse ? [2, 2] : [3, 1]
    let stored
    await withPage({
      roomRows: [ROOM, secondRoom],
      readBookings: () => stored ? [stored] : [],
      write: ({ rpc, body }) => {
        if (rpc === 'create_booking_hold') {
          stored = { ...savedBooking(body), booking_code: body.booking_code,
            total_price: lostResponse ? 2100000 : 2000000 }
          if (lostResponse) throw new Error('Mất phản hồi sau khi lưu')
        }
        return response([stored])
      },
    }, async ({ document, window, writes, button, click, field, fill, openSearch, searchRooms, submit }) => {
      await openSearch()
      const increase = document.querySelector('button[aria-label="Tăng người lớn"]')
      const initialAdults = Number(increase.previousElementSibling.textContent)
      for (let adults = initialAdults; adults < 4; adults++) await click(increase)
      await searchRooms()
      for (const input of document.querySelectorAll('.room-card input[type="checkbox"]')) {
        if (!input.checked) await click(input)
      }
      await click(document.querySelector('.selection-summary button'))
      await click(button('Tiếp tục nhập thông tin', document.querySelector('[role="dialog"]')))
      await fill(field('Họ và tên'), 'Khách thử')
      await fill(field('Số điện thoại'), '0901234567')
      await fill(field('Email'), 'guest@example.test')
      async function setAllocation(counts) {
        const rooms = [...document.querySelectorAll('.room-guest-row')]
        assert.equal(rooms.length, counts.length)
        for (const [index, room] of rooms.entries()) {
          await fill(room.querySelector('input[type="number"]'), counts[index])
        }
      }
      const submitBooking = () => submit(document.querySelector('.checkout-page form'))
      await setAllocation(heldAllocation)
      await click(document.querySelector('.policy-check input'))
      await submitBooking()
      assert.deepEqual(writes[0].raw.p_rooms.map((room) => room.soNguoiLon), heldAllocation)
      if (!lostResponse) {
        assert.ok(document.querySelector('.payment-page'))
        const back = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
        await click(button('Trở lại thông tin'))
        await act(async () => back)
        await click(document.querySelector('.policy-check input'))
      }
      await setAllocation(editedAllocation)
      await submitBooking()
      assert.match(document.querySelector('.search-error').textContent, /Phân bổ khách.*hủy lượt giữ chỗ/)
      assert.equal(writes.length, 1)
      assert.ok(document.querySelector('.checkout-page'))
      assert.ok(!document.querySelector('.payment-page'))

      await setAllocation(heldAllocation)
      await submitBooking()
      assert.equal(writes[1].rpc, 'update_guest_booking_hold')
      assert.ok(document.querySelector('.payment-page'))
    })
  })
}

for (const [method, percent, choice, expected] of [
  ['bank', 100, 0, 'nhan_som'],
  ['bank', 100, 1, 'tra_muon'],
  ['bank', 30, null, null],
]) {
  test(`#130: ${method} ${percent}% gửi benefit ${expected}`, async () => {
    await withPage({ write: ({ body }) => response([savedBooking(body)]) }, async ({ document, window, writes, button, click, openBooking, submit }) => {
      await submit(await openBooking())
      await click(button('100%'))
      const form = document.querySelector('.booking-form-column')
      assert.equal(document.querySelector('input[value="vnpay"]'), null)
      await submit(form)
      assert.equal(writes.length, 1)
      await click(document.querySelectorAll('input[name="booking-benefit"]')[choice ?? 0])
      if (percent === 30) await click(button('30%'))
      if (method === 'bank') {
        await click(document.querySelector('input[value="bank"]'))
        const fileInput = document.querySelector('input[type="file"]')
        Object.defineProperty(fileInput, 'files', { value: [new window.File(['mock'], 'receipt.png', { type: 'image/png' })] })
        await act(async () => fileInput.dispatchEvent(new window.Event('change', { bubbles: true })))
      }
      await submit(form)
      assert.equal(writes.length, 2)
      assert.equal(writes[1].method, 'POST')
      assert.equal(writes[1].rpc, 'submit_guest_booking_receipt')
      assert.equal(writes[1].raw.p_deposit_percent, percent)
      assert.equal(writes[1].body.benefit, expected)
    })
  })
}

for (const mode of ['same', 'different', 'expired', 'closed', 'missing']) {
  test(`#130: khôi phục phản hồi POST bị mất (${mode})`, async () => {
    let previous
    const createdAt = NOW - (mode === 'expired' ? 15 : 4) * 60_000
    await withPage({
      readBookings: (url) => previous && mode !== 'missing'
        && url.searchParams.get('booking_code') === `eq.${previous.booking_code}` ? [previous] : [],
      write: ({ body, rpc }) => {
        if (!previous) {
          previous = { ...savedBooking(body), booking_code: body.booking_code,
            status: mode === 'closed' ? 'da_huy' : body.status,
            created_at: new NativeDate(createdAt).toISOString() }
          throw new Error('Mất phản hồi POST')
        }
        return response([{ ...previous, ...body, status: body.status,
          booking_code: rpc === 'update_guest_booking_hold' ? previous.booking_code : body.booking_code }])
      },
    }, async ({ document, writes, fill, openBooking, submit }) => {
      const form = await openBooking()
      await submit(form)
      assert.match(document.body.textContent, /Mất phản hồi POST/)
      if (mode === 'different') await fill(form.querySelector('input[type="tel"]'), '0912345678')
      await submit(form)
      if (mode === 'different') {
        assert.equal(writes.length, 1)
        assert.match(document.querySelector('[role="alert"]').textContent, /đã được khóa/)
        const phone = form.querySelector('input[type="tel"]')
        assert.equal(phone.readOnly, true)
        assert.equal(phone.value, previous.guest_phone)
        await submit(form)
      }
      if (mode === 'expired' || mode === 'closed') {
        assert.equal(writes.length, 1)
        assert.match(document.querySelector('[role="alert"]').textContent, /đã kết thúc/)
        await fill(form.querySelector('input[type="tel"]'), '0912345678')
        await submit(form)
        assert.equal(writes[1].method, 'POST')
        assert.notEqual(writes[1].body.booking_code, previous.booking_code)
        assert.equal(writes[1].body.guest_phone, '0912345678')
      } else if (mode === 'missing') {
        assert.equal(writes[1].method, 'POST')
        assert.equal(writes[1].body.booking_code, previous.booking_code)
      } else {
        assert.equal(writes[1].method, 'POST')
        assert.equal(writes[1].raw.p_booking_code, previous.booking_code)
        assert.equal(writes[1].raw.p_guest_phone, writes[0].body.guest_phone)
        assert.equal(Object.hasOwn(writes[1].body, 'created_at'), false)
        assert.equal(Object.hasOwn(writes[1].body, 'admin_override_code'), false)
        assert.match(document.body.textContent, /11:00/)
      }
    })
  })
}

for (const outcome of ['success', 'conflict', 'http-error', 'declined']) {
  test(`#130: hủy lượt giữ để đổi số (${outcome})`, async () => {
    await withPage({
      write: ({ body }) => {
        if (body.status !== 'da_huy') return response([savedBooking(body)])
        if (outcome === 'conflict') return response([])
        if (outcome === 'http-error') return response({}, 403)
        return response([{ booking_code: 'DB-TD02-001', status: 'da_huy' }])
      },
    }, async ({ document, window, writes, button, click, fill, openBooking, submit }) => {
      await submit(await openBooking())
      const back = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
      await click(button('Trở lại thông tin'))
      await act(async () => back)
      window.confirm = () => outcome !== 'declined'
      const getPhone = () => document.querySelector('.checkout-page input[type="tel"]')
      assert.equal(getPhone().readOnly, true)
      await click(button('Hủy lượt giữ chỗ'))
      if (outcome === 'declined') {
        assert.equal(writes.length, 1)
        assert.equal(getPhone().readOnly, true)
        return
      }
      const cancel = writes[1]
      assert.equal(cancel.method, 'POST')
      assert.equal(cancel.rpc, 'cancel_guest_booking')
      assert.equal(cancel.raw.p_booking_code, 'DB-TD02-001')
      assert.equal(cancel.raw.p_guest_phone, '0901234567')
      assert.equal(cancel.raw.p_hold_only, true)
      assert.equal(Object.hasOwn(cancel.raw, 'refund_amount'), false)
      if (outcome !== 'success') {
        assert.equal(getPhone().readOnly, true)
        assert.match(document.querySelector('[role="alert"]').textContent, /đã thay đổi|Không hủy được/)
        return
      }
      assert.equal(getPhone().readOnly, false)
      assert.equal(getPhone().value, '')
      await fill(getPhone(), '0912345678')
      await click(document.querySelector('.policy-check input'))
      await submit(document.querySelector('.checkout-page form'))
      assert.equal(writes[2].method, 'POST')
      assert.notEqual(writes[2].body.booking_code, writes[0].body.booking_code)
      assert.equal(writes[2].body.guest_phone, '0912345678')
    })
  })
}

for (const delayLookup of [false, true]) {
  test(`#130: xác minh hủy đã ghi nhưng mất phản hồi (đọc lại trễ: ${delayLookup})`, async () => {
    let cancelled = false
    let reads = 0
    let patches = 0
    await withPage({
      readBookings: (url) => {
        if (url.searchParams.get('select') !== 'booking_code,status') return []
        assert.equal(url.searchParams.get('booking_code'), 'eq.DB-TD02-001')
        if (++reads === 1 && delayLookup) throw new Error('Mất kết nối khi đọc lại')
        return cancelled ? [{ booking_code: 'DB-TD02-001', status: 'da_huy' }] : []
      },
      write: ({ body }) => {
        if (body.status !== 'da_huy') return response([savedBooking(body)])
        if (++patches > 1) return response([])
        cancelled = true
        throw new Error('Mất phản hồi sau khi hủy')
      },
    }, async ({ document, window, button, click, openBooking, submit }) => {
      await submit(await openBooking())
      const back = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
      await click(button('Trở lại thông tin'))
      await act(async () => back)
      window.confirm = () => true
      const phone = () => document.querySelector('.checkout-page input[type="tel"]')
      await click(button('Hủy lượt giữ chỗ'))
      if (delayLookup) {
        assert.equal(phone().readOnly, true)
        assert.match(document.querySelector('[role="alert"]').textContent, /Chưa xác minh/)
        await click(button('Hủy lượt giữ chỗ'))
      }
      assert.equal(phone().readOnly, false)
      assert.equal(phone().value, '')
      assert.equal(reads, delayLookup ? 2 : 1)
      assert.equal(patches, delayLookup ? 2 : 1)
    })
  })
}

test('#136: đúng 1 giờ cho xác nhận, thêm 1 ms khóa ngay trên form', async () => {
  const room = { ...ROOM, fetched_at: new NativeDate(NOW - 3600000).toISOString() }
  await withPage({ room, controlClock: true }, async ({ document, openBooking, advance, submit, writes }) => {
    const form = await openBooking()
    assert.equal(form.querySelector('time').dateTime, room.fetched_at)
    assert.equal(form.querySelector('button[type="submit"]').disabled, false)
    await advance(1)
    assert.equal(form.querySelector('button[type="submit"]').disabled, true)
    assert.match(form.textContent, /đã cũ hơn 1 giờ/)
    await submit(form)
    assert.equal(writes.length, 0)
  })
})

test('#136: combo dùng phòng cũ nhất; thiếu thời điểm tải bị chặn', () => {
  const old = new NativeDate(NOW - 3600001).toISOString()
  assert.deepEqual(getRoomFreshness([ROOM, { fetched_at: old }], NOW), {
    loadedAt: NativeDate.parse(old), canBook: false,
  })
  assert.deepEqual(getRoomFreshness([ROOM, {}], NOW), { loadedAt: null, canBook: false })
})

test('#136: bản sao trống báo lỗi đọc phòng', async () => {
  await withPage({ roomRows: [] }, async ({ document, openResults, writes }) => {
    await openResults()
    assert.match(document.body.textContent, /Không tải được dữ liệu phòng/)
    assert.doesNotMatch(document.body.textContent, /0 phòng đang trống/)
    assert.equal(writes.length, 0)
  })
})

test('#136: quản lý chỉ xem danh mục và trạng thái phòng', async () => {
  await withPage({ manager: true }, async ({ document, button, click, writes }) => {
    await click(button('Danh sách phòng'))
    assert.match(document.body.textContent, /Danh mục chỉ xem/)
    assert.match(document.body.textContent, /Phòng kiểm thử/)
    assert.doesNotMatch(document.body.textContent, /Chuyển sang (?:Active|Inactive)/)
    assert.equal(writes.length, 0)
  })
})

test('#136: trang chủ giữ ảnh và mô tả; phòng ngừng hoạt động bị ẩn khi tìm', async () => {
  const room = { ...ROOM, image: '/mock-room.png', description: 'Mô tả phòng từ bản sao' }
  await withPage({ roomRows: [room, { ...room, id: 'inactive-test', name: 'Phòng ngừng bán', is_active: false }] },
    async ({ document, button, click, openResults }) => {
      await click(button('Phòng kiểm thử'))
      const dialog = document.querySelector('[role="dialog"]')
      assert.match(dialog.textContent, /Mô tả phòng từ bản sao/)
      assert.equal(dialog.querySelector('img[src="/mock-room.png"]').getAttribute('src'), '/mock-room.png')
      await click(dialog.querySelector('button[aria-label="Đóng thông tin phòng"]'))
      await openResults()
      assert.doesNotMatch(document.body.textContent, /Phòng ngừng bán/)
    })
})

test('#136: giữ chỗ hợp lệ vẫn thanh toán khi bản sao vượt 1 giờ', async () => {
  const room = { ...ROOM, fetched_at: new NativeDate(NOW - 3600000).toISOString() }
  await withPage({ room, controlClock: true, write: ({ body }) => response([savedBooking(body)]) },
    async ({ document, window, openBooking, submit, advance, writes }) => {
      await submit(await openBooking())
      assert.equal(writes[0].method, 'POST')
      await advance(1)
      const receipt = document.querySelector('input[type="file"]')
      Object.defineProperty(receipt, 'files', { value: [new window.File(['mock'], 'receipt.png', { type: 'image/png' })] })
      await act(async () => receipt.dispatchEvent(new window.Event('change', { bubbles: true })))
      await submit(document.querySelector('.booking-form-column'))
      assert.equal(writes[1].method, 'POST')
      assert.equal(writes[1].rpc, 'submit_guest_booking_receipt')
      assert.equal(writes[1].body.status, 'cho_duyet_coc')
    })
})

test('#136: đổi phòng sau mốc 1 giờ không dùng lượt giữ của phòng cũ', async () => {
  const room = { ...ROOM, fetched_at: new NativeDate(NOW - 3600000).toISOString() }
  const roomB = { ...room, id: 'room-b', name: 'Phòng B', price: room.price * 2 }
  await withPage({ roomRows: [room, roomB], controlClock: true, write: ({ body }) => response([savedBooking(body)]) },
    async ({ document, window, openBooking, submit, advance, writes, button, click }) => {
      await submit(await openBooking())
      assert.equal(writes[0].body.room_id, room.id)
      await advance(1)
      async function back(node) {
        const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
        await click(node)
        await act(async () => arrived)
      }
      await back(button('Trở lại thông tin'))
      await click(button('Trở lại chọn phòng'))
      await back(button('Trở lại chọn phòng', document.querySelector('[role="dialog"]')))
      for (const card of document.querySelectorAll('.room-card')) {
        const input = card.querySelector('input[type="checkbox"]')
        const selected = card.querySelector('h2').textContent === roomB.name
        if (input.checked !== selected) await click(input)
      }
      await click(document.querySelector('.selection-summary button'))
      await click(button('Tiếp tục nhập thông tin', document.querySelector('[role="dialog"]')))
      const form = document.querySelector('.checkout-page form')
      await click(form.querySelector('.policy-check input'))
      assert.match(form.textContent, /đã cũ hơn 1 giờ/)
      assert.equal(form.querySelector('button[type="submit"]').disabled, true)
      await submit(form)
      assert.equal(writes.length, 1)
    })
})

for (const variant of ['same', 'room', 'date', 'phone', 'missing']) {
  test(`#130/#136: thử lại POST khi bản sao vừa quá 1 giờ (${variant})`, async () => {
    const room = { ...ROOM, fetched_at: new NativeDate(NOW - 59 * 60_000).toISOString() }
    let stored
    let reads = 0
    await withPage({
      room, controlClock: true,
      readBookings: (url) => {
        if (!stored || url.searchParams.get('booking_code') !== `eq.${stored.booking_code}`) return []
        reads++
        return variant === 'missing' ? [] : [stored]
      },
      write: ({ method, body }) => {
        if (method === 'POST' && !stored) {
          stored = { ...savedBooking(body), booking_code: body.booking_code }
          if (variant === 'room') Object.assign(stored, { room_id: 'other-room', room_ids: ['other-room'] })
          if (variant === 'date') stored.check_out = '2026-11-10'
          if (variant === 'phone') stored.guest_phone = '0912345678'
          throw new Error('Mất phản hồi sau POST')
        }
        return response([{ ...stored, ...body }])
      },
    }, async ({ document, openBooking, advance, submit, writes }) => {
      const form = await openBooking()
      await submit(form)
      await advance(2 * 60_000)
      assert.equal(form.querySelector('button[type="submit"]').disabled, false)
      await submit(form)
      assert.equal(reads, 1)
      if (variant === 'same') {
        assert.equal(writes.length, 2)
        assert.equal(writes[1].method, 'POST')
        assert.equal(writes[1].raw.p_booking_code, stored.booking_code)
        assert.match(document.body.textContent, /13:00/)
      } else {
        assert.equal(writes.length, 1)
        assert.match(document.querySelector('[role="alert"]').textContent, /đã cũ hơn 1 giờ|đã được khóa/)
      }
    })
  })
}

test('#173: URL hủy dùng mã thật và thông tin đã lưu, bỏ qua trạng thái trên URL', async () => {
  const code = 'REAL-173'
  const room = { ...ROOM, name: 'Phòng từ CSDL', image: '/images/actual-room.jpg' }
  const booking = {
    booking_code: code, status: 'da_huy', room_id: room.id, guests_count: 3, nights: 5,
    check_in: '2026-11-04', check_out: '2026-11-09', cancelled_at: '2026-10-24T03:30:00Z',
    cancellation_reason: 'Lý do đã lưu', total_price: 777123, deposit_paid: 232456, refund_amount: 0,
  }
  await withPage({ hash: '#cancellation?code=' + code + '&status=refunded', room, readBookings: (url) => {
    assert.equal(url.searchParams.get('booking_code'), 'eq.' + code)
    return [booking]
  } }, async ({ document, fill, submit }) => {
    await fill(document.querySelector('input[type="tel"]'), '0901234567')
    await submit(document.querySelector('main form'))
    assert.match(document.body.textContent, /REAL-173/)
    assert.match(document.body.textContent, /Phòng từ CSDL/)
    assert.match(document.body.textContent, /3 khách · 5 đêm/)
    assert.match(document.body.textContent, /777\.123/)
    assert.match(document.body.textContent, /Lý do đã lưu/)
    assert.match(document.body.textContent, /10:30:00,?\s+24\/10\/2026/)
    assert.doesNotMatch(document.body.textContent, /KN-261024-084|Tiền cọc đã được hoàn|minh họa/i)
    assert.equal(document.querySelector('.card-room-photo').getAttribute('src'), room.image)
    assert.equal(document.querySelector('.demo-banner'), null)
  })
})

test('#173: URL hủy thiếu mã hiển thị lỗi và không tìm đơn mẫu', async () => {
  await withPage({ hash: '#cancellation', readBookings: () => assert.fail('Không đọc đơn khi thiếu mã') }, ({ document }) => {
    assert.match(document.querySelector('[role="alert"]').textContent, /Cần mã đơn đặt phòng/)
  })
})

test('TD-13 B2: link mời cũ hiển thị ngày hoàn tác và không có form gửi', async () => {
  await withPage({ hash: '#review?booking=TD13-REVIEW&token=invitation-test' }, ({ document, writes }) => {
    assert.match(document.body.textContent, /Đơn đã được hoàn tác/)
    assert.match(document.body.textContent, /28\/11\/2026/)
    assert.match(document.body.textContent, /Lời mời đánh giá đã hết hiệu lực/)
    assert.equal(document.querySelector('form'), null)
    assert.deepEqual(writes, [])
  })
})

test('#173: mở cổng nhân viên với phiên hết hạn chuyển đến hash đăng nhập', async () => {
  await withPage({
    hash: '#staff-portal',
    staffSession: { access_token: 'expired-test', expires_at: NOW - 1, user: { app_metadata: { role: 'staff' } } },
    readBookings: () => assert.fail('Phiên đã hết hạn không được đọc đơn'),
  }, ({ document, window }) => {
    assert.equal(window.location.hash, '#staff-login')
    assert.match(document.body.textContent, /Đăng nhập/i)
  })
})

test('#173: giờ hoàn tiền theo giờ Việt Nam và giữ nguyên ghi chú thời gian cũ', async () => {
  const booking = {
    booking_code: 'REFUNDED-173', status: 'da_huy', room_id: ROOM.id,
    check_in: '2026-11-04', check_out: '2026-11-09', total_price: 1000000, deposit_paid: 300000,
    refund_amount: 300000, refund_status: 'da_hoan_tien', refund_completed_at: '2026-10-24T08:15:00Z',
    refund_received_at: 'Đã tiếp nhận qua lễ tân',
  }
  await withPage({ hash: '#cancellation?code=' + booking.booking_code, readBookings: () => [booking] }, async ({ document, fill, submit }) => {
    await fill(document.querySelector('input[type="tel"]'), '0901234567')
    await submit(document.querySelector('main form'))
    assert.match(document.body.textContent, /15:15:00,?\s+24\/10\/2026/)
    assert.match(document.body.textContent, /Đã tiếp nhận qua lễ tân/)
  })
})

test('#171: nút xem đơn ở màn chờ duyệt tra bằng cặp thông tin lượt đặt', async () => {
  const requests = []
  await withPage({
    write: ({ body }) => response([savedBooking(body)]),
    lookupBooking: (body) => {
      requests.push(body)
      return response([{ booking_code: body.p_booking_code, status: 'cho_duyet_coc', has_receipt: true }])
    },
  }, async ({ document, window, openBooking, submit, click, button }) => {
    await submit(await openBooking())
    const receipt = document.querySelector('input[type="file"]')
    Object.defineProperty(receipt, 'files', { value: [new window.File(['mock'], 'receipt.png', { type: 'image/png' })] })
    await act(async () => receipt.dispatchEvent(new window.Event('change', { bubbles: true })))
    await submit(document.querySelector('.booking-form-column'))
    const arrived = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }))
    await act(async () => {
      button('Xem thông tin đơn').click()
      await arrived
    })
    assert.equal(window.location.hash, '#tra-cuu-don')
    assert.deepEqual(requests, [{ p_booking_code: 'DB-TD02-001', p_guest_phone: '0901234567' }])
    assert.match(document.querySelector('main').textContent, /Đã gửi biên nhận · Chờ đối chiếu/)

    const changeRoute = async (navigate) => {
      const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }))
      await act(async () => { navigate(); await changed })
    }
    const assertBlankLookup = () => {
      assert.equal(window.location.hash, '#tra-cuu-don')
      assert.deepEqual([...document.querySelectorAll('.booking-lookup input')].map((input) => input.value), ['', ''])
      assert.equal(requests.length, 1)
    }
    await changeRoute(() => document.querySelector('.booking-lookup a[href="#home"]').click())
    await changeRoute(() => [...document.querySelectorAll('a')].find((link) => link.textContent === 'Tra cứu đơn').click())
    assertBlankLookup()
    await changeRoute(() => window.history.back())
    await changeRoute(() => window.history.back())
    assertBlankLookup()
    await changeRoute(() => window.history.forward())
    await changeRoute(() => window.history.forward())
    assertBlankLookup()
  })
})

test('#171: tra trực tiếp, xem combo và biên nhận, tải lại sau duyệt và xóa kết quả cũ khi tra sai hoặc lỗi mạng', async () => {
  let approved = false
  let disconnected = false
  let lookupCount = 0
  const roomB = { ...ROOM, id: 'room-b', name: 'Phòng B' }
  await withPage({
    hash: '#tra-cuu-don',
    roomRows: [ROOM, roomB],
    lookupBooking: ({ p_booking_code, p_guest_phone }) => {
      lookupCount += 1
      if (disconnected) throw new TypeError('Offline')
      if (p_booking_code === 'BK-171-NO-RECEIPT' && p_guest_phone === '0901234567') {
        return response([{
          booking_code: 'BK-171-NO-RECEIPT', status: 'cho_thanh_toan', room_ids: [ROOM.id], has_receipt: false,
        }])
      }
      if (p_booking_code !== 'BK-171' || p_guest_phone !== '0901234567') return response([])
      return response([{
        booking_code: 'BK-171', status: approved ? 'da_dat' : 'cho_duyet_coc',
        check_in: '2027-01-10', check_out: '2027-01-11', room_ids: [ROOM.id, roomB.id, 'room-c'],
        total_price: 2_000_000, deposit_paid: approved ? 600_000 : 0, has_receipt: true,
      }])
    },
  }, async ({ document, window, fill, submit, button, click, remount }) => {
    const page = () => document.querySelector('main').textContent
    const inputs = () => document.querySelectorAll('main input')
    assert.equal(inputs()[0].value, '')
    assert.equal(inputs()[1].value, '')
    assert.equal(lookupCount, 0)
    const lookup = async (code, phone) => {
      await fill(inputs()[0], code)
      await fill(inputs()[1], phone)
      await submit(document.querySelector('main form'))
    }
    await lookup('BK-171', '0901 234 567')
    assert.match(page(), /Phòng kiểm thử, Phòng B, room-c/)
    assert.match(page(), /10\/01\/2027/)
    assert.match(page(), /2\.000\.000/)
    assert.match(page(), /Chờ duyệt cọc/)
    assert.match(page(), /Đã gửi biên nhận/)
    assert.doesNotMatch(window.location.href, /0901234567|BK-171/)
    approved = true
    await remount('reload')
    assert.equal(lookupCount, 2)
    assert.match(page(), /Đã xác nhận/)
    assert.match(page(), /600\.000/)
    await click(button('Tải lại thông tin'))
    assert.equal(lookupCount, 3)
    assert.match(page(), /Đã xác nhận/)
    await lookup('SAI', '0901234567')
    assert.match(page(), /Không tìm thấy đơn/)
    assert.doesNotMatch(page(), /600\.000/)
    await lookup('BK-171', '0901234567')
    await lookup('BK-171', '0911111111')
    assert.match(page(), /Không tìm thấy đơn/)
    const attemptsAfterWrongPhone = lookupCount
    await remount('reload')
    assert.equal(lookupCount, attemptsAfterWrongPhone)
    assert.deepEqual([...inputs()].map((input) => input.value), ['', ''])
    await lookup('BK-171', '0901234567')
    const attemptsBeforeNewNavigation = lookupCount
    await remount('navigate')
    assert.equal(lookupCount, attemptsBeforeNewNavigation)
    assert.deepEqual([...inputs()].map((input) => input.value), ['', ''])
    await lookup('BK-171', '0901234567')
    disconnected = true
    await click(button('Tải lại thông tin'))
    assert.match(page(), /Không tải được thông tin đơn/)
    assert.doesNotMatch(page(), /600\.000/)
    assert.equal(inputs()[0].value, 'BK-171')
    assert.equal(inputs()[1].value, '0901234567')
    await remount('reload')
    assert.deepEqual([...inputs()].map((input) => input.value), ['', ''])
    disconnected = false
    await lookup('BK-171-NO-RECEIPT', '0901234567')
    assert.match(page(), /Chưa gửi biên nhận/)
    assert.doesNotMatch(page(), /Đã gửi biên nhận/)
  })
})

for (const returnedStatus of ['da_dat', 'da_tra_phong']) {
  test('#172: biên nhận được xác nhận ' + returnedStatus + ' không báo đã gửi Email/SMS', async () => {
    let receiptWrites = 0
    await withPage({
      write: ({ rpc, body }) => {
        if (rpc === 'submit_guest_booking_receipt') {
          receiptWrites += 1
          return response([{ ...savedBooking(body), status: returnedStatus }])
        }
        return response([savedBooking(body)])
      },
    }, async ({ document, window, openBooking, submit }) => {
      await submit(await openBooking())
      const receipt = document.querySelector('input[type="file"]')
      Object.defineProperty(receipt, 'files', {
        value: [new window.File(['mock'], 'receipt.png', { type: 'image/png' })],
      })
      await act(async () => receipt.dispatchEvent(new window.Event('change', { bubbles: true })))
      await submit(document.querySelector('.booking-form-column'))
      assert.equal(receiptWrites, 1)
      assert.ok(document.querySelector('.outcome-success'))
      assert.match(document.querySelector('.outcome-success').textContent, /Hệ thống chưa hỗ trợ gửi xác nhận qua Email\/SMS/)
      assert.doesNotMatch(document.querySelector('.outcome-success').textContent, /Đã gửi Email\/SMS/)
    })
  })
}
