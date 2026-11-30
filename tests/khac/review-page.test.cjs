const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')

const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
const { createElement } = uiRequire('react')
const { renderToStaticMarkup } = uiRequire('react-dom/server')
const stored = new Map()
let server, ReviewPage
const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')

before(async () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  } })
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({ root: uiRoot, configFile: false, envDir: false, plugins: [react()], server: { middlewareMode: true, hmr: false }, logLevel: 'error' })
  ;({ default: ReviewPage } = await server.ssrLoadModule('/pages/ReviewPage.jsx'))
})

after(async () => {
  await server?.close()
  if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor)
  else delete globalThis.localStorage
})

function renderDemo(reviews = []) {
  stored.clear()
  stored.set('knock_guest_reviews_v1', JSON.stringify(reviews))
  return renderToStaticMarkup(createElement(ReviewPage, { bookingCode: 'DEMO-REVIEW', demoPreview: true }))
}

test('demo form has optional title and no unapproved length limits or consent gate', () => {
  const html = renderDemo()
  assert.match(html, /<form/)
  assert.match(html, /Đặt một tiêu đề \(không bắt buộc\)/)
  assert.doesNotMatch(html, /maxLength=|maxlength=|type="checkbox"|tối đa 4 ảnh/)
})

test('demo reload retains submitted state and keeps rating statistics visible', () => {
  const html = renderDemo([{ bookingCode: 'DEMO-REVIEW', rating: 5, text: 'Kỳ nghỉ dễ chịu.', createdAt: '2026-11-06' }])
  assert.match(html, /Lời chia sẻ của bạn đã được ghi nhận/)
  assert.doesNotMatch(html, /<form/)
  assert.match(html, /ĐIỂM ĐÁNH GIÁ TRUNG BÌNH/)
  assert.match(html, /Dựa trên 4 lượt đánh giá/)
})

test('another booking in demo storage does not mark this booking as reviewed', () => {
  const html = renderDemo([{ bookingCode: 'OTHER-DEMO', rating: 4, text: 'Nội dung mẫu.' }])
  assert.match(html, /<form/)
  assert.doesNotMatch(html, /Lời chia sẻ của bạn đã được ghi nhận/)
})

test('review links use existing landing section targets', () => {
  const html = renderDemo()
  assert.match(html, /href="#stay"/)
  assert.match(html, /href="#plan"/)
  assert.doesNotMatch(html, /href="#(?:rooms|contact|policy)"/)
})
