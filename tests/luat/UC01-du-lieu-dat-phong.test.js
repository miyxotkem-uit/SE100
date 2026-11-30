const test = require('node:test');
const assert = require('node:assert/strict');
const { taoBoKiemThu, yeuCauDat } = require('../support/luat-fixture.cjs');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const luat = new LuatDatPhongService();
// Căn cứ: docs/dac-ta-UC-01.md và docs/luong-loi.md.
// UC-01 là mã use case; không gán mã BR mới cho điều kiện nhập liệu.

for (const [ten, nhan, tra, homNay, hopLe] of [
  ['nhan_hom_nay', '2026-11-01', '2026-11-02', '2026-11-01', true],
  ['nhan_tuong_lai', '2026-11-10', '2026-11-12', '2026-11-01', true],
  ['nhan_qua_khu', '2026-10-31', '2026-11-02', '2026-11-01', false],
  ['nhan_bang_tra', '2026-11-10', '2026-11-10', '2026-11-01', false],
  ['tra_truoc_nhan', '2026-11-10', '2026-11-09', '2026-11-01', false],
  ['ngay_khong_ton_tai', '2026-02-30', '2026-03-02', '2026-02-01', false],
  ['ngay_nam_nhuan', '2028-02-29', '2028-03-01', '2028-02-01', true],
  ['ngay_nam_khong_nhuan', '2027-02-29', '2027-03-01', '2027-02-01', false],
]) {
  test(`test_UC01_ngay_${ten}`, () => {
    assert.equal(luat.kiemTraNgay(nhan, tra, homNay), hopLe);
  });
}

for (const [ten, thayDoi, loi] of [
  ['thieu_ten', { guestName: '' }, /họ tên/],
  ['ten_chi_co_khoang_trang', { guestName: '  ' }, /họ tên/],
  ['thieu_email', { guestEmail: '' }, /email/],
  ['email_thieu_a_cong', { guestEmail: 'kh01.example.invalid' }, /email/],
  ['email_thieu_ten_mien', { guestEmail: 'kh01@' }, /email/],
  ['thieu_so_dien_thoai', { guestPhone: '' }, /điện thoại/],
  ['dien_thoai_9_so', { guestPhone: '090000000' }, /điện thoại/],
  ['dien_thoai_12_so', { guestPhone: '090000000000' }, /điện thoại/],
  ['dien_thoai_khong_bat_dau_0', { guestPhone: '1900000000' }, /điện thoại/],
  ['dien_thoai_co_chu', { guestPhone: '090000000a' }, /điện thoại/],
  ['chua_chon_phong', { roomId: undefined }, /Chưa chọn phòng/],
  ['phong_khong_ton_tai', { roomId: 'KHONG-TON-TAI' }, /Không tìm thấy phòng/],
  ['vuot_suc_chua', { guestsCount: 4, adultsCount: 4 }, /sức chứa/],
  ['ngay_qua_khu', { checkIn: '2026-10-31' }, /ngày/],
  ['ngay_tra_bang_ngay_nhan', { checkOut: '2026-11-10' }, /ngày/],
  ['chon_lap_phong', { roomIds: ['nook1', 'nook1'] }, /Tổ hợp phòng/],
]) {
  test(`test_UC01_${ten}_khong_tao_don_giu_phong`, async () => {
    const f = await taoBoKiemThu();
    await assert.rejects(() => f.app.datPhong(yeuCauDat(thayDoi)), loi);
    assert.deepEqual(await f.datRepo.docDanhSachDatPhong(), []);
    assert.equal((await f.phongTrong()).length, 2);
  });
}

for (const guestPhone of ['0900000000', '09000000000']) {
  test(`test_UC01_dien_thoai_${guestPhone.length}_chu_so_bat_dau_0_duoc_phep`, async () => {
    const f = await taoBoKiemThu();
    const kq = await f.app.datPhong(yeuCauDat({ guestPhone }));
    assert.equal(kq.guest_phone, guestPhone);
    assert.equal(kq.status, 'cho_thanh_toan');
  });
}

test('test_UC01_loc_phong_theo_suc_chua', async () => {
  const f = await taoBoKiemThu();
  const req = { ngayNhan: '2026-11-10', ngayTra: '2026-11-12', homNay: '2026-11-01' };
  assert.deepEqual((await f.app.timKiemPhongTrong({ ...req, soKhach: 4 })).map(p => p.id), ['nook2']);
  assert.deepEqual(await f.app.timKiemPhongTrong({ ...req, soKhach: 5 }), []);
});

for (const [tyLe, benefit, daTra] of [
  [30, null, 720_000], [100, null, 2_400_000],
  [100, 'nhan_som', 2_400_000], [100, 'tra_muon', 2_400_000],
]) {
  test(`test_UC01_thanh_toan_${tyLe}_quyen_loi_${benefit}`, async () => {
    const f = await taoBoKiemThu();
    const don = await f.app.datPhong(yeuCauDat({ depositPercent: tyLe, benefit }));
    assert.equal(don.total_price, 2_400_000);
    assert.equal(don.deposit_paid, 0);
    const kq = await f.app.ghiNhanThanhToan(don.booking_code, undefined, new Date('2026-11-01T10:01:00+07:00'));
    assert.equal(kq.status, 'da_dat');
    assert.equal(kq.deposit_paid, daTra);
    assert.equal(kq.deposit_percent, tyLe);
    assert.equal(kq.benefit, benefit);
  });
}

test('test_UC01_duoc_doi_lua_chon_tai_buoc_thanh_toan', async () => {
  const f = await taoBoKiemThu();
  const don = await f.app.datPhong(yeuCauDat());
  const kq = await f.app.ghiNhanThanhToan(don.booking_code, 'bien-nhan.png',
    new Date('2026-11-01T10:01:00+07:00'),
    { paymentMethod: 'bank', depositPercent: 100, benefit: 'tra_muon' });
  assert.equal(kq.status, 'cho_duyet_coc');
  assert.equal(kq.deposit_paid, 0);
  assert.equal(kq.benefit, 'tra_muon');
});


for (const [phanBo, tongTien, tienCoc] of [
  [[3, 1], 2_700_000, 810_000],
  [[2, 2], 2_600_000, 780_000],
]) {
  test('test_BR03_combo_' + phanBo.join('_') + '_tinh_phu_thu_tung_phong', async (t) => {
    const f = await taoBoKiemThu();
    const luuDon = t.mock.method(f.datRepo, 'luuDonDatPhong');
    const roomIds = ['nook1', 'nook2'];
    await f.app.datPhong(yeuCauDat({
      roomIds,
      rooms: roomIds.map((roomId, i) => ({ roomId, soNguoiLon: phanBo[i], soTreEm: 0 })),
      checkOut: '2026-11-11',
      guestsCount: 4,
      adultsCount: 4,
      depositPercent: 30,
    }));

    assert.equal(luuDon.mock.callCount(), 1);
    const [don] = luuDon.mock.calls[0].arguments;
    assert.equal(don.totalPrice, tongTien, 'Tổng tiền gồm phụ thu theo từng phòng');
    assert.equal(don.paymentAmount, tienCoc, 'Số tiền cọc phải trả');
    assert.equal(don.depositPaid, 0, 'Đơn giữ chỗ chưa thu cọc');
  });
}
