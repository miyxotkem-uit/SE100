// #192: sau hai migration rooms, anon/authenticated chỉ đọc được rooms; ghi bị từ chối 42501; sync_rooms_snapshot vẫn chạy.
// Chạy: node tests/khac/rooms-quyen-ghi-pglite.cjs tmp/td02-pglite/node_modules/@electric-sql/pglite
const assert = require('node:assert/strict')
const { taoDb, asRole, migration } = require('./booking-guest-rpc-pglite.cjs')

async function main() {
  const db = await taoDb(process.argv[2])
  for (let i = 0; i < 2; i++) {
    await db.exec(migration('20261130_rooms_select_grant.sql'))
    await db.exec(migration('20261130_rooms_revoke_write.sql'))
  }
  const truoc = (await db.query('select count(*)::int n, md5(string_agg(to_jsonb(r)::text, \'\' order by id)) h from public.rooms r')).rows[0]
  const ghi = [
    "insert into public.rooms (id, name) values ('zz-test-192', 'x')",
    "update public.rooms set name = 'x' where id = 'nook1'",
    "delete from public.rooms where id = 'nook1'",
    'truncate public.rooms cascade',
  ]
  for (const role of ['anon', 'authenticated']) {
    const doc = await asRole(db, role, { role }, 'select id from public.rooms')
    assert.equal(doc.rows.length, truoc.n, `${role} đọc được rooms`)
    for (const sql of ghi) {
      await assert.rejects(asRole(db, role, { role }, sql), (e) => e.code === '42501', `${role}: ${sql}`)
    }
  }
  const sau = (await db.query('select count(*)::int n, md5(string_agg(to_jsonb(r)::text, \'\' order by id)) h from public.rooms r')).rows[0]
  assert.deepEqual(sau, truoc, 'rooms không đổi')
  const sync = await asRole(db, 'service_role', { role: 'service_role' },
    "select public.sync_rooms_snapshot(jsonb_build_array(to_jsonb(r)), now()) from public.rooms r where id = 'nook1'")
  assert.equal(sync.rows.length, 1, 'service role vẫn gọi được sync_rooms_snapshot')
  console.log('PASS rooms: đọc được, ghi bị 42501, sync_rooms_snapshot vẫn chạy')
}

main().catch((e) => { console.error('FAIL', e); process.exit(1) })
