const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatNhanVienService } = require('../../dist/domain/luat-nhan-vien.service');

const luat = new LuatNhanVienService();
const anhCCCD = { tenTep: 'cccd.png', dinhDang: 'image/png', kichThuocBytes: 2 * 1024 * 1024 };

function thongTinCheckIn(thayDoi = {}) {
  return {
    maDon: 'DH-01', trangThaiHienTai: 'da_dat', ngayNhan: '2026-11-10',
    thoiDiemCheckIn: new Date('2026-11-10T07:30:00.000Z'),
    tepCCCD: anhCCCD, giaMoiDem: 1_000_000,
    ...thayDoi,
  };
}

function thongTinCheckOut(thayDoi = {}) {
  return {
    maDon: 'DH-01', trangThaiHienTai: 'da_nhan_phong', ngayTra: '2026-11-12',
    thoiDiemCheckOut: new Date('2026-11-12T08:30:00.000Z'),
    giaMoiDem: 1_000_000, tongTienDon: 2_000_000, tienCocDaTra: 600_000,
    soTienThuThem: 1_700_000, tiLePhuThuTre: 30,
    ...thayDoi,
  };
}

test('Chỉ cho phép các chuyển trạng thái hợp lệ của đơn', () => {
  assert.equal(luat.kiemTraChuyenTrangThai('cho_thanh_toan', 'cho_duyet_coc'), true);
  assert.equal(luat.kiemTraChuyenTrangThai('cho_thanh_toan', 'da_dat'), false);
  assert.equal(luat.kiemTraChuyenTrangThai('cho_duyet_coc', 'da_dat'), true);
  assert.equal(luat.kiemTraChuyenTrangThai('cho_thanh_toan', 'da_huy'), true);
  assert.equal(luat.kiemTraChuyenTrangThai('da_dat', 'da_nhan_phong'), true);
  assert.equal(luat.kiemTraChuyenTrangThai('da_nhan_phong', 'da_tra_phong'), true);
  assert.equal(luat.kiemTraChuyenTrangThai('da_dat', 'da_tra_phong'), false);
  assert.equal(luat.kiemTraChuyenTrangThai('da_tra_phong', 'da_nhan_phong'), false);
  assert.throws(() => luat.xacNhanCheckIn(thongTinCheckIn({ trangThaiHienTai: 'da_huy' })), RangeError);
  assert.throws(() => luat.xacNhanCheckOut(thongTinCheckOut({ trangThaiHienTai: 'da_dat' })), RangeError);
});

test('Chỉ nhận ảnh CCCD/Hộ chiếu hợp lệ, có tên hoặc đường dẫn và không quá 10 MB', () => {
  assert.equal(luat.kiemTraTepCCCD(anhCCCD), true);
  assert.equal(luat.kiemTraTepCCCD({ ...anhCCCD, tenTep: '', duongDan: '/cccd/01' }), true);
  assert.equal(luat.kiemTraTepCCCD({ ...anhCCCD, dinhDang: 'application/pdf' }), false);
  assert.equal(luat.kiemTraTepCCCD({ ...anhCCCD, kichThuocBytes: 10 * 1024 * 1024 + 1 }), false);
  assert.equal(luat.kiemTraTepCCCD({ ...anhCCCD, tenTep: ' ' }), false);
  assert.throws(() => luat.xacNhanCheckIn(thongTinCheckIn({ tepCCCD: { ...anhCCCD, dinhDang: 'application/pdf' } })), RangeError);
});

test('Check-in sớm cần chọn tỷ lệ; đúng 14:00 không phụ thu', () => {
  const luc10Gio = new Date('2026-11-10T03:00:00.000Z');
  assert.equal(luat.tinhPhuThuCheckInSom(1_000_000, luc10Gio, '2026-11-10', 30), 300_000);
  assert.equal(luat.tinhPhuThuCheckInSom(1_000_000, luc10Gio, '2026-11-10', 50), 500_000);
  assert.throws(
    () => luat.xacNhanCheckIn(thongTinCheckIn({ thoiDiemCheckIn: luc10Gio })),
    { name: 'RangeError', message: 'Cần chọn tỷ lệ phụ thu 30% hoặc 50%' },
  );
  assert.throws(() => luat.xacNhanCheckIn(thongTinCheckIn({
    thoiDiemCheckIn: new Date('2026-11-09T07:00:00.000Z'),
  })), RangeError);
  const ketQuaSom = luat.xacNhanCheckIn(thongTinCheckIn({
    thoiDiemCheckIn: luc10Gio, tiLePhuThuSom: 30,
  }));
  assert.equal(ketQuaSom.phuThuCheckInSom, 300_000);
  assert.equal(ketQuaSom.trangThaiMoi, 'da_nhan_phong');
  assert.deepEqual([ketQuaSom.suKien.tu, ketQuaSom.suKien.sang], ['da_dat', 'da_nhan_phong']);
  const ketQuaDungGio = luat.xacNhanCheckIn(thongTinCheckIn({
    thoiDiemCheckIn: new Date('2026-11-10T07:00:00.000Z'),
  }));
  assert.equal(ketQuaDungGio.phuThuCheckInSom, 0);
});

