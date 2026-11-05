const test = require('node:test');
const assert = require('node:assert/strict');
const {
  GIOI_HAN_DON_MO, chuanHoaSoDienThoai, kiemTraTaoDonTheoHanMuc,
} = require('../../dist/domain/luat-han-muc-don');
const { laDonDangMo } = require('../../dist/domain/chinh-sach-dat-phong');

const phone = '0901234567';
const quotaError = 'Mỗi khách chỉ được có tối đa 3 đơn đang mở; cần lượt duyệt hợp lệ';

test('TD-02: chuẩn hóa số điện thoại như luồng đặt phòng', () => {
  assert.equal(chuanHoaSoDienThoai(' 090 123 4567 '), phone);
  assert.equal(chuanHoaSoDienThoai('01234567890'), '01234567890');
  assert.throws(() => chuanHoaSoDienThoai('1234567890'), RangeError);
  assert.throws(() => chuanHoaSoDienThoai('090123456'), RangeError);
});

test('TD-02: danh sách trạng thái mở không tự quyết định hạn giữ 15 phút', () => {
  assert.equal(GIOI_HAN_DON_MO, 3);
  for (const status of ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong']) {
    assert.equal(laDonDangMo(status), true);
  }
  for (const status of ['da_tra_phong', 'da_huy', 'no_show']) {
    assert.equal(laDonDangMo(status), false);
  }
});

test('TD-02: từ hai lên ba đơn được phép; đơn thứ tư và thứ năm thiếu lượt duyệt bị chặn', () => {
  assert.deepEqual(kiemTraTaoDonTheoHanMuc(phone, 2), { soDonMo: 2 });
  for (const count of [3, 4]) {
    assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, count),
      (error) => error instanceof RangeError && error.message === quotaError);
  }
});

test('TD-02: domain chỉ chuyển mã đã cắt khoảng trắng để CSDL xác minh', () => {
  assert.deepEqual(kiemTraTaoDonTheoHanMuc(phone, 3, '  ma-duyet-1  '),
    { soDonMo: 3, adminOverrideCode: 'ma-duyet-1' });
  assert.deepEqual(kiemTraTaoDonTheoHanMuc(phone, 2, 'ma-chua-can'), { soDonMo: 2 });
});

test('TD-02: mã rỗng hoặc sai kiểu không vượt được hạn mức', () => {
  for (const code of ['', '   ', null, { code: 'ma-duyet-1' }]) {
    assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, 3, code),
      (error) => error instanceof RangeError && error.message === quotaError);
  }
  assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, -1, 'ma-duyet-1'), /không hợp lệ/);
  assert.throws(() => kiemTraTaoDonTheoHanMuc('090123456', 0), /Số điện thoại/);
});
