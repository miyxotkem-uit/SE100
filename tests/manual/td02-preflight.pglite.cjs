// Chạy thủ công với @electric-sql/pglite 0.5.15 theo tests/manual/README.md.
// Dùng PostgreSQL WASM trong bộ nhớ, không kết nối CSDL thật.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { PGlite } = require('@electric-sql/pglite')
const sql = fs.readFileSync(process.env.TD02_PREFLIGHT_SQL || 'src/infra/migrations/20261103_booking_open_limit.sql', 'utf8')
const expire = fs.readFileSync('src/infra/migrations/20261104_booking_expire_holds.sql', 'utf8')
const whitespace = fs.readFileSync('src/infra/migrations/20261108_td02_kiem_chuoi_trang.sql', 'utf8')

async function setup(rows) {
  const db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
    create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
    create table public.bookings(id uuid primary key default gen_random_uuid(),booking_code text,guest_phone text,status text,created_at timestamptz default now(),receipt_url text,cancelled_at timestamptz,cancellation_reason text,refund_amount numeric,refund_status text);`)
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    await db.query('insert into public.bookings(booking_code,guest_phone,status,created_at,receipt_url) values($1,$2,$3,$4,$5)', [
      `TEST-${i}`, '0999000001', row.status, row.createdAt, row.receipt ?? null,
    ])
  }
  return db
}
const old = new Date(Date.now() - 60 * 60 * 1000).toISOString()
const recent = new Date().toISOString()

test('Preflight: 4 hold đã hết hạn không biên nhận không chặn cài đặt; trigger dọn khi tạo đơn', async () => {
  const db = await setup(Array.from({ length: 4 }, () => ({ status: 'cho_thanh_toan', createdAt: old })))
  try {
    await db.exec(sql)
    await db.exec(expire)
    await db.exec(whitespace)
    await db.query("insert into public.bookings(booking_code,guest_phone,status) values('NEW','0999000001','cho_thanh_toan')")
    const result = await db.query("select status,count(*)::int as n from public.bookings group by status order by status")
    assert.deepEqual(result.rows, [{ status: 'cho_thanh_toan', n: 1 }, { status: 'da_huy', n: 4 }])
  } finally { await db.close() }
})

test('Preflight: hold quá hạn có receipt chỉ tab/newline được bỏ qua và dọn sau migration cuối', async () => {
  const db = await setup(Array.from({ length: 4 }, () => ({ status: 'cho_thanh_toan', createdAt: old, receipt: ' \t\n ' })))
  try {
    await db.exec(sql)
    await db.exec(expire)
    await db.exec(whitespace)
    await db.query("insert into public.bookings(booking_code,guest_phone,status) values('NEW','0999000001','cho_thanh_toan')")
    const result = await db.query("select count(*)::int as n from public.bookings where status='da_huy'")
    assert.equal(result.rows[0].n, 4)
  } finally { await db.close() }
})

test('Preflight: hold quá hạn có biên nhận vẫn tính và làm migration dừng', async () => {
  const db = await setup(Array.from({ length: 4 }, () => ({ status: 'cho_thanh_toan', createdAt: old, receipt: 'receipt.png' })))
  try {
    await assert.rejects(db.exec(sql), /TD02_PREFLIGHT_LIMIT/)
    await db.exec('rollback')
    const result = await db.query("select count(*)::int as n from information_schema.columns where table_schema='public' and table_name='bookings' and column_name='admin_override_code'")
    assert.equal(result.rows[0].n, 0)
  } finally { await db.close() }
})

test('Preflight: không bỏ qua hold thiếu created_at khi không biết đã hết hạn', async () => {
  const db = await setup(Array.from({ length: 4 }, () => ({ status: 'cho_thanh_toan', createdAt: null })))
  try { await assert.rejects(db.exec(sql), /TD02_PREFLIGHT_LIMIT/) }
  finally { await db.close() }
})

test('Preflight: 3 đơn da_dat cùng 1 hold còn hạn vẫn bị chặn', async () => {
  const db = await setup([
    ...Array.from({ length: 3 }, () => ({ status: 'da_dat', createdAt: old })),
    { status: 'cho_thanh_toan', createdAt: recent },
  ])
  try { await assert.rejects(db.exec(sql), /TD02_PREFLIGHT_LIMIT/) }
  finally { await db.close() }
})

test('Preflight: 4 đơn đang mở nhưng SĐT sai thì lỗi định dạng trước', async () => {
  const db = await setup(Array.from({ length: 4 }, () => ({ status: 'cho_thanh_toan', createdAt: old })))
  try {
    await db.query("update public.bookings set guest_phone='invalid'")
    await assert.rejects(db.exec(sql), /TD02_PREFLIGHT_PHONE/)
  } finally { await db.close() }
})

test('Preflight: 3 đơn thật cộng hold hết hạn cài được, nhưng đơn tạo thêm không mã vẫn bị từ chối', async () => {
  const db = await setup([
    ...Array.from({ length: 3 }, () => ({ status: 'da_dat', createdAt: old })),
    { status: 'cho_thanh_toan', createdAt: old },
  ])
  try {
    await db.exec(sql)
    await db.exec(expire)
    await db.exec(whitespace)
    await assert.rejects(db.query("insert into public.bookings(booking_code,guest_phone,status) values('NEW','0999000001','cho_thanh_toan')"), /TD02_LIMIT_3/)
    const result = await db.query("select count(*)::int as n from public.bookings where status='da_dat'")
    assert.equal(result.rows[0].n, 3)
  } finally { await db.close() }
})
