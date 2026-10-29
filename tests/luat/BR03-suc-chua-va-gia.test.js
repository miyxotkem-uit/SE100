const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { kiemTraQuyenLoi, gioTraPhong } = require('../../dist/domain/chinh-sach-dat-phong');
const luat = new LuatDatPhongService();
// Căn cứ: BR-03, UC-01, UC-03; quyền lợi trong chinh-sach-dat-phong.md.
const phong = {
  maPhong: 'P01', sucChuaTieuChuan: 2, sucChuaToiDa: 4,
  giaMoiDem: 1_200_000, soKhach: 2, soNguoiLon: 2,
};

for (const [soKhach, hopLe] of [[1, true], [2, true], [4, true], [5, false], [0, false], [-1, false], [1.5, false]]) {
  test(`test_BR03_suc_chua_toi_da_4_voi_${soKhach}_khach`, () => {
    assert.equal(luat.kiemTraSucChua(soKhach, 4), hopLe);
  });
}

for (const [soKhach, phuThu] of [[1, 0], [2, 0], [3, 100_000], [4, 200_000]]) {
  for (const tyLe of [30, 100]) {
    test(`test_BR03_${soKhach}_nguoi_lon_mot_dem_tra_${tyLe}_phan_tram`, () => {
      const kq = luat.tinhGiaDatPhong([{ ...phong, soKhach, soNguoiLon: soKhach }], '2026-11-10', '2026-11-11', tyLe);
      const tong = 1_200_000 + phuThu;
      assert.deepEqual(kq, {
        soDem: 1, tienPhong: 1_200_000, phuThuNguoiLon: phuThu,
        tongTien: tong, tyLeThanhToan: tyLe,
        thanhToanNgay: tong * tyLe / 100, conLai: tong * (100 - tyLe) / 100,
      });
    });
  }
}

test('test_BR03_vuot_suc_chua_bi_tu_choi_ke_ca_chap_nhan_phu_thu', () => {
  assert.throws(() => luat.tinhGiaDatPhong([
    { ...phong, soKhach: 5, soNguoiLon: 5 },
  ], '2026-11-10', '2026-11-11', 100), RangeError);
});

test('test_BR03_combo_tinh_tien_va_phu_thu_theo_tung_phong', () => {
  const kq = luat.tinhGiaDatPhong([
    { ...phong, soKhach: 3, soNguoiLon: 3 },
    { ...phong, maPhong: 'P02', giaMoiDem: 1_400_000 },
  ], '2026-11-10', '2026-11-11', 30);
  assert.equal(kq.tienPhong, 2_600_000);
  assert.equal(kq.phuThuNguoiLon, 100_000);
  assert.equal(kq.tongTien, 2_700_000);
  assert.equal(kq.thanhToanNgay, 810_000);
  assert.equal(kq.conLai, 1_890_000);
});

test('test_BR03_tien_phong_theo_so_dem_ke_ca_qua_thang_va_nam', () => {
  for (const [nhan, tra, soDem] of [
    ['2026-11-10', '2026-11-13', 3], ['2026-12-31', '2027-01-02', 2],
    ['2028-02-28', '2028-03-01', 2],
  ]) {
    const kq = luat.tinhGiaDatPhong([phong], nhan, tra, 100);
    assert.equal(kq.soDem, soDem);
    assert.equal(kq.tongTien, 1_200_000 * soDem);
    assert.equal(kq.conLai, 0);
  }
});

for (const benefit of ['nhan_som', 'tra_muon']) {
  test(`test_BR03_coc_30_khong_co_quyen_loi_${benefit}`, () => {
    assert.throws(() => kiemTraQuyenLoi(30, benefit), RangeError);
  });
  test(`test_BR03_tra_du_duoc_chon_${benefit}`, () => {
    assert.doesNotThrow(() => kiemTraQuyenLoi(100, benefit));
    assert.equal(gioTraPhong(100, benefit), benefit === 'tra_muon' ? '13:00' : '12:00');
  });
}

test('test_BR03_khong_duoc_chon_dong_thoi_hai_quyen_loi', () => {
  assert.throws(() => kiemTraQuyenLoi(100, ['nhan_som', 'tra_muon']), RangeError);
});

test('test_BR03_gio_tra_chuan_la_12h_khi_khong_chon_tra_muon', () => {
  assert.equal(gioTraPhong(30, null), '12:00');
  assert.equal(gioTraPhong(100, null), '12:00');
});

for (const tyLe of [0, 50, 70]) {
  test(`test_BR03_khong_chap_nhan_ty_le_thanh_toan_${tyLe}`, () => {
    assert.throws(() => kiemTraQuyenLoi(tyLe, null), RangeError);
    assert.throws(() => luat.tinhGiaDatPhong([phong], '2026-11-10', '2026-11-11', tyLe), RangeError);
  });
}
