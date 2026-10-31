const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatHuyPhongService } = require('../../dist/domain/luat-huy-phong.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');

const luat = new LuatHuyPhongService();
const ngayNhan = '2026-11-10';
const ngayTra = '2026-11-12';

function yeuCau(thayDoi = {}) {
  return {
    maDon: 'DH-01', trangThaiHienTai: 'da_dat', ngayNhan, ngayTra,
    tienCocDaTra: 600_000,
    thoiDiemHuy: new Date('2026-11-07T07:00:00.000Z'),
    ...thayDoi,
  };
}

test('BR-01: tính mốc 72 và 24 giờ theo 14:00 giờ Việt Nam', () => {
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-07T06:59:00.000Z')), 100);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-07T07:00:00.000Z')), 50);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-07T07:01:00.000Z')), 50);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-09T07:00:00.000Z')), 50);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-09T07:01:00.000Z')), 30);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-10T06:59:59.999Z')), 30);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-10T07:00:00.000Z')), 0);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-10T08:00:00.000Z')), 0);
});

test('BR-01: hoàn trên toàn bộ tiền cọc đã trả, kể cả trả đủ 100%', () => {
  const ketQua = luat.huyDon(yeuCau({
    tienCocDaTra: 2_000_000,
    thoiDiemHuy: new Date('2026-11-08T07:00:00.000Z'),
  }));
  assert.equal(ketQua.tiLeHoan, 50);
  assert.equal(ketQua.tienHoan, 1_000_000);
  assert.equal(ketQua.tienKhauTru, 1_000_000);
  assert.equal(ketQua.canTaiKhoanHoan, true);
  assert.deepEqual(luat.tinhTienHoan(101, 50), { tienHoan: 51, tienKhauTru: 50 });
});

test('Đơn chờ thanh toán hủy không phát sinh hoàn; trạng thái đã nhận hoặc đã hủy bị từ chối', () => {
  const ketQua = luat.huyDon(yeuCau({ trangThaiHienTai: 'cho_thanh_toan', tienCocDaTra: 0 }));
  assert.equal(ketQua.tienHoan, 0);
  assert.equal(ketQua.canTaiKhoanHoan, false);
  assert.throws(() => luat.huyDon(yeuCau({ trangThaiHienTai: 'da_nhan_phong' })));
  assert.throws(() => luat.huyDon(yeuCau({ trangThaiHienTai: 'da_huy' })));
  assert.throws(() => luat.huyDon(yeuCau({ trangThaiHienTai: 'cho_thanh_toan' })));
});

test('Chỉ hủy trước 14:00 ngày nhận, từ đúng mốc này từ chối dù chưa nhận phòng', () => {
  assert.equal(luat.kiemTraDuocPhepHuy('da_dat', new Date('2026-11-10T06:59:59.999Z'), ngayNhan), true);
  assert.equal(luat.kiemTraDuocPhepHuy('da_dat', new Date('2026-11-10T07:00:00.000Z'), ngayNhan), false);
  assert.throws(() => luat.huyDon(yeuCau({ thoiDiemHuy: new Date('2026-11-10T07:00:00.000Z') })), /không còn đủ điều kiện/);
  assert.equal(luat.kiemTraDuocPhepHuy('da_nhan_phong', new Date('2026-11-10T06:00:00.000Z'), ngayNhan), false);
  const coc = luat.huyDon(yeuCau({ thoiDiemHuy: new Date('2026-11-10T06:00:00.000Z') }));
  assert.equal(coc.tienHoan, 180_000);
  assert.equal(coc.tienKhauTru, 420_000);
});

test('Hủy đơn bỏ hiệu lực chiếm phòng khi tìm lịch', () => {
  const ketQua = luat.huyDon(yeuCau());
  assert.deepEqual(ketQua.hieuLuc, { loai: 'khac' });
  const datPhong = new LuatDatPhongService();
  assert.equal(datPhong.coTrungLich('P1', ngayNhan, ngayTra, [
    { maPhong: 'P1', ngayNhan, ngayTra, hieuLuc: ketQua.hieuLuc },
  ], new Date('2026-11-07T07:00:00.000Z')), false);
});

test('Tài khoản hoàn chỉ nhận một lần khi có tiền hoàn', () => {
  const taiKhoan = { nganHang: '  Ngân hàng A  ', soTaiKhoan: '0012345678', chuTaiKhoan: '  Nguyen Van A  ' };
  assert.equal(luat.kiemTraTaiKhoanHoan(taiKhoan), true);
  assert.equal(luat.kiemTraTaiKhoanHoan({ ...taiKhoan, soTaiKhoan: '123 456' }), false);
  const daNhan = luat.tiepNhanTaiKhoanHoan('chuaNhan', taiKhoan, 300_000);
  assert.deepEqual(daNhan, {
    trangThai: 'daNhan',
    taiKhoan: { nganHang: 'Ngân hàng A', soTaiKhoan: '0012345678', chuTaiKhoan: 'NGUYEN VAN A' },
  });
  assert.throws(() => luat.tiepNhanTaiKhoanHoan('daNhan', taiKhoan, 300_000));
  assert.throws(() => luat.tiepNhanTaiKhoanHoan('chuaNhan', taiKhoan, 0));
});
