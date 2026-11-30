// #160: core, repository và cổng quản lý (kể cả CSV) cho cùng số với đơn no_show; không suy cọc 30%.
const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')
require('../support/supabase-memory.cjs')
const { LuatQuanLyCore } = require('../../dist/domain/luat-quan-ly.core')
const { QuanLyRepository } = require('../../src/infra/quanLyRepository')

const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
const keys = ['window', 'document', 'Blob', 'URL']
const saved = new Map(keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
let server, ops, portal

const base = { check_in: '2026-11-12', check_out: '2026-11-14', additional_paid: 0 }
const nen = [
  { ...base, id: 'A', booking_code: 'A', room_id: 'P1', status: 'da_dat', total_price: 1_000_000, deposit_paid: 300_000 },
  { ...base, id: 'B', booking_code: 'B', room_id: 'P2', status: 'da_nhan_phong', total_price: 1_500_000, deposit_paid: 450_000, additional_paid: 500_000 },
  { ...base, id: 'C', booking_code: 'C', room_id: 'P3', status: 'cho_thanh_toan', total_price: 800_000, deposit_paid: 0 },
  { ...base, id: 'D', booking_code: 'D', room_id: 'P4', status: 'da_huy', total_price: 900_000, deposit_paid: 0 },
]
const noShow = { ...base, id: 'NS', booking_code: 'NS', room_id: 'P5', status: 'no_show', total_price: 2_000_000, deposit_paid: 600_000 }
const rooms = ['P1', 'P2', 'P3', 'P4', 'P5'].map((id) => ({ id, name: id, type: 'Tiêu chuẩn', price: 1_000_000, max_guests: 3, standard_guests: 2, is_active: true }))
const toDomain = (b) => ({ maPhong: b.room_id, ngayNhan: b.check_in, ngayTra: b.check_out, trangThai: b.status, total_price: b.total_price, tienCocDaTra: b.deposit_paid, soTienDaThuThem: b.additional_paid })

async function baDuong(bookings) {
  const core = new LuatQuanLyCore().tinhBaoCaoDoanhThu(bookings.map(toDomain))
  const repo = new QuanLyRepository()
  repo.docDanhSachDonDatPhong = async () => bookings
  const kho = await repo.docBaoCaoDoanhThu()
  const op = ops.createManagerOperations({ readManagerData: async () => ({ rooms, bookings }) }, undefined, () => new Date('2026-11-12T05:00:00.000Z'))
  const { report } = await op.load()
  return { core, kho, report }
}

before(async () => {
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({
    root: uiRoot, configFile: false, envDir: false, plugins: [react()], logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://doanh-thu.example.test', VITE_SUPABASE_ANON_KEY: 'public-test-key' }) },
  })
  ops = await server.ssrLoadModule('/manager-operations.js')
  portal = await server.ssrLoadModule('/pages/ManagerPortal.jsx')
})

after(async () => {
  await server?.close()
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete globalThis[key]
  }
})

test('#160: ba đường cho cùng số; no_show cộng 600.000đ vào doanh thu, cọc, đã thu; các số khác không đổi', async () => {
  const truoc = await baDuong(nen)
  const sau = await baDuong([...nen, noShow])
  for (const { core, kho, report } of [truoc, sau]) {
    assert.deepEqual(Object.fromEntries(Object.keys(core).map((key) => [key, kho[key]])), core)
    assert.deepEqual(report.revenue, core)
  }
  assert.deepEqual(sau.report.excludedBookings, [])
  const tang = Object.fromEntries(Object.keys(truoc.core).map((k) => [k, sau.core[k] - truoc.core[k]]))
  assert.deepEqual(tang, {
    tongDoanhThuHieuLuc: 600_000, tongCocDaThu: 600_000, tongDaThu: 600_000,
    congNoConLai: 0, soDonHieuLuc: 0, soDonDaHuy: 0, choThanhToan: 0, soDonChoThanhToan: 0,
  })
  assert.equal(sau.report.occupancy.soDemCoKhach, truoc.report.occupancy.soDemCoKhach)
})

