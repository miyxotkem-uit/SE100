// Bộ đôi thử nghiệm cho query API; không đọc .env, không mở kết nối mạng.
const { randomUUID } = require('node:crypto');
const tables = {
  rooms: [
    { id: 'nook1', name: 'Nook 1', price: 1200000, max_guests: 3, amenities: ['Wifi'] },
    { id: 'nook2', name: 'Nook 2', price: 1400000, max_guests: 4, amenities: ['Wifi'] },
  ],
  bookings: [],
};
class Query {
  constructor(table) { this.table = table; this.filters = []; this.action = 'select'; }
  select() { return this; }
  insert(rows) { this.action = 'insert'; this.rows = rows; return this; }
  update(values) { this.action = 'update'; this.values = values; return this; }
  upsert(rows) { this.action = 'upsert'; this.rows = rows; return this; }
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
      } else if (this.action === 'upsert') {
        matched = this.rows.map(r => {
          const cu = tables[this.table].find(x => x.id === r.id);
          if (cu) return Object.assign(cu, r);
          tables[this.table].push({ ...r });
          return r;
        });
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
// Mô phỏng sync_rooms_snapshot (migration 20261118): tính trên bản chép, chỉ thay bảng khi mọi bước xong.
async function rpc(name, args) {
  if (name !== 'sync_rooms_snapshot') throw new Error('RPC chưa được mô phỏng: ' + name);
  const { p_rooms: rows, p_fetched_at: fetchedAt } = args;
  if (!Array.isArray(rows) || !rows.length) return { data: null, error: { message: 'TD07_SYNC_EMPTY' } };
  const next = structuredClone(tables.rooms);
  for (const r of rows) {
    const cu = next.find(x => x.id === r.id);
    if (cu) Object.assign(cu, r, { fetched_at: fetchedAt }); else next.push({ ...r, fetched_at: fetchedAt });
  }
  const ids = new Set(rows.map(r => r.id));
  const removed = next.filter(x => !ids.has(x.id)).map(x => { Object.assign(x, { is_active: false, fetched_at: fetchedAt }); return x.id; }).sort();
  tables.rooms = next;
  return { data: removed, error: null };
}
const path = require.resolve('../../src/infra/supabaseClient');
require.cache[path] = { id: path, filename: path, loaded: true, exports: { supabase: { from: table => new Query(table), rpc } } };
