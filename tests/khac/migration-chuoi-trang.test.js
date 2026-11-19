const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// Hàm chỉ chạy được trên PostgreSQL; test này kiểm bản định nghĩa cuối cùng của mỗi hàm theo thứ tự migration.
const dir = path.join(__dirname, '../../src/infra/migrations')
const sql = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')

function banCuoi(ten) {
  const parts = sql.split(new RegExp(`create or replace function public\\.${ten}\\(`))
  assert.ok(parts.length > 1, `không thấy hàm ${ten}`)
  return parts.at(-1).split(/\n\$\$;/)[0]
}

test('review_submit từ chối bình luận chỉ gồm dấu cách, tab hoặc xuống dòng', () => {
  const ham = banCuoi('review_submit')
  assert.match(ham, /coalesce\(p_comment, ''\) !~ '\\S'/)
  assert.doesNotMatch(ham, /btrim/)
})

test('guard_manager_transfer coi biên nhận chỉ gồm ký tự trắng là chưa có', () => {
  const ham = banCuoi('guard_manager_transfer')
  assert.match(ham, /not booking_receipts_private\.path_matches_booking\(old\.booking_code, old\.receipt_url\)/)
  assert.doesNotMatch(ham, /trim\(/)
})

test('regex \\S của PostgreSQL và String.trim() cùng coi tab/xuống dòng là ký tự trắng', () => {
  for (const s of [' ', '\t', '\n', ' \t\r\n ']) {
    assert.equal(s.trim(), '')
    assert.ok(!/\S/.test(s))
  }
})
