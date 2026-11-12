const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// Trigger chỉ chạy được trên PostgreSQL; test này kiểm bản định nghĩa cuối cùng của mỗi hàm theo thứ tự migration.
const dir = path.join(__dirname, '../../src/infra/migrations')
const sql = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')

function banCuoi(ten) {
  const parts = sql.split(new RegExp(`create or replace function public\\.${ten}\\(`))
  assert.ok(parts.length > 1, `không thấy hàm ${ten}`)
  return parts.at(-1).split(/\n\$\$;/)[0]
}

test('TD-02: lý do duyệt chỉ gồm tab/xuống dòng bị từ chối ở hàm và ràng buộc', () => {
  assert.match(banCuoi('issue_booking_override'), /coalesce\(p_reason, ''\) !~ '\\S'/)
  const rangBuoc = [...sql.matchAll(/add constraint booking_override_grants_reason_check check \(([^;]+)\);/g)]
  assert.equal(rangBuoc.at(-1)?.[1], "reason ~ '\\S'")
})

test('TD-02: biên nhận chỉ gồm ký tự trắng coi như chưa có, khớp String.trim() của repository', () => {
  const ham = banCuoi('expire_holds_before_open_limit')
  assert.match(ham, /coalesce\(receipt_url, ''\) !~ '\\S'/)
  assert.doesNotMatch(ham, /btrim/)
  assert.equal('\t\n'.trim(), '')
})
