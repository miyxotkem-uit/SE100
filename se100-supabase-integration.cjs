const assert = require('node:assert/strict');
const test = require('node:test');

const projectThu = 'https://yfiryuxeubayzwihxgtx.supabase.co';

test('Supabase thử: RPC tìm phòng trả danh mục và lịch bận', async () => {
  const url = process.env.SE100_TEST_SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.SE100_TEST_SUPABASE_KEY?.trim();
  assert.equal(url, projectThu, 'SE100_TEST_SUPABASE_URL phải trỏ đến project thử của N02');
  assert.ok(key?.startsWith('sb_publishable_') || isAnonTestKey(key), 'Cần khóa công khai của project thử');

  const response = await fetch(new URL('/rest/v1/rpc/get_rooms_availability', projectThu), {
    method: 'POST',
    redirect: 'error',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(response.status, 200);
  const rooms = await response.json();
  assert.ok(Array.isArray(rooms) && rooms.length > 0);
  assert.ok(rooms.every((room) => room.id && Array.isArray(room.busy_ranges)));
});

function isAnonTestKey(key) {
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
    return payload.role === 'anon' && payload.ref === new URL(projectThu).hostname.split('.')[0];
  } catch {
    return false;
  }
}
