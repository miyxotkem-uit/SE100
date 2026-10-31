const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatHuyPhongService } = require('../../dist/domain/luat-huy-phong.service');
const luat = new LuatHuyPhongService();
// Căn cứ: docs/yeu-cau.md BR-01; docs/dac-ta-UC-02.md;
// docs/chinh-sach-dat-phong.md, mục Hủy và hoàn cọc.
const ngayNhan = '2026-11-10';
const mocNhan = Date.parse('2026-11-10T14:00:00+07:00');
const gio = 3_600_000;
function yeuCau(thayDoi = {}) {
  return {
    maDon: 'BK-LUAT-01', trangThaiHienTai: 'da_dat', ngayNhan,
    ngayTra: '2026-11-12', tienCocDaTra: 720_000,
    thoiDiemHuy: new Date('2026-11-06T14:00:00+07:00'), ...thayDoi,
  };
}

for (const [ten, truocMoc, tyLe] of [
  ['tren_72_gio_1ms', 72 * gio + 1, 100],
  ['dung_72_gio', 72 * gio, 50],
  ['duoi_72_gio_1ms', 72 * gio - 1, 50],
  ['tren_24_gio_1ms', 24 * gio + 1, 50],
  ['dung_24_gio', 24 * gio, 50],
  ['duoi_24_gio_1ms', 24 * gio - 1, 30],
  ['truoc_14h_1ms', 1, 30],
  ['dung_14h', 0, 0],
  ['sau_14h_1ms', -1, 0],
]) {
  test(`test_BR01_ty_le_hoan_${ten}`, () => {
    assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date(mocNhan - truocMoc)), tyLe);
  });
}

for (const trangThai of ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat']) {
  for (const [ten, thoiDiem, duocHuy] of [
    ['truoc_14h', mocNhan - 1, true], ['dung_14h', mocNhan, false],
    ['sau_14h', mocNhan + 1, false],
  ]) {
    test(`test_BR01_${trangThai}_${ten}`, () => {
      const req = yeuCau({ trangThaiHienTai: trangThai,
        tienCocDaTra: trangThai === 'cho_thanh_toan' ? 0 : 720_000,
        thoiDiemHuy: new Date(thoiDiem) });
      assert.equal(luat.kiemTraDuocPhepHuy(trangThai, req.thoiDiemHuy, ngayNhan), duocHuy);
      if (duocHuy) assert.equal(luat.huyDon(req).trangThai, 'da_huy');
      else assert.throws(() => luat.huyDon(req), /không còn đủ điều kiện hủy/);
    });
  }
}

for (const trangThai of ['da_nhan_phong', 'da_huy', 'no_show', 'da_tra_phong']) {
  test(`test_BR01_${trangThai}_khong_duoc_huy_ke_ca_truoc_14h`, () => {
    const req = yeuCau({ trangThaiHienTai: trangThai });
    assert.equal(luat.kiemTraDuocPhepHuy(trangThai, req.thoiDiemHuy, ngayNhan), false);
    assert.throws(() => luat.huyDon(req), /không còn đủ điều kiện hủy/);
  });
}

for (const [daTra, thoiDiem, tyLe, tienHoan, khauTru] of [
  [720_000, '2026-11-06T14:00:00+07:00', 100, 720_000, 0],
  [720_000, '2026-11-08T14:00:00+07:00', 50, 360_000, 360_000],
  [720_000, '2026-11-10T13:00:00+07:00', 30, 216_000, 504_000],
  [2_400_000, '2026-11-06T14:00:00+07:00', 100, 2_400_000, 0],
  [2_400_000, '2026-11-08T14:00:00+07:00', 50, 1_200_000, 1_200_000],
  [2_400_000, '2026-11-10T13:00:00+07:00', 30, 720_000, 1_680_000],
]) {
  test(`test_BR01_hoan_${tyLe}_phan_tram_tren_so_da_tra_${daTra}`, () => {
    const kq = luat.huyDon(yeuCau({ tienCocDaTra: daTra, thoiDiemHuy: new Date(thoiDiem) }));
    assert.equal(kq.tiLeHoan, tyLe);
    assert.equal(kq.tienHoan, tienHoan);
    assert.equal(kq.tienKhauTru, khauTru);
    assert.equal(kq.tienHoan + kq.tienKhauTru, daTra);
    assert.equal(kq.canTaiKhoanHoan, true);
    assert.equal(kq.trangThai, 'da_huy');
    assert.deepEqual(kq.hieuLuc, { loai: 'khac' });
  });
}

test('test_BR01_chua_thanh_toan_khong_hoan_khong_can_tai_khoan', () => {
  const kq = luat.huyDon(yeuCau({ trangThaiHienTai: 'cho_thanh_toan', tienCocDaTra: 0 }));
  assert.equal(kq.tienHoan, 0);
  assert.equal(kq.tienKhauTru, 0);
  assert.equal(kq.canTaiKhoanHoan, false);
});

test('test_BR01_hai_cach_bieu_dien_UTC_va_gio_Viet_Nam_cung_ket_qua', () => {
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-07T14:00:00+07:00')), 50);
  assert.equal(luat.tinhTiLeHoanCoc(ngayNhan, new Date('2026-11-07T07:00:00Z')), 50);
});
