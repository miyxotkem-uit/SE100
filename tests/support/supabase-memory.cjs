// Bộ đôi thử nghiệm cho query API; không đọc .env, không mở kết nối mạng.
const { randomUUID } = require('node:crypto');
const tables = {
  // TD-07: fetched_at = BAT_DAU (10:00 +07) để các ca đặt lúc 10:00–11:00 còn trong 1 giờ.
  rooms: [
    { id: 'nook1', name: 'Nook 1', price: 1200000, max_guests: 3, amenities: ['Wifi'], fetched_at: '2026-11-01T03:00:00.000Z' },
    { id: 'nook2', name: 'Nook 2', price: 1400000, max_guests: 4, amenities: ['Wifi'], fetched_at: '2026-11-01T03:00:00.000Z' },
  ],
  bookings: [],
};
class Query {
  constructor(table) { this.table = table; this.filters = []; this.action = 'select'; }
  select() { return this; }
  insert(rows) { this.action = 'insert'; this.rows = rows; return this; }
  update(values) { this.action = 'update'; this.values = values; return this; }
  delete() { this.action = 'delete'; return this; }
  eq(key, value) { this.filters.push(r => r[key] === value); return this; }
  gt(key, value) { this.filters.push(r => r[key] > value); return this; }
  is(key, value) { this.filters.push(r => (r[key] ?? null) === value); return this; }
  in(key, values) { this.filters.push(r => values.includes(r[key])); return this; }
  or(expression) {
    const roomId = expression.match(/room_id\.eq\.([^,]+)/)?.[1];
    if (!roomId) throw new Error('Query OR chưa được mô phỏng: ' + expression);
    this.filters.push(r => r.room_id === roomId || r.room_ids?.includes(roomId));
    return this;
  }
  order(key, { ascending = true } = {}) { this.sort = { key, ascending }; return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; return this; }
  then(resolve, reject) {
    return Promise.resolve().then(() => {
      let matched = tables[this.table].filter(r => this.filters.every(f => f(r)));
      if (this.action === 'insert') {
        matched = this.rows.map(r => ({ id: randomUUID(), created_at: new Date().toISOString(), ...r }));
        tables[this.table].push(...matched);
      } else if (this.action === 'update') {
        matched.forEach(r => Object.assign(r, this.values));
      } else if (this.action === 'delete') {
        tables[this.table] = tables[this.table].filter(r => !matched.includes(r));
      }
      if (this.sort) {
        const { key, ascending } = this.sort;
        matched.sort((a, b) => String(a[key]).localeCompare(String(b[key])) * (ascending ? 1 : -1));
      }
      return { data: structuredClone(this.one ? matched[0] ?? null : matched), error: null };
    }).then(resolve, reject);
  }
}
// Mô phỏng confirm_booking_cancel_refund (migration 20261209, #221); quyền manager kiểm ở tests/khac/cancel-refund-postgres.cjs.
function confirmCancelRefund({ p_booking_id: id, p_transaction_code: code }) {
  const fail = message => ({ data: null, error: { message } });
  const transaction = String(code ?? '').trim();
  if (!transaction) return fail('INVALID_REFUND');
  const b = tables.bookings.find(r => r.id === id);
  if (!b) return fail('BOOKING_NOT_FOUND');
  if (b.status !== 'da_huy') return fail('INVALID_REFUND_STATUS');
  if (['da_hoan_tien', 'refunded'].includes(b.refund_status) || String(b.refund_transaction_code ?? '').trim()) return fail('REFUND_ALREADY_COMPLETED');
  if (!(Number(b.refund_amount) > 0)) return fail('NO_REFUND_AMOUNT');
  if (!['da_tiep_nhan_tai_khoan', 'da_nhan_tai_khoan'].includes(b.refund_status)) return fail('REFUND_ACCOUNT_NOT_RECEIVED');
  Object.assign(b, { refund_status: 'da_hoan_tien', refund_completed_at: new Date().toISOString(), refund_transaction_code: transaction });
  return { data: { booking_id: id, refund_status: 'da_hoan_tien' }, error: null };
}
// Mô phỏng sync_rooms_snapshot (migration 20261118): tính trên bản chép, chỉ thay bảng khi mọi bước xong.
async function rpc(name, args) {
  if (name === 'confirm_booking_cancel_refund') return confirmCancelRefund(args);
  if (name !== 'sync_rooms_snapshot') throw new Error('RPC chưa được mô phỏng: ' + name);
  const { p_rooms: rows, p_fetched_at: fetchedAt } = args;
  if (!Array.isArray(rows) || !rows.length) return { data: null, error: { message: 'TD07_SYNC_EMPTY' } };
  const next = structuredClone(tables.rooms);
  for (const r of rows) {
    const cu = next.find(x => x.id === r.id);
    if (cu) Object.assign(cu, r, { fetched_at: fetchedAt }); else next.push({ ...r, fetched_at: fetchedAt });
  }
  const ids = new Set(rows.map(r => r.id));
  const removed = next.filter(x => x.is_active !== false && !ids.has(x.id)).map(x => { Object.assign(x, { is_active: false, fetched_at: fetchedAt }); return x.id; }).sort();
  tables.rooms = next;
  return { data: removed, error: null };
}
const path = require.resolve('../../src/infra/supabaseClient');
require.cache[path] = { id: path, filename: path, loaded: true, exports: { supabase: { from: table => new Query(table), rpc } } };
