const test = require('node:test');
const assert = require('node:assert/strict');
const { donConChiemLich } = require('../../dist/domain/chinh-sach-dat-phong');

const now = Date.parse('2026-11-17T13:00:00+07:00');
const quaHan = new Date(now - 900_000).toISOString();

test('BR-04: đơn kết thúc và trạng thái hủy cũ không chiếm lịch', () => {
  for (const status of ['no_show', 'da_tra_phong', 'da_huy', 'huy', 'cancelled', 'canceled', 'expired']) {
    assert.equal(donConChiemLich(status, quaHan, now), false, status);
  }
});

test('BR-04: đơn chờ duyệt cọc, đã đặt và đang lưu trú không hết hạn giữ chỗ', () => {
  for (const status of ['cho_duyet_coc', 'da_dat', 'da_nhan_phong']) {
    assert.equal(donConChiemLich(status, quaHan, now), true, status);
  }
});

test('BR-04: đơn chờ thanh toán nhả lịch từ đúng mốc 15 phút', () => {
  for (const [tuoiMs, conChiemLich] of [[899_999, true], [900_000, false], [900_001, false]]) {
    const createdAt = new Date(now - tuoiMs).toISOString();
    assert.equal(donConChiemLich('cho_thanh_toan', createdAt, now), conChiemLich, String(tuoiMs));
  }
  assert.equal(donConChiemLich('cho_thanh_toan', undefined, now), false);
});
