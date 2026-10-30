const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatQuanLyService } = require('../../dist/domain/luat-quan-ly.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');

const luat = new LuatQuanLyService();
const phong = {
  id: 'P1', name: 'Phòng 1', type: 'Tiêu chuẩn', price: 800_000,
  standard_guests: 2, max_guests: 4, is_active: true,
};

function don(thayDoi = {}) {
  return {
    maPhong: 'P1', ngayNhan: '2026-11-10', ngayTra: '2026-11-12',
    trangThai: 'da_dat', total_price: 2_000_000, tienCocDaTra: 600_000,
    ...thayDoi,
  };
}

test('FR-07: chỉ quản lý được thao tác danh mục và xem doanh thu', () => {
  for (const thaoTac of ['khoa_phong', 'xem_doanh_thu', 'quan_ly_nhan_vien', 'cau_hinh_gia']) {
    assert.equal(luat.kiemTraQuyenQuanLy('manager', thaoTac), true);
    assert.equal(luat.kiemTraQuyenQuanLy('staff', thaoTac), false);
  }
  for (const thaoTac of ['check_in', 'check_out', 'xem_lich_phong']) {
    assert.equal(luat.kiemTraQuyenQuanLy('manager', thaoTac), true);
    assert.equal(luat.kiemTraQuyenQuanLy('staff', thaoTac), true);
  }
  assert.equal(luat.kiemTraQuyenQuanLy('staff', 'khong_biet'), false);
});

test('FR-07: phòng phải có mã, tên, giá, sức chứa và hạng hợp lệ', () => {
  const cacHang = ['Tiêu chuẩn', 'Gia đình'];
  assert.equal(luat.kiemTraThongTinPhong(phong, cacHang), true);
  assert.equal(luat.kiemTraThongTinPhong({ ...phong, id: 'P 1' }, cacHang), false);
  assert.equal(luat.kiemTraThongTinPhong({ ...phong, name: ' ' }, cacHang), false);
  assert.equal(luat.kiemTraThongTinPhong({ ...phong, type: 'VIP' }, cacHang), false);
  assert.equal(luat.kiemTraThongTinPhong({ ...phong, price: 0 }, cacHang), false);
  assert.equal(luat.kiemTraThongTinPhong({ ...phong, standard_guests: 5 }, cacHang), false);
});

test('FR-11: không khóa phòng khi có đơn xác nhận hoặc khách đang ở', () => {
  const hienTai = new Date('2026-11-10T03:00:00.000Z');
  assert.equal(luat.kiemTraDieuKienKhoaPhong('P1', '2026-11-10', [don()], hienTai), false);
  assert.equal(luat.kiemTraDieuKienKhoaPhong('P1', '2026-11-10',
    [don({ trangThai: 'da_nhan_phong' })], hienTai), false);
  assert.equal(luat.kiemTraDieuKienKhoaPhong('P1', '2026-11-10',
    [don({ ngayNhan: '2026-12-01', ngayTra: '2026-12-03' })], hienTai), false);
  assert.equal(luat.kiemTraDieuKienKhoaPhong('P1', '2026-11-10',
    [don({ trangThai: 'da_huy' })], hienTai), true);
  assert.throws(() => luat.chuyenTrangThaiHoatDongPhong(
    phong, false, [don()], hienTai, 'manager'), RangeError);
  assert.throws(() => luat.chuyenTrangThaiHoatDongPhong(
    phong, false, [], hienTai, 'staff'), RangeError);
  assert.equal(luat.chuyenTrangThaiHoatDongPhong(
    phong, false, [], hienTai, 'manager').is_active, false);
  assert.equal(phong.is_active, true);
});

test('BR-04: đơn chờ thanh toán còn hạn giữ chặn khóa, hết đúng 15 phút thì không', () => {
  const giu = don({
    trangThai: 'cho_thanh_toan', batDauGiu: new Date('2026-11-10T02:45:00.000Z'),
  });
  assert.equal(luat.kiemTraDieuKienKhoaPhong(
    'P1', '2026-11-10', [giu], new Date('2026-11-10T02:59:59.999Z')), false);
  assert.equal(luat.kiemTraDieuKienKhoaPhong(
    'P1', '2026-11-10', [giu], new Date('2026-11-10T03:00:00.000Z')), true);
});

test('BR-04: phòng inactive không xuất hiện khi tìm hoặc xác nhận giữ phòng', () => {
  const datPhong = new LuatDatPhongService();
  const cacPhong = [
    { maPhong: 'P1', sucChuaToiDa: 4, is_active: false },
    { maPhong: 'P2', sucChuaToiDa: 2, is_active: true },
  ];
  const hienTai = new Date('2026-11-10T03:00:00.000Z');
  assert.deepEqual(datPhong.timPhongTrong(
    cacPhong, '2026-11-11', '2026-11-12', '2026-11-10', [], hienTai), [cacPhong[1]]);
  assert.throws(() => datPhong.xacNhanGiuPhong(
    [cacPhong[0]], 2, 1, '2026-11-11', '2026-11-12', '2026-11-10', [], hienTai), RangeError);
});

