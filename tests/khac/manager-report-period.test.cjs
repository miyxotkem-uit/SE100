const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')
const uiRoot = path.resolve(__dirname, '../../src/ui')
const uiRequire = createRequire(path.join(uiRoot, 'package.json'))
let server, api, portal
const rooms = ['P1', 'P2'].map(id => ({ id, name: id, type: 'Phòng', price: 1000, max_guests: 2, standard_guests: 2, is_active: true }))
const booking = (id, check_in, check_out, extra = {}) => ({ id, booking_code: id, room_id: 'P1', check_in, check_out, status: 'da_dat', total_price: 1000, deposit_paid: 300, additional_paid: 0, ...extra })
const period = { from: '2026-12-01', to: '2026-12-02' }
const op = () => api.createManagerOperations({}, undefined, () => new Date('2026-12-01T05:00:00Z'))

before(async () => {
  const { createServer } = await import(pathToFileURL(uiRequire.resolve('vite')).href)
  const { default: react } = await import(pathToFileURL(uiRequire.resolve('@vitejs/plugin-react')).href)
  server = await createServer({ root: uiRoot, configFile: false, envDir: false, plugins: [react()], logLevel: 'error', server: { middlewareMode: true, hmr: false } })
  api = await server.ssrLoadModule('/manager-operations.js')
  portal = await server.ssrLoadModule('/pages/ManagerPortal.jsx')
})
after(async () => { await server?.close() })

test('#222: ngày nhận A/B gồm cả hai đầu, toàn tiền; giao kỳ tính lấp đầy riêng', () => {
  const rows = [booking('BEFORE', '2026-11-30', '2026-12-02'), booking('A', '2026-12-01', '2026-12-02'), booking('B', '2026-12-02', '2026-12-03'), booking('AFTER', '2026-12-03', '2026-12-04')]
  const scoped = api.bookingsInReportPeriod(rows, period)
  assert.deepEqual(scoped.map(b => b.id), ['A', 'B'])
  const report = op().summarize(rooms, rows, period)
  assert.equal(report.revenue.tongDoanhThuHieuLuc, 2000)
  assert.deepEqual(report.occupancy, { tongPhongDemKhaDung: 4, soDemCoKhach: 2, tyLePhanTram: 50 })
  const beforeOnly = op().summarize(rooms, [rows[0]], period)
  assert.equal(beforeOnly.revenue.tongDaThu, 0)
  assert.equal(beforeOnly.occupancy.soDemCoKhach, 1)
})

test('#222: một ngày, giao năm, năm nhuận và tháng theo UTC+07', () => {
  for (const [from, to, next] of [['2026-12-31','2026-12-31','2027-01-01'], ['2024-02-28','2024-02-29','2024-03-01'], ['2026-12-31','2027-01-01','2027-01-02']]) {
    assert.equal(api.validateReportPeriod({ from, to }).endExclusive, next)
  }
  assert.deepEqual(api.currentReportMonth(new Date('2026-12-31T18:00:00Z')), { from:'2027-01-01', to:'2027-01-31' })
  assert.deepEqual(api.currentReportMonth(new Date('2024-02-12T00:00:00Z')), { from:'2024-02-01', to:'2024-02-29' })
  assert.equal(op().summarize(rooms, [], {from:'2024-02-28',to:'2024-02-29'}).occupancy.tongPhongDemKhaDung, 4)
})

test('#222: thiếu, sai ngày, ngày đảo không tính báo cáo', () => {
  for (const value of [{}, {from:'2026-12-02',to:'2026-12-01'}, {from:'2026-02-30',to:'2026-03-01'}, {from:'2026-12-01',to:''}, {from:'2026-1-1',to:'2026-01-02'}, {from:'2026-12-01',to:'9999-12-31'}]) {
    assert.throws(() => op().summarize(rooms, [], value), /Kỳ báo cáo|Ngày cuối kỳ/)
  }
})

test('#222: combo, trùng đêm, phòng ngừng bán và trạng thái không lấp đầy', () => {
  const rows = [booking('COMBO','2026-12-01','2026-12-03',{room_ids:['P1','P2','P2','OFF']}), booking('DUP','2026-12-01','2026-12-03')]
  for (const status of ['cho_thanh_toan','cho_duyet_coc','da_huy','no_show','da_hoan_tac']) rows.push(booking(status,'2026-12-01','2026-12-03',{status,room_id:'P3'}))
  const available = [...rooms, {...rooms[0],id:'P3'}, {...rooms[0],id:'OFF',is_active:false}]
  const report = op().summarize(available,rows,period)
  assert.equal(report.occupancy.soDemCoKhach,4)
  assert.equal(report.occupancy.tongPhongDemKhaDung,6)
  assert.deepEqual(op().summarize(rooms.map(r=>({...r,is_active:false})),rows,period).occupancy, {tongPhongDemKhaDung:0,soDemCoKhach:0,tyLePhanTram:0})
})

