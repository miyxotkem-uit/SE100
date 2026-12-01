// #206: thu hồi EXECUTE của PUBLIC/anon/authenticated và cố định search_path cho ba hàm lạ; không có hàm thì no-op; giữ nguyên thân hàm và hàm khác.
// Chạy: node tests/khac/thu-hoi-ham-la-pglite.cjs tmp/td02-pglite/node_modules/@electric-sql/pglite
const assert = require('node:assert/strict')
const { taoDb, migration } = require('./booking-guest-rpc-pglite.cjs')

const BA_HAM = [
  'validate_booking_claim',
  'release_booking_claims',
  'log_initial_booking',
]

async function main() {
  const mig = migration('20261201_thu_hoi_ham_la.sql')

  // a. CSDL sạch: áp migration 2 lần không lỗi, ba hàm vẫn chưa tồn tại
  const db = await taoDb(process.argv[2])
  for (let i = 0; i < 2; i++) {
    await db.exec(mig)
  }
  for (const ten of BA_HAM) {
    const r = await db.query("select to_regprocedure($1) as p", [`public.${ten}()`])
    assert.equal(r.rows[0].p, null, `${ten} chưa tồn tại trên CSDL sạch`)
  }

  // Ghi nhận proacl của hàm đối chứng trước khi áp migration trên hàm giả
  const doiChungTruoc = (await db.query(
    "select proacl::text as acl from pg_proc where oid = to_regprocedure('public.sync_rooms_snapshot(jsonb, timestamptz)')"
  )).rows[0]
  assert.ok(doiChungTruoc, 'hàm đối chứng sync_rooms_snapshot tồn tại')

  // b. Tạo 3 hàm giả với chữ ký giống production và cấp quyền cho public, anon, authenticated, service_role
  for (const ten of BA_HAM) {
    await db.exec(`
      create function public.${ten}() returns trigger
      language plpgsql as $$ begin return new; end $$;
      grant execute on function public.${ten}() to public, anon, authenticated, service_role;
    `)
    const truoc = (await db.query(
      "select has_function_privilege('anon', $1, 'execute') as ok",
      [`public.${ten}()`]
    )).rows[0]
    assert.equal(truoc.ok, true, `${ten}: anon có quyền execute trước migration`)
  }

  // c. Lưu md5(prosrc), áp migration 2 lần, kiểm tra quyền, search_path, md5(prosrc), proacl
  const md5Truoc = {}
  for (const ten of BA_HAM) {
    const r = await db.query(
      "select md5(prosrc) as h from pg_proc where oid = to_regprocedure($1)",
      [`public.${ten}()`]
    )
    md5Truoc[ten] = r.rows[0].h
  }

  for (let i = 0; i < 2; i++) {
    await db.exec(mig)
  }

  for (const ten of BA_HAM) {
    const sig = `public.${ten}()`
    const priv = (await db.query(
      `select
        has_function_privilege('anon', $1, 'execute') as anon_ok,
        has_function_privilege('authenticated', $1, 'execute') as auth_ok,
        has_function_privilege('service_role', $1, 'execute') as sr_ok,
        proconfig,
        md5(prosrc) as h,
        proacl::text as acl
      from pg_proc where oid = to_regprocedure($1)`,
      [sig]
    )).rows[0]

    assert.equal(priv.anon_ok, false, `${ten}: anon bị thu hồi execute`)
    assert.equal(priv.auth_ok, false, `${ten}: authenticated bị thu hồi execute`)
    assert.equal(priv.sr_ok, true, `${ten}: service_role giữ nguyên execute`)
    assert.ok(
      Array.isArray(priv.proconfig) && priv.proconfig.includes('search_path=""'),
      `${ten}: proconfig chứa search_path=""`
    )
    assert.equal(priv.h, md5Truoc[ten], `${ten}: md5(prosrc) không đổi`)
    assert.ok(
      priv.acl !== null && !priv.acl.split(',').some((e) => e.replace(/^\{|\}$/g, '').startsWith('=')),
      `${ten}: proacl không chứa mục PUBLIC (=X/)`
    )
  }

  // d. Hàm đối chứng không bị ảnh hưởng
  const doiChungSau = (await db.query(
    "select proacl::text as acl from pg_proc where oid = to_regprocedure('public.sync_rooms_snapshot(jsonb, timestamptz)')"
  )).rows[0]
  assert.equal(doiChungSau.acl, doiChungTruoc.acl, 'sync_rooms_snapshot giữ nguyên proacl')

  console.log('PASS thu-hoi-ham-la: no-op khi vắng mặt, thu hồi PUBLIC/anon/authenticated, giữ service_role và thân hàm')
}

main().catch((e) => { console.error('FAIL', e); process.exit(1) })
