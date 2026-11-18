// PostgreSQL WASM cục bộ, không kết nối Supabase. Truyền đường dẫn package PGlite đã cài ngoài kho.
// node tests/support/transfer-receipts-postgres.cjs <đường-dẫn-package-@electric-sql/pglite>
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

async function main() {
  if (!process.argv[2]) throw new Error('Cần đường dẫn package PGlite dùng cho kiểm thử offline')
  const { PGlite } = require(path.resolve(process.argv[2]))
  const db = new PGlite()
  let passed = 0
  const check = async (label, run) => { await run(); passed++; console.log(`PASS ${label}`) }
  const receipt = (code) => `${code}/12345678-1234-1234-1234-123456789abc.pdf`
  const asRole = async (role, appRole, sql, params = []) => {
    await db.exec(`set role ${role}`)
    try {
      await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ app_metadata: { role: appRole } })])
      return await db.query(sql, params)
    } finally { await db.exec('reset role') }
  }
  const seed = async (code, status = 'cho_thanh_toan', ageMinutes = 1, paid = 0) => {
    await db.query(`insert into public.bookings
      (booking_code,status,created_at,payment_method,total_price,deposit_paid,receipt_url)
      values ($1,$2,now()-($3::text || ' minutes')::interval,'bank',1000000,$4,$5)`,
    [code, status, ageMinutes, paid, status === 'cho_duyet_coc' ? receipt(code) : null])
  }
  const upload = (code) => asRole('anon', null, 'insert into storage.objects(bucket_id,name) values ($1,$2)', ['booking-receipts', receipt(code)])
  const submit = (code) => asRole('anon', null, "update bookings set status='cho_duyet_coc',receipt_url=$2 where booking_code=$1", [code, receipt(code)])
  const approve = (code, role, paid = 300000) => asRole(role === 'anon' ? 'anon' : 'authenticated', role,
    "update bookings set status='da_dat',deposit_paid=$2 where booking_code=$1", [code, paid])
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create function auth.jwt() returns jsonb language sql stable as
        $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
      alter table storage.objects enable row level security;
      create table public.bookings(booking_code text primary key,status text,created_at timestamptz,
        payment_method text,total_price numeric,deposit_paid numeric,receipt_url text,cancellation_reason text,
        deposit_percent integer,benefit text,room_id text,room_ids text[],check_in date,check_out date,
        refund_amount numeric default 0,refund_deduction numeric default 0);
      grant usage on schema public,auth,storage to anon,authenticated;
      grant select,insert,update,delete on storage.objects to anon,authenticated;
      grant select,update on bookings to anon,authenticated;
      grant execute on function auth.jwt() to anon,authenticated;
    `)
    await seed('LEGACY', 'cho_duyet_coc', 1, 300000)
    const migration = fs.readFileSync(path.resolve(__dirname, '../../src/infra/migrations/20261118_transfer_receipts.sql'), 'utf8')
    await check('migration chạy được và chạy lại không lỗi', async () => { await db.exec(migration); await db.exec(migration) })
    await check('số tiền pending cũ được đưa về 0', async () => {
      assert.equal(Number((await db.query("select deposit_paid from bookings where booking_code='LEGACY'")).rows[0].deposit_paid), 0)
    })
    await seed('VALID')
    await check('khách upload vào hold còn hạn', () => upload('VALID'))
    await check('khách không đọc được tệp, kể cả tệp mình upload', async () => {
      assert.equal((await asRole('anon', null, 'select * from storage.objects')).rows.length, 0)
      assert.equal((await asRole('authenticated', 'customer', 'select * from storage.objects')).rows.length, 0)
    })
    await check('staff và manager đọc được biên nhận', async () => {
      for (const role of ['staff', 'manager']) assert.equal((await asRole('authenticated', role, 'select * from storage.objects')).rows.length, 1)
    })
    await check('khách không ghi đè hoặc xóa được tệp', async () => {
      await asRole('anon', null, "update storage.objects set name='changed'")
      await asRole('anon', null, 'delete from storage.objects')
      assert.equal((await db.query('select name from storage.objects')).rows[0].name, receipt('VALID'))
    })
    await seed('EXPIRED', 'cho_thanh_toan', 16)
    await seed('BOUNDARY', 'cho_thanh_toan', 15)
    await check('hold quá hạn và đúng mốc 15 phút không upload được', async () => {
      await assert.rejects(upload('EXPIRED'), /row-level security/)
      await assert.rejects(upload('BOUNDARY'), /row-level security/)
      await assert.rejects(upload('UNKNOWN'), /row-level security/)
    })
    await check('gửi biên nhận giữ tiền bằng 0 và chuyển trạng thái chuẩn', async () => {
      await submit('VALID')
      const row = (await db.query("select * from bookings where booking_code='VALID'")).rows[0]
      assert.equal(row.status, 'cho_duyet_coc'); assert.equal(Number(row.deposit_paid), 0)
    })
    await check('không thay biên nhận trong lúc chờ duyệt', async () => {
      await assert.rejects(asRole('anon', null, "update bookings set receipt_url='fake.pdf' where booking_code='VALID'"), /Không được sửa biên nhận/)
    })
    await check('staff và khách không duyệt được, không đổi trạng thái', async () => {
      await assert.rejects(approve('VALID', 'staff'), /Không đủ điều kiện duyệt/)
      await assert.rejects(approve('VALID', 'anon'), /Không đủ điều kiện duyệt/)
      assert.equal((await db.query("select status from bookings where booking_code='VALID'")).rows[0].status, 'cho_duyet_coc')
    })
    await check('quản lý không duyệt sai số tiền hoặc đổi tổng giá', async () => {
      await assert.rejects(approve('VALID', 'manager', 400000), /Không đủ điều kiện duyệt/)
      await assert.rejects(asRole('authenticated', 'manager', "update bookings set status='da_dat',total_price=500000,deposit_paid=150000 where booking_code='VALID'"), /Không được sửa biên nhận/)
    })
    await check('quản lý duyệt đúng 30% và ghi tiền khi duyệt', async () => {
      await approve('VALID', 'manager')
      const row = (await db.query("select status,deposit_paid,deposit_percent from bookings where booking_code='VALID'")).rows[0]
      assert.equal(row.status, 'da_dat'); assert.equal(Number(row.deposit_paid), 300000)
      assert.equal(row.deposit_percent, 30)
    })
    await seed('FULL'); await upload('FULL'); await submit('FULL')
    await check('quản lý duyệt đúng 100% và tỷ lệ khớp tiền thực nhận', async () => {
      await approve('FULL', 'manager', 1000000)
      assert.equal((await db.query("select deposit_percent from bookings where booking_code='FULL'")).rows[0].deposit_percent, 100)
    })
    await seed('REJECT'); await upload('REJECT'); await submit('REJECT')
    const rejectSql = "update bookings set status='da_huy',cancellation_reason='Quản lý từ chối chuyển khoản' where booking_code='REJECT'"
    await check('chỉ quản lý được từ chối chuyển khoản', async () => {
      await assert.rejects(asRole('authenticated', 'staff', rejectSql), /Không đủ điều kiện từ chối/)
      await assert.rejects(asRole('anon', null, "update bookings set status='da_huy',cancellation_reason='Biên nhận không hợp lệ' where booking_code='REJECT'"), /Không đủ điều kiện từ chối/)
      await asRole('authenticated', 'manager', rejectSql)
      const row = (await db.query("select * from bookings where booking_code='REJECT'")).rows[0]
      assert.equal(row.status, 'da_huy'); assert.equal(Number(row.refund_amount), 0)
    })
    await seed('REFUND'); await upload('REFUND'); await submit('REFUND')
    await check('không hoàn hoặc khấu trừ tiền chưa xác minh', async () => {
      await assert.rejects(asRole('anon', null, "update bookings set status='da_huy',refund_amount=300000 where booking_code='REFUND'"), /Không hoàn khoản chuyển/)
      await assert.rejects(asRole('anon', null, "update bookings set status='da_huy',refund_deduction=300000 where booking_code='REFUND'"), /Không hoàn khoản chuyển/)
    })
    await seed('MISSING')
    await check('không tiếp nhận đường dẫn chưa upload hoặc tự ghi tiền lúc gửi', async () => {
      await assert.rejects(submit('MISSING'), /Không đủ điều kiện tiếp nhận/)
      await upload('MISSING')
      await assert.rejects(asRole('anon', null, "update bookings set status='cho_duyet_coc',receipt_url=$1,deposit_paid=300000 where booking_code='MISSING'", [receipt('MISSING')]), /Không đủ điều kiện tiếp nhận/)
    })
    await check('không duyệt từ cho_thanh_toan và không tiếp nhận sau hạn', async () => {
      await assert.rejects(approve('MISSING', 'manager'), /Không đủ điều kiện duyệt/)
      await db.query("insert into storage.objects values ('booking-receipts',$1)", [receipt('EXPIRED')])
      await assert.rejects(submit('EXPIRED'), /Không đủ điều kiện tiếp nhận/)
    })
    await seed('NULL-STATUS', null)
    await db.query("update bookings set receipt_url=$1 where booking_code='NULL-STATUS'", [receipt('NULL-STATUS')])
    await db.query("insert into storage.objects values ('booking-receipts',$1)", [receipt('NULL-STATUS')])
    await check('trạng thái NULL không vượt được bước gửi và duyệt cọc', async () => {
      await assert.rejects(approve('NULL-STATUS', 'manager'), /Không đủ điều kiện duyệt/)
      await assert.rejects(submit('NULL-STATUS'), /Không đủ điều kiện tiếp nhận/)
    })
    await seed('PENDING-GUARD'); await upload('PENDING-GUARD'); await submit('PENDING-GUARD')
    await check('pending không được ghi tiền hoàn hoặc đi vòng qua trạng thái NULL', async () => {
      await assert.rejects(asRole('anon', null, "update bookings set refund_amount=300000 where booking_code='PENDING-GUARD'"), /Không hoàn khoản chuyển/)
      await assert.rejects(asRole('anon', null, "update bookings set status=null where booking_code='PENDING-GUARD'"), /trạng thái chờ duyệt/)
      await assert.rejects(asRole('anon', null, "update bookings set status=null,receipt_url='fake.pdf' where booking_code='PENDING-GUARD'"), /Không được sửa biên nhận/)
    })
    await check('không đổi mã, ngày lưu trú, phòng hoặc thời điểm tạo của đơn chờ duyệt', async () => {
      await assert.rejects(asRole('anon', null, "update bookings set booking_code='CHANGED' where booking_code='PENDING-GUARD'"), /Không được sửa biên nhận/)
      await assert.rejects(asRole('anon', null, "update bookings set created_at=now() where booking_code='PENDING-GUARD'"), /Không được sửa biên nhận/)
      await assert.rejects(asRole('anon', null, "update bookings set check_in=current_date,room_id='ROOM' where booking_code='PENDING-GUARD'"), /Không được sửa biên nhận/)
    })
    console.log(`PostgreSQL offline: ${passed} passed, 0 failed. JWT/RLS giả lập; chưa kiểm Supabase thật.`)
  } finally { await db.close() }
}
main().catch((error) => { console.error(error); process.exitCode = 1 })