test('#160: CSV bao-cao-doanh-thu có đơn no_show với phải thu/thực thu 600.000đ, còn nợ 0đ', async () => {
  let csv = null
  globalThis.window = { alert: (msg) => assert.fail(msg) }
  globalThis.Blob = class { constructor(parts) { csv = parts.join('') } }
  globalThis.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} }
  const link = { setAttribute() {}, click() {} }
  globalThis.document = { createElement: () => link, body: { appendChild() {}, removeChild() {} } }

  const bookings = [...nen, noShow]
  const { report } = await baDuong(bookings)
  const rows = ops.revenueBookings(bookings, report)
  assert.deepEqual(rows.map((b) => b.id), ['A', 'B', 'NS'])
  portal.exportBookingsToExcel(rows, 'bao-cao-doanh-thu.csv', (id) => id, ops.revenueAmounts)

  const [header, ...lines] = csv.replace(/^﻿/, '').split('\r\n').map((line) => line.split(',').map((c) => c.replace(/^"|"$/g, '')))
  assert.deepEqual(header.slice(-6, -3), ['Phải thu (VNĐ)', 'Thực thu (VNĐ)', 'Còn nợ (VNĐ)'])
  const cot = (code) => lines.find((line) => line[0] === code).slice(-6, -3)
  assert.deepEqual(cot('NS'), ['600000', '600000', '0'])
  assert.deepEqual(cot('A'), ['1000000', '300000', '700000'])
  assert.deepEqual(cot('B'), ['1500000', '950000', '550000'])
})

test('#160: thẻ doanh thu đếm theo soDonHieuLuc (1), còn bảng và CSV có cả đơn hiệu lực lẫn no_show', async () => {
  const React = uiRequire('react')
  const { renderToStaticMarkup } = uiRequire('react-dom/server')
  const bookings = [nen[0], noShow]
  const { report } = await baDuong(bookings)
  assert.equal(report.revenue.soDonHieuLuc, 1)

  const html = renderToStaticMarkup(React.createElement(portal.Revenue, { bookings, report, roomName: (id) => id, onSelect() {} }))
  assert.match(html, /<small>1 đơn đã xác nhận\/hoàn tất<\/small>/)
  assert.equal(html.match(/staff-row-open/g).length, 2)
  assert.match(html, /ĐƠN SINH DOANH THU \(GỒM VẮNG MẶT\)/)

  let csv = null
  globalThis.window = { alert: (msg) => assert.fail(msg) }
  globalThis.Blob = class { constructor(parts) { csv = parts.join('') } }
  globalThis.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} }
  globalThis.document = { createElement: () => ({ setAttribute() {}, click() {} }), body: { appendChild() {}, removeChild() {} } }
  portal.exportBookingsToExcel(ops.revenueBookings(bookings, report), 'bao-cao-doanh-thu.csv', (id) => id, ops.revenueAmounts)
  assert.deepEqual(csv.split('\r\n').slice(1).map((line) => line.split(',')[0]), ['"A"', '"NS"'])
})

test('#160: repository không suy cọc 30% và không mặc định đơn đã nhận/trả phòng là thu đủ', async () => {
  const repo = new QuanLyRepository()
  repo.docDanhSachDonDatPhong = async () => [
    { status: 'da_dat', total_price: 1_000_000 },
    { status: 'da_tra_phong', total_price: 2_000_000, deposit_paid: 600_000, additional_paid: 400_000 },
  ]
  const kq = await repo.docBaoCaoDoanhThu()
  assert.equal(kq.tongCocDaThu, 600_000)
  assert.equal(kq.tongDaThu, 1_000_000)
  assert.equal(kq.congNoConLai, 2_000_000)
})

test('TD-13: thu gốc giữ nguyên và thu ròng chỉ trừ số thực hoàn sau xác nhận', async () => {
  const pending = { ...nen[1], status: 'da_hoan_tac', refund_amount: 950000, refund_status: 'cho_cap_nhat_tai_khoan' }
  const unconfirmed = await baDuong([pending])
  const complete = { ...pending, refund_status: 'da_hoan_tien', refund_transaction_code: 'RF-TD13', refund_deduction: 50000 }
  const confirmed = await baDuong([complete])
  assert.equal(unconfirmed.kho.tongDaThu, confirmed.kho.tongDaThu)
  assert.equal(unconfirmed.report.revenue.tongDaThu, confirmed.report.revenue.tongDaThu)
  assert.deepEqual(unconfirmed.report.refunds, { payable: 950000, paid: 0, net: 950000 })
  assert.deepEqual(confirmed.report.refunds, { payable: 950000, paid: 900000, net: 50000 })
  assert.deepEqual([confirmed.kho.tongPhaiHoan, confirmed.kho.tongThucHoan, confirmed.kho.tongThuRong], [950000, 900000, 50000])
  assert.equal(ops.revenueBookings([complete], confirmed.report).length, 1)

  let csv
  globalThis.window = { alert: (msg) => assert.fail(msg) }
  globalThis.Blob = class { constructor(parts) { csv = parts.join('') } }
  globalThis.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} }
  globalThis.document = { createElement: () => ({ setAttribute() {}, click() {} }), body: { appendChild() {}, removeChild() {} } }
  portal.exportBookingsToExcel([complete], 'bao-cao-doanh-thu.csv', (id) => id, ops.revenueAmounts)
  assert.deepEqual(csv.split('\r\n')[1].split(',').slice(-3), ['"950000"', '"900000"', '"50000"'])
})