test('#222: giữ no_show/thu hoàn và loại đơn lỗi đúng kỳ', () => {
  const rows = [booking('NS','2026-12-01','2026-12-03',{status:'no_show'}), booking('UNDO','2026-12-02','2026-12-03',{status:'da_hoan_tac',refund_amount:300,refund_status:'da_hoan_tien',refund_transaction_code:'TX',refund_deduction:50}), booking('BAD','2026-12-02','2026-12-03',{total_price:-1}), booking('BAD-OUT','2026-12-03','2026-12-04',{total_price:-1})]
  const result=op().summarize(rooms, rows,period)
  assert.equal(result.revenue.tongDoanhThuHieuLuc,1300)
  assert.equal(result.revenue.tongDaThu,600)
  assert.deepEqual(result.refunds,{payable:300,paid:250,net:350})
  assert.deepEqual(result.excludedBookings.map(x=>x.id),['BAD'])
  assert.deepEqual(api.revenueBookings(api.bookingsInReportPeriod(rows,period),result).map(x=>x.id),['NS','UNDO'])
  assert.deepEqual(api.revenueAmounts(rows[0]),{due:300,received:300,debt:0})
})

test('#222: không truyền kỳ vẫn tổng tất cả, lấp đầy hôm nay; kỳ không có đơn trả số 0', () => {
  const rows=[booking('OUT','2027-01-01','2027-01-03')]
  assert.equal(op().summarize(rooms,rows).revenue.tongDoanhThuHieuLuc,1000)
  assert.equal(op().summarize(rooms,rows).occupancy.tongPhongDemKhaDung,2)
  const empty=op().summarize(rooms,rows,period)
  assert.equal(empty.revenue.tongDoanhThuHieuLuc,0)
  assert.equal(empty.occupancy.soDemCoKhach,0)
  assert.equal(empty.occupancy.tongPhongDemKhaDung,4)
})

test('#222 review: đơn lỗi ngày ngoài kỳ không chặn báo cáo hoặc load tổng quan', async () => {
  const rows=[booking('VALID','2026-11-30','2026-12-02'),booking('BAD-FUTURE','2027-01-01','2027-01-01'),booking('BAD-PAST','2026-10-02','2026-10-01')]
  const result=op().summarize(rooms,rows,period)
  assert.equal(result.occupancy.soDemCoKhach,1)
  assert.equal(result.revenue.tongDoanhThuHieuLuc,0)
  const withLoad=api.createManagerOperations({readManagerData:async()=>({rooms,bookings:rows})},undefined,()=>new Date('2026-12-01T05:00:00Z'))
  const loaded=await withLoad.load()
  assert.equal(loaded.bookings.length,3)
  assert.equal(loaded.report.occupancy.soDemCoKhach,1)
  assert.equal(loaded.report.revenue.tongDoanhThuHieuLuc,3000)
})

test('#222 review: đơn lỗi ngày giao khoảng vẫn báo lỗi; số đơn chờ gồm cả chờ duyệt', () => {
  assert.throws(()=>op().summarize(rooms,[booking('BAD-IN','2026-12-02','2026-12-02')],period),/Đơn dùng tính tỷ lệ lấp đầy không hợp lệ/)
  const result=op().summarize(rooms,[booking('WAIT','2026-12-01','2026-12-02',{status:'cho_thanh_toan',deposit_paid:0}),booking('RECEIPT','2026-12-01','2026-12-02',{status:'cho_duyet_coc',deposit_paid:0})],period)
  assert.equal(result.revenue.soDonChoThanhToan,2)
  assert.equal(result.revenue.choThanhToan,2000)
})

