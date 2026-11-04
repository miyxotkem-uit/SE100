const test = require('node:test');
const assert = require('node:assert/strict');
const {
  GIOI_HAN_DON_MO, chuanHoaSoDienThoai, demDonMoTheoSoDienThoai,
  kiemTraTaoDonTheoHanMuc,
} = require('../../dist/domain/luat-han-muc-don');
const { laDonDangMo } = require('../../dist/domain/chinh-sach-dat-phong');

const phone = '0901234567';
const grant = {
  soDienThoai: '090 123 4567', lyDo: 'Cần thêm một phòng',
  maNguoiDuyet: 'manager-1', thoiDiemDuyet: new Date('2026-11-04T08:00:00Z'),
};
const row = (trangThai, soDienThoai = phone) => ({ trangThai, soDienThoai });

test('TD-02: chuẩn hóa số điện thoại như luồng đặt phòng', () => {
  assert.equal(chuanHoaSoDienThoai(' 090 123 4567 '), phone);
  assert.equal(chuanHoaSoDienThoai('01234567890'), '01234567890');
  assert.throws(() => chuanHoaSoDienThoai('1234567890'), RangeError);
  assert.throws(() => chuanHoaSoDienThoai('090123456'), RangeError);
});

test('TD-02: chỉ bốn trạng thái mở của cùng số điện thoại được đếm', () => {
  const rows = [
    row('cho_thanh_toan'), row('cho_duyet_coc', '090 123 4567'),
    row('da_dat'), row('da_nhan_phong'),
    row('da_tra_phong'), row('da_huy'), row('no_show'),
    row('da_dat', '0912345678'),
  ];
  assert.equal(GIOI_HAN_DON_MO, 3);
  assert.equal(demDonMoTheoSoDienThoai(rows, phone), 4);
  assert.equal(demDonMoTheoSoDienThoai(rows, '0912345678'), 1);
  for (const status of ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong']) {
    assert.equal(laDonDangMo(status), true);
  }
  for (const status of ['da_tra_phong', 'da_huy', 'no_show']) {
    assert.equal(laDonDangMo(status), false);
  }
});

test('TD-02: từ hai lên ba đơn được phép; đơn thứ tư và thứ năm thiếu lượt duyệt bị chặn', () => {
  assert.deepEqual(kiemTraTaoDonTheoHanMuc(phone, 2), { soDonMo: 2 });
  assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, 3), /tối đa 3 đơn/);
  assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, 4), /tối đa 3 đơn/);
});

test('TD-02: lượt duyệt đã xác minh cho phép thêm đúng lượt đang xét và trả dấu duyệt', () => {
  const result = kiemTraTaoDonTheoHanMuc(phone, 3, grant);
  assert.deepEqual(result, {
    soDonMo: 3,
    dauDuyet: {
      lyDo: 'Cần thêm một phòng', maNguoiDuyet: 'manager-1',
      thoiDiemDuyet: '2026-11-04T08:00:00.000Z',
    },
  });
  assert.deepEqual(kiemTraTaoDonTheoHanMuc(phone, 2, grant), { soDonMo: 2 });
  assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, 4), /tối đa 3 đơn/);
});

test('TD-02: từ chối lượt duyệt thiếu dữ liệu hoặc sai số điện thoại', () => {
  for (const bad of [
    { ...grant, soDienThoai: '0912345678' },
    { ...grant, lyDo: ' ' },
    { ...grant, maNguoiDuyet: '' },
    { ...grant, thoiDiemDuyet: new Date('invalid') },
  ]) {
    assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, 3, bad), /tối đa 3 đơn/);
  }
  assert.throws(() => kiemTraTaoDonTheoHanMuc(phone, -1, grant), /không hợp lệ/);
});
