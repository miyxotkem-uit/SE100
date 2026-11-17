const test = require('node:test');
const assert = require('node:assert/strict');
const { danhGiaTuoiDuLieuPhong } = require('../../dist/domain/luat-tuoi-du-lieu-phong');

const fetchedAt = new Date('2026-11-17T13:00:00+07:00');

for (const [tuoiMs, conDungDuoc] of [[0, true], [3_599_999, true], [3_600_000, true], [3_600_001, false]]) {
  test(`TD-07: tuổi dữ liệu phòng ${tuoiMs} ms`, () => {
    const now = new Date(fetchedAt.getTime() + tuoiMs);
    assert.deepEqual(danhGiaTuoiDuLieuPhong(fetchedAt, now), { tuoiMs, conDungDuoc });
  });
}

test('TD-07: từ chối thời điểm tải thiếu, không hợp lệ hoặc ở tương lai', () => {
  const now = new Date(fetchedAt);
  for (const invalidFetchedAt of [undefined, null, 'không phải thời điểm', new Date(NaN), new Date(now.getTime() + 1)]) {
    assert.throws(() => danhGiaTuoiDuLieuPhong(invalidFetchedAt, now), RangeError);
  }
});

test('TD-07: từ chối thời điểm hiện tại không hợp lệ', () => {
  assert.throws(() => danhGiaTuoiDuLieuPhong(fetchedAt, new Date(NaN)), RangeError);
});