test('#222: UI giữ kỳ cũ khi nhập lỗi, CSV theo kỳ và refresh không mất kỳ', async () => {
  const { JSDOM } = uiRequire('jsdom')
  const React=uiRequire('react')
  const {act}=React
  const keys=['window','document','navigator','HTMLElement','IS_REACT_ACT_ENVIRONMENT']
  const saved=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
  const dom=new JSDOM('<div id="root"></div>',{url:'https://report.example.test'})
  for(const [k,v] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true})) Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v})
  const {createRoot}=uiRequire('react-dom/client')
  const originalLoad=api.managerOperations.load
  const rows=[booking('DEC-A','2026-12-01','2026-12-03'),booking('DEC-B','2026-12-02','2026-12-03'),booking('JAN','2027-01-01','2027-01-02'),booking('WAIT','2026-12-01','2026-12-02',{status:'cho_duyet_coc',deposit_paid:0}),booking('CANCEL','2026-12-01','2026-12-02',{status:'da_huy'}),booking('BAD-IN','2027-02-03','2027-02-03')]
  let loads=0
  api.managerOperations.load=async()=>{loads++;return {rooms,bookings:rows,report:op().summarize(rooms,rows)}}
  const blobs=[], links=[]
  const originalCreate=globalThis.URL.createObjectURL, originalRevoke=globalThis.URL.revokeObjectURL
  URL.createObjectURL=blob=>{blobs.push(blob);return 'blob:test'}
  URL.revokeObjectURL=()=>{}
  dom.window.HTMLAnchorElement.prototype.click=function(){links.push(this.download)}
  const root=createRoot(document.getElementById('root'))
  const click=async(button)=>act(async()=>button.click())
  const button=(text)=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(text))
  async function apply(from,to){
    for(const [i,value] of [from,to].entries()) await act(async()=>{
      const field=document.querySelectorAll('.report-period-form input')[i]
      const setter=Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set
      setter.call(field,value)
      field.dispatchEvent(new dom.window.Event('input',{bubbles:true}))
      field.dispatchEvent(new dom.window.Event('change',{bubbles:true}))
    })
    await act(async()=>document.querySelector('.report-period-form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})))
  }
  try {
    await act(async()=>root.render(React.createElement(portal.default,{user:{email:'manager'},onLogout(){}})))
    await click(button('Báo cáo doanh thu'))
    await apply('2026-12-01','2026-12-02')
    assert.match(document.body.textContent,/1\/12\/2026.*2\/12\/2026/)
    assert.match(document.body.textContent,/DEC-A/)
    assert.doesNotMatch(document.body.textContent,/JAN/)
    await apply('2026-12-03','2026-12-01')
    assert.match(document.querySelector('[role="alert"]').textContent,/không hợp lệ/)
    assert.ok(document.body.textContent.includes('1/12/2026 – 2/12/2026'))
    for(const b of [...document.querySelectorAll('button')].filter(b=>b.textContent.includes('Xuất Excel'))) await click(b)
    assert.equal(links.length,2)
    assert.deepEqual(links,['bao-cao-doanh-thu_2026-12-01_2026-12-02.csv','bao-cao-doanh-thu_2026-12-01_2026-12-02.csv'])
    assert.equal(await blobs[0].text(),await blobs[1].text())
    const csv=await blobs[0].text();assert.match(csv,/DEC-A/);assert.match(csv,/DEC-B/);assert.doesNotMatch(csv,/JAN|WAIT|CANCEL/)
    const reload=button('Tải lại') || button('Làm mới')
    assert.ok(reload,'có nút tải lại dữ liệu')
    await click(reload);assert.ok(loads>=2)
    assert.ok(document.body.textContent.includes('1/12/2026 – 2/12/2026'))
    await click(button('Tổng quan'));await click(button('Báo cáo doanh thu'))
    assert.ok(document.body.textContent.includes('1/12/2026 – 2/12/2026'))
    await apply('2027-01-01','2027-01-01')
    assert.match(document.body.textContent,/JAN/);assert.doesNotMatch(document.body.textContent,/DEC-A/)
    await apply('2027-02-01','2027-02-28')
    assert.match(document.querySelector('.report-calculation-error').textContent,/dữ liệu đơn/)
    assert.equal(document.querySelector('[aria-label="Kỳ báo cáo"] [role="alert"]'),null)
    assert.ok(document.body.textContent.includes('1/1/2027 – 1/1/2027'))
    assert.match(document.body.textContent,/JAN/)
    await apply('2027-01-01','2027-01-01')
    assert.equal(document.querySelector('.report-calculation-error'),null)

  } finally {
    await act(async()=>root.unmount())
    api.managerOperations.load=originalLoad
    URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke
    dom.window.close()
    for(const[k,d]of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}
  }
})
