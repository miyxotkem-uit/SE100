const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatDatPhongService } = require('../../dist/luat-dat-phong/luat-dat-phong.service');

const luat = new LuatDatPhongService();

test('UC-01: ngày nhận hôm nay hợp lệ, ngày quá khứ hoặc ngày trả không sau ngày nhận bị từ chối', () => {
  assert.equal(luat.kiemTraNgay('2026-10-16', '2026-10-17', '2026-10-16'), true);
  assert.equal(luat.kiemTraNgay('2026-10-15', '2026-10-17', '2026-10-16'), false);
  assert.equal(luat.kiemTraNgay('2026-10-16', '2026-10-16', '2026-10-16'), false);
  assert.equal(luat.kiemTraNgay('2026-02-30', '2026-03-02', '2026-02-01'), false);
});

test('BR-03: số khách bằng sức chứa được nhận, vượt sức chứa bị từ chối', () => {
  assert.equal(luat.kiemTraSucChua(3, 3), true);
  assert.equal(luat.kiemTraSucChua(4, 3), false);
});

test('BR-02: lượt giữ còn hiệu lực trước 15 phút và hết hạn đúng mốc 15 phút', () => {
  const batDau = new Date('2026-10-16T03:00:00.000Z');
  assert.equal(luat.conTrongHanGiuPhong(batDau, new Date('2026-10-16T03:14:59.999Z')), true);
  assert.equal(luat.conTrongHanGiuPhong(batDau, new Date('2026-10-16T03:15:00.000Z')), false);
});

test('BR-04: cùng phòng và giao ngày chỉ trùng khi đơn còn hiệu lực', () => {
  const hienTai = new Date('2026-10-16T03:05:00.000Z');
  const coBan = { maPhong: 'nook1', ngayNhan: '2026-11-10', ngayTra: '2026-11-12' };

  assert.equal(luat.coTrungLich('nook1', '2026-11-11', '2026-11-13', [
    { ...coBan, hieuLuc: { loai: 'daDat' } },
  ], hienTai), true);

  assert.equal(luat.coTrungLich('nook1', '2026-11-11', '2026-11-13', [
    { ...coBan, hieuLuc: { loai: 'choThanhToan', batDauGiu: new Date('2026-10-16T03:00:00.000Z') } },
  ], hienTai), true);

  assert.equal(luat.coTrungLich('nook1', '2026-11-11', '2026-11-13', [
    { ...coBan, hieuLuc: { loai: 'choThanhToan', batDauGiu: new Date('2026-10-16T02:50:00.000Z') } },
  ], hienTai), false);

  assert.equal(luat.coTrungLich('nook1', '2026-11-11', '2026-11-13', [
    { ...coBan, hieuLuc: { loai: 'khac' } },
  ], hienTai), false);
});

test('BR-04: khác phòng hoặc chỉ chạm ngày trả thì không trùng', () => {
  const hienTai = new Date('2026-10-16T03:05:00.000Z');
  const don = {
    maPhong: 'nook1', ngayNhan: '2026-11-10', ngayTra: '2026-11-12', hieuLuc: { loai: 'daDat' },
  };

  assert.equal(luat.coTrungLich('nook2', '2026-11-11', '2026-11-13', [don], hienTai), false);
  assert.equal(luat.coTrungLich('nook1', '2026-11-12', '2026-11-14', [don], hienTai), false);
});
