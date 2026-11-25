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
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.jwt() returns jsonb language sql stable as
        $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
      alter table storage.objects enable row level security;
      create table public.bookings(id uuid primary key default gen_random_uuid(),booking_code text unique,
        status text,created_at timestamptz,
        payment_method text,total_price numeric,deposit_paid numeric,receipt_url text,cancellation_reason text,
        deposit_percent integer,benefit text,room_id text,room_ids text[],check_in date,check_out date,
        actual_check_in timestamptz,actual_check_out timestamptz,
        refund_amount numeric default 0,refund_deduction numeric default 0);
      grant usage on schema public,auth,storage to anon,authenticated;
      grant select,insert,update,delete on storage.objects to anon,authenticated;
      grant select,update on bookings to anon,authenticated;
      grant select,update on bookings to service_role;
      grant execute on function auth.jwt() to anon,authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    `)
    await seed('LEGACY', 'cho_duyet_coc', 1, 300000)
    await db.query(`update bookings
      set receipt_url='legacy.pdf',refund_amount=150000,refund_deduction=150000
      where booking_code='LEGACY'`)
    await seed('CONFIRMED', 'da_dat', 1, 300000)
    const { rows: [legacySnapshot] } = await db.query(`select id,booking_code,receipt_url,
      deposit_paid,refund_amount,refund_deduction from bookings where booking_code='LEGACY'`)
    const migration = fs.readFileSync(path.resolve(__dirname, '../../src/infra/migrations/20261118_transfer_receipts.sql'), 'utf8')
    await check('migration dừng khi còn đơn cũ chưa gắn lại biên nhận', async () => {
      await assert.rejects(db.exec(migration), /đối soát và gắn lại biên nhận/)
      await db.exec('rollback')
      const { rows: [pending] } = await db.query("select deposit_paid,receipt_url from bookings where booking_code='LEGACY'")
      assert.equal(Number(pending.deposit_paid), 300000)
      assert.equal(pending.receipt_url, 'legacy.pdf')
    })
    const dataGuide = fs.readFileSync(path.resolve(__dirname, '../../docs/du-lieu.md'), 'utf8')
    const [snapshotSql] = dataGuide.match(/begin;\r?\nlock table public\.bookings[\s\S]*?\r?\ncommit;/)
    await db.exec(snapshotSql)
    await db.query("insert into storage.buckets (id,name,public) values ('booking-receipts','booking-receipts',false)")
    await db.query("insert into storage.objects values ('booking-receipts',$1)", [receipt('LEGACY')])
    await db.query("update bookings set receipt_url=$1 where booking_code='LEGACY'", [receipt('LEGACY')])
    await check('migration chạy được và chạy lại không lỗi', async () => { await db.exec(migration); await db.exec(migration) })
    await check('số tiền pending cũ được đưa về 0', async () => {
      const { rows: [pending] } = await db.query(`select deposit_paid,refund_amount,refund_deduction
        from bookings where booking_code='LEGACY'`)
      assert.deepEqual(Object.values(pending).map(Number), [0, 0, 0])
    })
    await check('bản sao giữ đúng dữ liệu pending cũ khi chạy lại migration', async () => {
      const { rows } = await db.query('select * from public.bookings_pre129_pending')
      assert.deepEqual(rows, [legacySnapshot])
    })
    await check('vai trò API không đọc được bản sao pending cũ', async () => {
      for (const role of ['anon', 'authenticated', 'service_role']) {
        const { rows: [acl] } = await db.query(
          "select has_table_privilege($1, 'public.bookings_pre129_pending', 'SELECT') as allowed", [role])
        assert.equal(acl.allowed, false)
      }
    })
    await check('quản lý duyệt được đơn cũ đã gắn lại tệp', async () => {
      await approve('LEGACY', 'manager', 1000000)
      const { rows: [approved] } = await db.query("select status,deposit_paid from bookings where booking_code='LEGACY'")
      assert.equal(approved.status, 'da_dat')
      assert.equal(Number(approved.deposit_paid), 1000000)
    })
    await check('hàm kiểm hold chỉ dùng trong policy Storage', async () => {
      const { rows: [acl] } = await db.query(`select to_regprocedure('public.receipt_upload_allowed(text)') as exposed,
        has_schema_privilege('anon', 'booking_receipts_private', 'USAGE') as schema_access`)
      assert.equal(acl.exposed, null)
      assert.equal(acl.schema_access, false)
    })
    // Các ca Storage bên dưới chỉ kiểm tệp phát sinh từ lượt đặt mới.
    await db.query("delete from storage.objects where name=$1", [receipt('LEGACY')])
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
    const finishPending = "update bookings set status='da_tra_phong' where booking_code=$1"
    const checkoutDenied = /Không đủ điều kiện kết thúc giữ lịch/
    const asScheduler = async (code) => {
      await db.exec('set role service_role')
      try {
        return await db.query(finishPending, [code])
      } finally {
        await db.exec('reset role')
      }
    }
    await db.exec(`
      with local_day as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as day)
      insert into bookings (booking_code,status,deposit_paid,deposit_percent,check_out,benefit,actual_check_in)
      select code,'cho_duyet_coc',0,percent,day + days_out,benefit,checked_in
      from local_day cross join (values
        ('FINISH-PENDING',100,-1,null,null::timestamptz),
        ('FINISH-AS-OWNER',100,-1,null,null),
        ('FUTURE-CHECKOUT',100,1,'tra_muon',null),
        ('PARTIAL-TRANSFER',30,-1,null,null),
        ('ALREADY-CHECKED-IN',100,-1,null,now())
      ) as fixture(code, percent, days_out, benefit, checked_in)
    `)
    await check('vai trò trình duyệt không kết thúc đơn chờ duyệt đã tới checkout', async () => {
      for (const [role, appRole] of [['anon', null], ['authenticated', 'manager']]) {
        await assert.rejects(asRole(role, appRole, finishPending, ['FINISH-PENDING']), checkoutDenied)
      }
      const { rows: [pending] } = await db.query("select status from bookings where booking_code='FINISH-PENDING'")
      assert.equal(pending.status, 'cho_duyet_coc')
    })
    await check('tác vụ nền chỉ kết thúc đơn khai 100% chưa nhận phòng khi đã tới checkout', async () => {
      for (const code of ['FUTURE-CHECKOUT', 'PARTIAL-TRANSFER', 'ALREADY-CHECKED-IN']) {
        await assert.rejects(asScheduler(code), checkoutDenied)
      }
      await asScheduler('FINISH-PENDING')
      await db.query(finishPending, ['FINISH-AS-OWNER'])
      const { rows: [finished] } = await db.query(`select status,deposit_paid,actual_check_in,actual_check_out
        from bookings where booking_code='FINISH-PENDING'`)
      assert.equal(finished.status, 'da_tra_phong')
      assert.equal(Number(finished.deposit_paid), 0)
      assert.equal(finished.actual_check_in, null)
      assert.equal(finished.actual_check_out, null)
    })
    await check('tác vụ nền chuyển đơn chờ duyệt khai 30% sang vắng mặt sau mốc 18 giờ', async () => {
      await db.exec(`insert into bookings (booking_code,status,deposit_paid,deposit_percent,check_in)
        values ('NO-SHOW','cho_duyet_coc',0,30,(now() at time zone 'Asia/Ho_Chi_Minh')::date - 1),
               ('STILL-HELD','cho_duyet_coc',0,30,(now() at time zone 'Asia/Ho_Chi_Minh')::date + 1)`)
      const markNoShow = "update bookings set status='no_show' where booking_code=$1 returning status"
      await assert.rejects(asRole('anon', null, markNoShow, ['NO-SHOW']), /Không đủ điều kiện chuyển vắng mặt/)
      await assert.rejects(asRole('service_role', null, markNoShow, ['STILL-HELD']), /Không đủ điều kiện chuyển vắng mặt/)
      const { rows: [ended] } = await asRole('service_role', null, markNoShow, ['NO-SHOW'])
      assert.equal(ended.status, 'no_show')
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
    await check('không duyệt biên nhận chỉ gồm ký tự trắng', async () => {
      await db.query(`insert into bookings (booking_code,status,deposit_paid,total_price,payment_method,receipt_url)
        values ('BLANK-RECEIPT','cho_duyet_coc',0,1000000,'bank',$1)`, [' \t\n '])
      await assert.rejects(approve('BLANK-RECEIPT', 'manager'), /Không đủ điều kiện duyệt/)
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
    await db.exec(`
      alter table storage.objects add column metadata jsonb, add column user_metadata jsonb, add column version text;
      create function storage.allow_only_operation(operation text) returns boolean language sql stable as
        $$ select current_setting('storage.test_operation', true) = operation $$;
    `)
    const currentMigration = fs.readFileSync(path.resolve(__dirname, '../../src/infra/migrations/20261125_current_booking_receipt.sql'), 'utf8')
    await check('#173: migration mới giữ quyền duyệt biên nhận UUID đang chờ', async () => {
      await db.exec(currentMigration)
      await approve('PENDING-GUARD', 'manager')
      const { rows: [bucket] } = await db.query("select file_size_limit,allowed_mime_types,public from storage.buckets where id='booking-receipts'")
      assert.equal(Number(bucket.file_size_limit), 10485760)
      assert.deepEqual(bucket.allowed_mime_types, ['image/jpeg', 'image/png', 'application/pdf'])
      assert.equal(bucket.public, false)
    })
    const firstId = '12345678-1234-1234-1234-123456789abc'
    const replacementId = '87654321-4321-4321-4321-fedcba987654'
    const overwrite = async (id, size = 100, type = 'image/png') => {
      await db.query("select set_config('storage.test_operation', 'object.upload', false)")
      return asRole('anon', null, `insert into storage.objects (bucket_id,name,metadata,user_metadata) values
        ('booking-receipts','CURRENT/receipt',$1::jsonb,$2::jsonb)
        on conflict (bucket_id,name) do update set metadata=excluded.metadata,user_metadata=excluded.user_metadata`,
      [JSON.stringify({ size, mimetype: type }), JSON.stringify({ receipt_upload_id: id })])
    }
    await seed('CURRENT')
    await check('#173: từ chối tệp vượt 10 MB và đường dẫn khác, giữ tệp trước khi thay lỗi', async () => {
      await overwrite(firstId, 10485760)
      await assert.rejects(overwrite(replacementId, 10485761), /vượt giới hạn dung lượng/)
      await assert.rejects(upload('CURRENT'), /row-level security/)
      const { rows } = await db.query("select user_metadata from storage.objects where name like 'CURRENT/%'")
      assert.deepEqual(rows, [{ user_metadata: { receipt_upload_id: firstId } }])
    })
    await check('#173: thay bằng định dạng khác, chỉ mã lượt mới được gửi', async () => {
      await overwrite(replacementId, 200, 'application/pdf')
      const { rows } = await db.query("select metadata,user_metadata from storage.objects where name like 'CURRENT/%'")
      assert.deepEqual(rows, [{ metadata: { size: 200, mimetype: 'application/pdf' }, user_metadata: { receipt_upload_id: replacementId } }])
      const submitCurrent = (id) => asRole('anon', null, `update bookings set status='cho_duyet_coc',
        receipt_url='CURRENT/receipt',receipt_upload_id=$1 where booking_code='CURRENT'`, [id])
      await assert.rejects(submitCurrent(firstId), /RECEIPT_UPLOAD_CHANGED/)
      await submitCurrent(replacementId)
      // Mô phỏng Storage hoàn tất upload bằng quyền nội bộ sau khi đơn đã được gửi.
      await assert.rejects(db.query("update storage.objects set version='late' where name='CURRENT/receipt'"), /không còn chờ thanh toán/)
      await approve('CURRENT', 'manager')
    })
    await check('#173: thao tác đọc, ký URL và liệt kê của khách không thấy tệp', async () => {
      await seed('READ')
      await asRole('anon', null, "insert into storage.objects(bucket_id,name) values ('booking-receipts','READ/receipt')")
      for (const operation of ['object.get_authenticated', 'object.sign', 'object.list']) {
        await db.query("select set_config('storage.test_operation', $1, false)", [operation])
        assert.deepEqual((await asRole('anon', null, "select name from storage.objects where name='READ/receipt'")).rows, [])
        assert.deepEqual((await asRole('authenticated', 'staff', "select name from storage.objects where name='READ/receipt'")).rows, [{ name: 'READ/receipt' }])
      }
    })
    console.log(`PostgreSQL offline: ${passed} passed, 0 failed. JWT/RLS giả lập; chưa kiểm Supabase thật.`)
  } finally { await db.close() }
}
main().catch((error) => { console.error(error); process.exitCode = 1 })
