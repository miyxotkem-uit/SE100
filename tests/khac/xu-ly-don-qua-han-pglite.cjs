// #131: PostgreSQL WASM cục bộ cho hàm public.xu_ly_don_qua_han, không kết nối Supabase.
// Dùng chung cho xu-ly-don-qua-han-postgres.cjs và xu-ly-don-qua-han-so-sanh.cjs (mẫu: tests/support/transfer-receipts-postgres.cjs).
const fs = require('node:fs')
const path = require('node:path')

const migration = (ten) => fs.readFileSync(path.resolve(__dirname, '../../src/infra/migrations', ten), 'utf8')

// guard_manager_transfer phải có để chứng minh đường chạy nền vượt được trigger với đơn cho_duyet_coc.
async function taoDb(pglitePath) {
  if (!pglitePath) throw new Error('Cần đường dẫn package PGlite dùng cho kiểm thử offline')
  const { PGlite } = require(path.resolve(pglitePath))
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage;
    create function auth.jwt() returns jsonb language sql stable as
      $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
    create table public.bookings(id uuid primary key default gen_random_uuid(),booking_code text unique,
      room_id text,room_ids text[],guest_phone text,status text,created_at timestamptz,
      payment_method text,total_price numeric,deposit_paid numeric,receipt_url text,
      deposit_percent integer,benefit text,check_in date,check_out date,
      actual_check_in timestamptz,actual_check_out timestamptz,
      cancelled_at timestamptz,cancellation_reason text,
      refund_amount numeric default 0,refund_deduction numeric default 0,refund_status text default 'chua_yeu_cau');
    grant usage on schema public,auth,storage to anon,authenticated;
    grant select,update on bookings to anon,authenticated,service_role;
  `)
  await db.exec(migration('20261118_transfer_receipts.sql'))
  await db.exec(migration('20261124_xu_ly_don_qua_han.sql'))
  return db
}

const DON_MAU = {
  booking_code: 'BK-131', room_id: 'nook1', room_ids: ['nook1'], guest_phone: '0900000000',
  status: 'da_dat', created_at: '2026-11-01T10:00:00+07:00', payment_method: 'vnpay',
  total_price: 2_400_000, deposit_paid: 720_000, deposit_percent: 30, benefit: null,
  check_in: '2026-11-10', check_out: '2026-11-12', receipt_url: null, refund_amount: 0, refund_status: 'chua_yeu_cau',
}

async function gieo(db, thayDoi = {}) {
  const don = { ...DON_MAU, ...thayDoi }
  const cot = Object.keys(don)
  await db.query(`insert into public.bookings (${cot.join(',')}) values (${cot.map((_, i) => `$${i + 1}`).join(',')})`,
    Object.values(don))
  return don
}

const chay = async (db, now) => (await db.query('select * from public.xu_ly_don_qua_han($1)', [now])).rows
const docDon = async (db, ma) => (await db.query('select * from public.bookings where booking_code = $1', [ma])).rows[0]

module.exports = { taoDb, gieo, chay, docDon, DON_MAU, migration }
