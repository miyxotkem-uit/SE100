// #132: PostgreSQL WASM cục bộ cho các RPC khách của migration 20261128_booking_guest_rpc.sql.
// Không kết nối Supabase. Truyền đường dẫn package @electric-sql/pglite.
const fs = require('node:fs')
const path = require('node:path')

const migration = (ten) => fs.readFileSync(path.resolve(__dirname, '../../src/infra/migrations', ten), 'utf8')
const readSchema = () => fs.readFileSync(path.resolve(__dirname, '../../src/infra/schema.sql'), 'utf8')

async function taoDb(pglitePath) {
  if (!pglitePath) throw new Error('Cần đường dẫn package PGlite dùng cho kiểm thử offline')
  const resolved = path.resolve(pglitePath)
  const { PGlite } = require(resolved)
  const { btree_gist } = require(path.join(resolved, 'dist/contrib/btree_gist.cjs'))
  const db = new PGlite({ extensions: { btree_gist } })

  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema if not exists extensions;
    create schema auth;
    create schema storage;

    create table auth.users (
      id uuid primary key,
      raw_app_meta_data jsonb default '{}'::jsonb
    );

    create function auth.jwt() returns jsonb language sql stable as
      $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;

    create function auth.uid() returns uuid language sql stable as
      $$select nullif(auth.jwt() ->> 'sub', '')::uuid$$;

    create table storage.buckets (
      id text primary key,
      name text,
      public boolean,
      file_size_limit bigint,
      allowed_mime_types text[]
    );

    create table storage.objects (
      bucket_id text,
      name text,
      metadata jsonb,
      user_metadata jsonb,
      version text,
      primary key (bucket_id, name)
    );
    alter table storage.objects enable row level security;

    create function storage.allow_only_operation(operation text) returns boolean language sql stable as
      $$select current_setting('storage.test_operation', true) = operation$$;

    grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
    grant select, insert, update, delete on storage.objects to anon, authenticated;
    grant execute on function auth.jwt() to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  `)

  // Chạy phần CREATE TABLE, dữ liệu mẫu phòng, RLS và ALTER TABLE của schema.sql.
  await db.exec(readSchema())
  await db.exec(`
    grant select on public.rooms to anon, authenticated, service_role;
    grant select, insert, update, delete on public.bookings to anon, authenticated, service_role;
  `)

  for (const file of [
    '20261028_booking_additional_fee.sql',
    '20261029_manager_access.sql',
    '20261029_refund_account_once.sql',
    '20261103_booking_open_limit.sql',
    '20261104_booking_expire_holds.sql',
    '20261108_td02_kiem_chuoi_trang.sql',
    '20261118_booking_no_overlap.sql',
    '20261118_rooms_ban_sao.sql',
    '20261118_staff_booking_settlement.sql',
    '20261118_staff_booking_settlement_guard.sql',
    '20261118_transfer_receipts.sql',
    '20261125_current_booking_receipt.sql',
    '20261128_booking_guest_rpc.sql',
  ]) {
    await db.exec(migration(file))
  }

  return db
}

async function asRole(db, role, claims, sql, params = []) {
  await db.exec(`set role ${role}`)
  try {
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims || {})])
    return await db.query(sql, params)
  } finally {
    await db.exec('reset role')
  }
}

module.exports = { taoDb, asRole, migration }