test('Check-out đúng 12:00 không phụ thu; sau 12:00 tính theo tỷ lệ đã chọn', () => {
  const luc12Gio = new Date('2026-11-12T05:00:00.000Z');
  const luc15Gio30 = new Date('2026-11-12T08:30:00.000Z');
  assert.equal(luat.tinhPhuThuCheckOutTre(1_000_000, luc12Gio, '2026-11-12'), 0);
  assert.equal(luat.tinhPhuThuCheckOutTre(1_000_000, luc15Gio30, '2026-11-12', 30), 300_000);
  assert.equal(luat.tinhPhuThuCheckOutTre(1_000_000, luc15Gio30, '2026-11-12', 50), 500_000);
  assert.throws(() => luat.xacNhanCheckOut(thongTinCheckOut({ tiLePhuThuTre: undefined })), RangeError);
});

test('Quyết toán công nợ trước khi cho check-out', () => {
  assert.deepEqual(luat.tinhCongNoConLai(2_000_000, 600_000, 0, 300_000), {
    tongTienCuoiCung: 2_300_000, tienConPhaiThu: 1_700_000,
  });
  const ketQua = luat.xacNhanCheckOut(thongTinCheckOut());
  assert.equal(ketQua.tongTienCuoiCung, 2_300_000);
  assert.equal(ketQua.tienConPhaiThu, 1_700_000);
  assert.equal(ketQua.trangThaiMoi, 'da_tra_phong');
  assert.equal(ketQua.canDonDep, true);
  assert.deepEqual([ketQua.suKien.tu, ketQua.suKien.sang], ['da_nhan_phong', 'da_tra_phong']);
  assert.throws(() => luat.xacNhanCheckOut(thongTinCheckOut({ soTienThuThem: 1_699_999 })), RangeError);
  assert.throws(() => luat.tinhCongNoConLai(2_000_000, 2_000_001), RangeError);
});

test('Duyệt chuyển khoản cần đơn chờ duyệt cọc và biên nhận', () => {
  const thoiDiem = new Date('2026-11-09T07:00:00.000Z');
  const chapThuan = luat.duyetThanhToanChuyenKhoan('cho_duyet_coc', '/receipt/01.png', true, thoiDiem);
  assert.equal(chapThuan.trangThaiMoi, 'da_dat');
  assert.deepEqual(chapThuan.hieuLuc, { loai: 'daDat' });
  assert.deepEqual([chapThuan.suKien.tu, chapThuan.suKien.sang], ['cho_duyet_coc', 'da_dat']);
  const tuChoi = luat.duyetThanhToanChuyenKhoan('cho_duyet_coc', '/receipt/01.png', false, thoiDiem);
  assert.equal(tuChoi.trangThaiMoi, 'da_huy');
  assert.deepEqual(tuChoi.hieuLuc, { loai: 'khac' });
  assert.throws(() => luat.duyetThanhToanChuyenKhoan('da_dat', '/receipt/01.png', true, thoiDiem), RangeError);
  assert.throws(() => luat.duyetThanhToanChuyenKhoan('cho_duyet_coc', ' ', true, thoiDiem), RangeError);
});

test('Lọc đơn nhận/trả trong ca và tính phòng trống theo khoảng ngày nửa mở', () => {
  const homNay = '2026-11-10';
  const hienTai = new Date('2026-11-10T03:00:00.000Z');
  const donNhan = { maPhong: 'P1', ngayNhan: homNay, ngayTra: '2026-11-12', trangThai: 'da_dat' };
  const donTra = { maPhong: 'P2', ngayNhan: '2026-11-08', ngayTra: homNay, trangThai: 'da_nhan_phong' };
  const choDuyet = {
    maPhong: 'P3', ngayNhan: homNay, ngayTra: '2026-11-11',
    trangThai: 'cho_thanh_toan', phuongThucThanhToan: 'chuyen_khoan',
    receiptUrl: '/receipt/03.png', batDauGiu: new Date('2026-11-10T02:45:00.000Z'),
  };
  const daHuy = { maPhong: 'P4', ngayNhan: homNay, ngayTra: '2026-11-11', trangThai: 'da_huy' };
  const cacDon = [donNhan, donTra, choDuyet, daHuy];
  assert.equal(luat.laDonNhanHomNay(donNhan, homNay), true);
  assert.equal(luat.laDonTraHomNay(donTra, homNay), true);
  assert.deepEqual(luat.locDonTheoTrangThai(cacDon, 'da_dat'), [donNhan]);
  assert.equal(luat.donChiemPhongTrongNgay(donNhan, homNay, hienTai), true);
  assert.equal(luat.donChiemPhongTrongNgay(donNhan, '2026-11-12', hienTai), false);
  assert.equal(luat.donChiemPhongTrongNgay(choDuyet, homNay, hienTai), false);
  assert.equal(luat.laPhongTrongNgay('P1', homNay, cacDon, hienTai), false);
  assert.equal(luat.laPhongTrongNgay('P2', homNay, cacDon, hienTai), true);
  assert.equal(luat.laPhongTrongNgay('P4', homNay, cacDon, hienTai), true);
  assert.deepEqual(luat.tongQuanCaTruc(cacDon, ['P1', 'P2', 'P3', 'P4'], homNay, hienTai), {
    donNhan: 1, donTra: 1, phongTrong: 3, donChoDuyet: 0,
  });
  const truocHan = new Date('2026-11-10T02:59:59.999Z');
  assert.equal(luat.donChiemPhongTrongNgay(choDuyet, homNay, truocHan), true);
});
