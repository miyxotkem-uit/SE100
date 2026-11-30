const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')

const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
const { JSDOM } = uiRequire('jsdom')
const { act, createElement } = uiRequire('react')
let server, RoomResultsPage

before(async () => {
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({
    root: uiRoot, configFile: false, envDir: false, plugins: [react()], logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'http://supabase.test', VITE_SUPABASE_ANON_KEY: 'khoa-thu' }) },
  })
  ;({ default: RoomResultsPage } = await server.ssrLoadModule('/pages/RoomResultsPage.jsx'))
})
after(async () => server?.close())

async function renderWithRooms(rooms, searchOverrides = {}, selector = '.room-grid') {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true })
  const globals = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage,
    IS_REACT_ACT_ENVIRONMENT: true, IntersectionObserver: class { observe() {} disconnect() {} },
    fetch: async (url) => ({ ok: true, json: async () => (String(url).endsWith('/get_rooms_availability') ? rooms : []) }),
  }
  const saved = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  dom.window.scrollTo = () => {}
  const { createRoot } = uiRequire('react-dom/client')
  const root = createRoot(dom.window.document.getElementById('root'))
  const search = { checkIn: '2026-12-01', checkOut: '2026-12-02', nights: 1, adults: 2, children: 0, roomCount: 1, ...searchOverrides }
  try {
    await act(async () => root.render(createElement(RoomResultsPage, { search, onSearch() {}, onBook() {} })))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
    return dom.window.document.querySelector(selector)?.textContent || ''
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
}

const phong = (id, name, isActive) => ({ id, name, price: 1000000, max_guests: 2, is_active: isActive })

test('phòng is_active = false không hiện trong kết quả tìm phòng, phòng mở bán vẫn hiện', async () => {
  const grid = await renderWithRooms([phong('nook1', 'Phòng Mở Bán', true), phong('nook3', 'Phòng Đang Khóa', false)])
  assert.ok(grid.includes('Phòng Mở Bán'))
  assert.ok(!grid.includes('Phòng Đang Khóa'))
})

test('mở lại phòng (is_active = true) thì phòng hiện lại', async () => {
  const grid = await renderWithRooms([phong('nook1', 'Phòng Mở Bán', true), phong('nook3', 'Phòng Đang Khóa', true)])
  assert.ok(grid.includes('Phòng Đang Khóa'))
})

test('giá gợi ý và phòng chọn dùng room.price cùng phụ thu theo phòng', async () => {
  const oneRoom = [{ id: 'A', name: 'Phòng A', price_min: 600000, price: 700000,
    standard_guests: 2, max_guests: 3, is_active: true }]
  const shown = await renderWithRooms(oneRoom, { adults: 3 }, 'main')
  assert.equal((shown.match(/800\.000đ/g) || []).length, 2)
  assert.doesNotMatch(shown, /phụ thu trẻ em theo độ tuổi|phụ thu theo độ tuổi/i)
})

test('combo tính phụ thu từng phòng khi tổng tiêu chuẩn che mất người vượt chuẩn', async () => {
  const combo = [
    { id: 'A', name: 'Phòng A', price_min: 600000, price: 700000, standard_guests: 2, max_guests: 3, is_active: true },
    { id: 'B', name: 'Phòng B', price_min: 500000, price: 600000, standard_guests: 2, max_guests: 1, is_active: true },
  ]
  const shown = await renderWithRooms(combo, { adults: 4, roomCount: 2 }, 'main')
  assert.equal((shown.match(/1\.400\.000đ/g) || []).length, 2)
})
