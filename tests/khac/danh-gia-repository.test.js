const test = require('node:test')
const assert = require('node:assert/strict')

// Client giả chỉ cho bảng reviews, mô phỏng UNIQUE(booking_id); không đọc .env, không mở kết nối mạng.
let rows = []
let loiCsdl = null
let cuoiCung = 0
const fake = {
  from(table) {
    assert.equal(table, 'reviews')
    return {
      insert([row]) {
        const ketQua = () => {
          if (loiCsdl) return { data: null, error: loiCsdl }
          if (rows.some((r) => r.booking_id === row.booking_id)) {
            return { data: null, error: { code: '23505', message: 'duplicate key' } }
          }
          const saved = { id: `r${++cuoiCung}`, created_at: new Date(2026, 10, cuoiCung).toISOString(), ...row }
          rows.push(saved)
          return { data: saved, error: null }
        }
        return { select: () => ({ single: async () => ketQua() }) }
      },
      select() {
        return {
          eq: (key, value) => ({
            order: async (sortKey, { ascending }) => {
              if (loiCsdl) return { data: null, error: loiCsdl }
              const data = rows.filter((r) => r[key] === value)
                .sort((a, b) => a[sortKey].localeCompare(b[sortKey]) * (ascending ? 1 : -1))
              return { data, error: null }
            },
          }),
        }
      },
    }
  },
}
const path = require.resolve('../../src/infra/supabaseClient')
require.cache[path] = { id: path, filename: path, loaded: true, exports: { supabase: fake } }
const { DanhGiaRepository } = require('../../src/infra/danhGiaRepository')

const repo = new DanhGiaRepository()
const danhGia = (bookingId, roomId, rating) => ({ bookingId, roomId, rating, title: 'Tiêu đề', comment: 'Nội dung' })

test.beforeEach(() => { rows = []; loiCsdl = null })

test('luuDanhGia lưu mã đơn, mã phòng, số sao, nội dung và trả về thời điểm tạo', async () => {
  const saved = await repo.luuDanhGia({
    ...danhGia('don-1', 'nook1', 5),
    detailRatings: { cleanliness: 4 },
    authorName: 'Mai',
  })
  assert.equal(saved.booking_id, 'don-1')
  assert.equal(saved.room_id, 'nook1')
  assert.equal(saved.rating, 5)
  assert.equal(saved.title, 'Tiêu đề')
  assert.equal(saved.comment, 'Nội dung')
  assert.deepEqual(saved.detail_ratings, { cleanliness: 4 })
  assert.equal(saved.author_name, 'Mai')
  assert.ok(saved.created_at)
})

test('luuDanhGia lần hai cho cùng đơn báo REVIEW_ALREADY_SUBMITTED và không ghi thêm', async () => {
  await repo.luuDanhGia(danhGia('don-1', 'nook1', 5))
  await assert.rejects(repo.luuDanhGia(danhGia('don-1', 'nook1', 1)), { code: 'REVIEW_ALREADY_SUBMITTED' })
  assert.equal(rows.length, 1)
})

test('luuDanhGia không che lỗi CSDL khác', async () => {
  loiCsdl = { code: '42501', message: 'row-level security' }
  await assert.rejects(repo.luuDanhGia(danhGia('don-1', 'nook1', 5)), (error) => {
    assert.match(error.message, /row-level security/)
    assert.notEqual(error.code, 'REVIEW_ALREADY_SUBMITTED')
    return true
  })
})

test('docDanhGiaTheoPhong chỉ trả đánh giá của phòng đó, mới nhất trước, kèm điểm trung bình', async () => {
  await repo.luuDanhGia(danhGia('don-1', 'nook1', 5))
  await repo.luuDanhGia(danhGia('don-2', 'nook1', 4))
  await repo.luuDanhGia(danhGia('don-3', 'nook1', 2))
  await repo.luuDanhGia(danhGia('don-4', 'nook2', 1))

  const { items, count, average } = await repo.docDanhGiaTheoPhong('nook1')
  assert.deepEqual(items.map((r) => r.booking_id), ['don-3', 'don-2', 'don-1'])
  assert.equal(count, 3)
  assert.equal(average, 11 / 3)
})

test('docDanhGiaTheoPhong với phòng chưa có đánh giá trả danh sách rỗng và average null', async () => {
  assert.deepEqual(await repo.docDanhGiaTheoPhong('nook9'), { items: [], count: 0, average: null })
})

test('docDanhGiaTheoPhong báo lỗi khi CSDL lỗi', async () => {
  loiCsdl = { message: 'mất kết nối' }
  await assert.rejects(repo.docDanhGiaTheoPhong('nook1'), /mất kết nối/)
})