test('FR-07: gom 4 phòng thành 3 hạng, tính đúng dải giá và sức chứa', () => {
  const cacPhong = [
    phong,
    { ...phong, id: 'P2', name: 'Phòng 2', price: 1_200_000, max_guests: 6 },
    { ...phong, id: 'P3', name: 'Phòng 3', type: 'Gia đình', price: 1_500_000, max_guests: 6 },
    { ...phong, id: 'P4', name: 'Phòng 4', type: null, price: 700_000, max_guests: 2 },
  ];
  const ketQua = luat.thongKeHangPhong(cacPhong);
  assert.equal(ketQua.length, 3);
  assert.deepEqual(ketQua[0], {
    type: 'Tiêu chuẩn', count: 2, minPrice: 800_000, maxPrice: 1_200_000,
    minCapacity: 4, maxCapacity: 6, roomIds: ['P1', 'P2'],
  });
  assert.equal(ketQua[2].type, 'Chưa phân hạng');
  assert.equal(ketQua[2].count, 1);
});

test('FR-10: doanh thu chỉ gồm đơn hiệu lực, tách cọc đã thu và công nợ', () => {
  const ketQua = luat.tinhBaoCaoDoanhThu([
    don(),
    don({ maPhong: 'P2', trangThai: 'da_nhan_phong', total_price: 1_000_000,
      tienCocDaTra: 1_000_000 }),
    don({ maPhong: 'P3', trangThai: 'da_tra_phong', total_price: 500_000,
      tienCocDaTra: 150_000, soTienDaThuThem: 350_000 }),
    don({ maPhong: 'P4', trangThai: 'cho_thanh_toan', total_price: 900_000,
      tienCocDaTra: 0 }),
    don({ maPhong: 'P5', trangThai: 'da_huy', total_price: 600_000,
      tienCocDaTra: 600_000 }),
  ]);
  assert.deepEqual(ketQua, {
    tongDoanhThuHieuLuc: 3_500_000, soDonHieuLuc: 3,
    choThanhToan: 900_000, soDonChoThanhToan: 1, soDonDaHuy: 1,
    tongCocDaThu: 1_750_000, tongDaThu: 2_100_000, congNoConLai: 1_400_000,
  });
});

test('FR-10: 14 đêm trên 28 phòng-đêm đạt 50%, không đếm lặp đơn cùng phòng', () => {
  const cacDon = [
    don({ maPhong: 'P1', ngayNhan: '2026-11-01', ngayTra: '2026-11-08' }),
    don({ maPhong: 'P2', ngayNhan: '2026-11-01', ngayTra: '2026-11-08',
      trangThai: 'da_nhan_phong' }),
    don({ maPhong: 'P1', ngayNhan: '2026-11-03', ngayTra: '2026-11-05' }),
    don({ maPhong: 'P3', ngayNhan: '2026-11-01', ngayTra: '2026-11-08',
      trangThai: 'da_huy' }),
  ];
  assert.deepEqual(luat.tinhTyLeLapDay(cacDon, 4, '2026-11-01', '2026-11-08'), {
    tongPhongDemKhaDung: 28, soDemCoKhach: 14, tyLePhanTram: 50,
  });
  assert.deepEqual(luat.tinhTyLeLapDay(cacDon, 0, '2026-11-01', '2026-11-08'), {
    tongPhongDemKhaDung: 0, soDemCoKhach: 0, tyLePhanTram: 0,
  });
});

test('FR-09: từ đúng 12:00 giờ Việt Nam mới được cấp mã Smart Lock', () => {
  assert.equal(luat.kiemTraDieuKienCapSmartLock(
    'da_dat', '2026-11-10', new Date('2026-11-10T02:59:00.000Z')), false);
  assert.equal(luat.kiemTraDieuKienCapSmartLock(
    'da_dat', '2026-11-10', new Date('2026-11-10T04:59:59.999Z')), false);
  assert.equal(luat.kiemTraDieuKienCapSmartLock(
    'da_dat', '2026-11-10', new Date('2026-11-10T05:00:00.000Z')), true);
  assert.equal(luat.kiemTraDieuKienCapSmartLock(
    'cho_thanh_toan', '2026-11-10', new Date('2026-11-10T05:00:00.000Z')), false);
  assert.equal(luat.kiemTraDieuKienCapSmartLock(
    'da_nhan_phong', '2026-11-10', new Date('2026-11-10T06:00:00.000Z')), true);
  assert.equal(luat.kiemTraMaSmartLock('1234'), true);
  assert.equal(luat.kiemTraMaSmartLock('12345678'), true);
  assert.equal(luat.kiemTraMaSmartLock('123'), false);
  assert.equal(luat.kiemTraMaSmartLock('123456789'), false);
  assert.equal(luat.kiemTraMaSmartLock('12a4'), false);
  assert.equal(luat.kiemTraMaSmartLock(luat.sinhMaSmartLock('DH-01', 'P1')), true);
  assert.throws(() => luat.sinhMaSmartLock('', 'P1'), RangeError);
});
