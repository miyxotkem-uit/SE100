const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatNhanVienService } = require('../../dist/domain/luat-nhan-vien.service');
const { LuatQuanLyCore } = require('../../dist/domain/luat-quan-ly.core');

const nhanVien = new LuatNhanVienService();
const quanLy = new LuatQuanLyCore();
const anhCCCD = { tenTep: 'cccd.png', dinhDang: 'image/png', kichThuocBytes: 1024 };

test('#156: luật nhân viên từ chối check-in, check-out, duyệt chuyển khoản trên đơn no_show', () => {
  assert.equal(nhanVien.kiemTraChuyenTrangThai('no_show', 'da_nhan_phong'), false);
  assert.equal(nhanVien.kiemTraChuyenTrangThai('no_show', 'da_tra_phong'), false);
  assert.throws(() => nhanVien.xacNhanCheckIn({
    maDon: 'DH-01', trangThaiHienTai: 'no_show', ngayNhan: '2026-11-10',
    thoiDiemCheckIn: new Date('2026-11-10T07:30:00.000Z'), tepCCCD: anhCCCD, giaMoiDem: 1_000_000,
  }), { name: 'RangeError', message: 'Chỉ đơn đã đặt mới được check-in' });
  assert.throws(() => nhanVien.xacNhanCheckOut({
    maDon: 'DH-01', trangThaiHienTai: 'no_show', ngayTra: '2026-11-12',
    thoiDiemCheckOut: new Date('2026-11-12T04:00:00.000Z'), giaMoiDem: 1_000_000,
    tongTienDon: 2_000_000, tienCocDaTra: 600_000, soTienThuThem: 1_400_000,
  }), { name: 'RangeError', message: 'Chỉ đơn đang lưu trú mới được check-out' });
  assert.throws(() => nhanVien.duyetThanhToanChuyenKhoan(
    'no_show', 'receipts/a.png', true, new Date('2026-11-10T07:30:00.000Z'),
  ), { name: 'RangeError', message: 'Đơn, biên nhận hoặc thời điểm duyệt không hợp lệ' });
});

test('#156: luật quản lý từ chối duyệt chuyển khoản và cấp mã khóa trên đơn no_show', () => {
  assert.throws(() => quanLy.xuLyChuyenKhoan(
    'manager', 'no_show', 'bank', 'receipts/a.png', 600_000, 2_000_000, true,
  ), { name: 'RangeError', message: 'Đơn chờ chuyển khoản hoặc biên nhận không hợp lệ' });
  assert.equal(quanLy.kiemTraDieuKienCapSmartLock('no_show', '2026-11-10', new Date('2026-11-10T08:00:00.000Z')), false);
});
