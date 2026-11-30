const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')

const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
const { JSDOM } = uiRequire('jsdom')
const { act, createElement } = uiRequire('react')
let server, App

before(async () => {
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({ root: uiRoot, configFile: false, envDir: false, plugins: [react()], server: { middlewareMode: true, hmr: false }, logLevel: 'error' })
  ;({ default: App } = await server.ssrLoadModule('/App.jsx'))
})
after(async () => server?.close())

async function withApp(initialHash, check) {
  const dom = new JSDOM('<div id="root"></div>', { url: `http://localhost/${initialHash}`, pretendToBeVisual: true })
  const globals = { window: dom.window, document: dom.window.document, navigator: dom.window.navigator, localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true, IntersectionObserver: class { observe() {} disconnect() {} }, fetch: async () => ({ ok: true, json: async () => [] }) }
  const saved = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  const frames = new Map()
  const scrolled = []
  let nextFrame = 0
  dom.window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} })
  dom.window.scrollTo = () => {}
  dom.window.HTMLElement.prototype.scrollIntoView = function () { scrolled.push(this.id) }
  dom.window.requestAnimationFrame = (callback) => { frames.set(++nextFrame, callback); return nextFrame }
  dom.window.cancelAnimationFrame = (id) => frames.delete(id)
  const { createRoot } = uiRequire('react-dom/client')
  const root = createRoot(dom.window.document.getElementById('root'))
  async function flushFrames() {
    await act(async () => {
      const pending = [...frames.values()]
      frames.clear()
      pending.forEach((callback) => callback(0))
    })
  }
  async function click(element) {
    assert.ok(element, 'expected clickable element')
    const changesHash = element.tagName === 'A' && new URL(element.href).hash !== dom.window.location.hash
    await act(async () => {
      const hashChanged = changesHash ? new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Expected hashchange after clicking the link')), 2000)
        dom.window.addEventListener('hashchange', () => { clearTimeout(timeout); resolve() }, { once: true })
      }) : Promise.resolve()
      element.click()
      await hashChanged
    })
    await flushFrames()
  }
  try {
    await act(async () => root.render(createElement(App)))
    await flushFrames()
    await check({ document: dom.window.document, window: dom.window, scrolled, click })
  } finally {
    await act(async () => root.unmount())
    dom.window.close()
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
}

function findRoomsButton(document) {
  return [...document.querySelectorAll('button')].find((element) => element.textContent.includes('Tìm phòng'))
}

for (const section of ['stay', 'reviews', 'home', 'plan']) {
  test(`landing #${section} scroll does not redirect Find rooms back to home`, async () => {
    await withApp('', async ({ document, window, scrolled, click }) => {
      const link = section === 'stay' ? document.querySelector('.landing-button[href="#stay"]') : document.querySelector(`.landing-footer a[href="#${section}"]`) || document.querySelector(`a[href="#${section}"]`)
      assert.ok(link, `landing has a #${section} link`)
      await click(link)
      assert.equal(window.location.hash, `#${section}`)
      assert.equal(scrolled.at(-1), section)
      await click(findRoomsButton(document))
      assert.ok(document.querySelector('.search-page'), 'Find rooms must remain on SearchPage')
      assert.equal(window.history.state.knockScreen, 'search')
    })
  })
}

test('returning from review to stay scrolls after mount and still allows Find rooms', async () => {
  await withApp('#review?booking=DEMO-REVIEW&demo=1', async ({ document, scrolled, click }) => {
    assert.ok(document.querySelector('.review-page'))
    await click(document.querySelector('.review-header a[href="#stay"]'))
    assert.ok(document.querySelector('.landing-page'))
    assert.equal(scrolled.at(-1), 'stay')
    await click(findRoomsButton(document))
    assert.ok(document.querySelector('.search-page'))
  })
})

test('leaving search for review then returning to stay mounts home before scrolling', async () => {
  await withApp('', async ({ document, window, scrolled, click }) => {
    await click(findRoomsButton(document))
    assert.ok(document.querySelector('.search-page'))
    await act(async () => {
      const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }))
      window.location.hash = '#review?booking=DEMO-REVIEW&demo=1'
      await changed
    })
    assert.ok(document.querySelector('.review-page'))
    await click(document.querySelector('.review-header a[href="#stay"]'))
    assert.ok(document.querySelector('.landing-page'))
    assert.equal(scrolled.at(-1), 'stay')
    await click(findRoomsButton(document))
    assert.ok(document.querySelector('.search-page'))
  })
})
