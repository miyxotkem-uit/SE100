const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatDanhGiaService } = require('../../dist/domain/luat-danh-gia.service');

const luat = new LuatDanhGiaService();

test('chỉ đơn đã trả phòng và chưa có đánh giá được gửi đánh giá', () => {
  assert.equal(luat.kiemTraDuocPhepDanhGia('da_tra_phong', false), true);
  for (const trangThai of [
    'cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong', 'da_huy', 'no_show',
  ]) {
    assert.throws(() => luat.kiemTraDuocPhepDanhGia(trangThai, false), {
      code: 'BOOKING_NOT_COMPLETED',
    });
  }
  assert.throws(() => luat.kiemTraDuocPhepDanhGia('da_tra_phong', true), {
    code: 'REVIEW_ALREADY_SUBMITTED',
  });
});

test('chỉ nhận số sao nguyên từ 1 đến 5', () => {
  for (const rating of [1, 2, 3, 4, 5]) {
    assert.equal(luat.kiemTraHopLeYeuCau({ rating, comment: 'Ổn' }).rating, rating);
  }
  for (const rating of [0, 6, -1, 3.5, NaN, null, undefined, '5']) {
    assert.throws(() => luat.kiemTraHopLeYeuCau({ rating, comment: 'Ổn' }), {
      code: 'VALIDATION_ERROR',
    });
  }
});

test('cắt khoảng trắng nhận xét và từ chối nội dung rỗng', () => {
  assert.deepEqual(luat.kiemTraHopLeYeuCau({ rating: 5, comment: '  Rất tốt  ' }), {
    rating: 5, comment: 'Rất tốt',
  });
  for (const comment of ['', ' \n\t ', null, undefined]) {
    assert.throws(() => luat.kiemTraHopLeYeuCau({ rating: 5, comment }), {
      code: 'VALIDATION_ERROR',
    });
  }
  assert.equal(luat.kiemTraHopLeYeuCau({ rating: 5, comment: 'a'.repeat(1001) }).comment.length, 1001);
});

test('thống kê rỗng trả điểm trung bình null và đủ năm mức sao', () => {
  assert.deepEqual(luat.tinhThongKeDanhGia([]), {
    count: 0, average: null, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
});

test('thống kê đếm đúng và làm tròn điểm trung bình một chữ số', () => {
  assert.deepEqual(luat.tinhThongKeDanhGia([{ rating: 5 }, { rating: 5 }, { rating: 4 }]), {
    count: 3, average: 4.7, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 },
  });
  assert.equal(luat.tinhThongKeDanhGia([{ rating: 1 }, { rating: 2 }]).average, 1.5);
  assert.throws(() => luat.tinhThongKeDanhGia([{ rating: 0 }]), {
    code: 'VALIDATION_ERROR',
  });
});
